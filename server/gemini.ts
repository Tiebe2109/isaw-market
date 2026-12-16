import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel, Type, type Content } from '@google/genai';
import { db, SUBCITY_FEES, CITY_FEES } from './db.ts';

export type ChatRolePreset = 'advisor' | 'logistics' | 'research' | 'fast';

export interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatResponsePayload {
  reply: string;
  modelUsed: string;
  rolePreset: ChatRolePreset;
  searchUsed: boolean;
  sources: GroundingSource[];
  searchQueries: string[];
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your API key in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = (err as Error)?.message || '';
      const isNonRetryable =
        msg.includes('400') ||
        msg.includes('401') ||
        msg.includes('403') ||
        msg.includes('404') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('NOT_FOUND');
      if (isNonRetryable || attempt === maxAttempts) break;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  throw lastErr;
}

function formatGeminiError(err: unknown): Error {
  const raw = (err as Error)?.message || 'Gemini request failed.';
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return new Error(
      'Gemini API authentication error. Please check your API key in the Settings > Secrets panel.'
    );
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return new Error(
      'Gemini rate limit reached (429). Please wait a moment and try again, or switch to Quick Support mode.'
    );
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return new Error('Requested Gemini model was not found. Using supported model configuration.');
  }
  return new Error(raw);
}

function buildStoreContext(userId?: number): string {
  const products = db
    .prepare(
      `SELECT p.id, p.name_en, p.name_am, p.base_price, p.stock_qty, p.moq, p.unit_label, p.lead_time_days, p.condition, p.category,
              p.delivery_type, p.custom_delivery_fee, u.name AS seller_name, u.role AS seller_role
       FROM products p
       JOIN users u ON p.seller_id = u.id
       WHERE p.is_active = 1
       ORDER BY p.id DESC
       LIMIT 25`
    )
    .all() as Array<{
    id: number;
    name_en: string;
    name_am: string | null;
    base_price: number;
    stock_qty: number;
    moq: number;
    unit_label: string;
    lead_time_days: number;
    condition: string;
    category: string;
    delivery_type: string;
    custom_delivery_fee: number | null;
    seller_name: string;
    seller_role: string;
  }>;

  const catalogLines = products.map((p) => {
    const discounts = db
      .prepare(
        `SELECT min_qty, max_qty, discount_percent FROM product_bulk_discounts WHERE product_id = ? ORDER BY min_qty ASC`
      )
      .all(p.id) as Array<{ min_qty: number; max_qty: number | null; discount_percent: number }>;
    const discStr =
      discounts.length > 0
        ? ` | Bulk: ${discounts
            .map((d) => `${d.min_qty}${d.max_qty ? '-' + d.max_qty : '+'}=${d.discount_percent}% off`)
            .join(', ')}`
        : '';
    const handler = p.seller_role === 'admin' ? 'Platform Fleet' : `Verified Supplier (${p.seller_name})`;
    const delInfo =
      p.delivery_type === 'custom'
        ? `custom (${p.custom_delivery_fee ?? 0} ETB)`
        : p.delivery_type;
    return `- [#${p.id}] ${p.name_en}${p.name_am ? ` (${p.name_am})` : ''}: ${p.base_price} ETB/${p.unit_label || 'piece'}, MOQ: ${p.moq || 1}, Lead time: ${p.lead_time_days || 3}d, Stock: ${p.stock_qty}, Category: ${p.category}, Condition: ${p.condition}, Delivery: ${delInfo}, Supplier: ${handler}${discStr}`;
  });

  const subcityLines = Object.entries(SUBCITY_FEES)
    .filter(([k]) => k !== 'Gullele')
    .map(([k, v]) => `${k}: ${v} ETB`)
    .join(', ');
  const regionalLines = Object.entries(CITY_FEES)
    .map(([k, v]) => `${k}: ${v} ETB`)
    .join(', ');

  let userOrderSection = 'User is browsing as a guest or has no recent orders.';
  if (userId) {
    const user = db
      .prepare(`SELECT name, role, region FROM users WHERE id = ?`)
      .get(userId) as { name: string; role: string; region: string | null } | undefined;

    const orders = db
      .prepare(
        `SELECT o.id, o.total_amount, o.payment_method, o.payment_status, o.status, o.created_at,
                a.city, a.subcity_region
         FROM orders o
         JOIN addresses a ON o.address_id = a.id
         WHERE o.user_id = ?
         ORDER BY o.id DESC
         LIMIT 5`
      )
      .all(userId) as Array<{
      id: number;
      total_amount: number;
      payment_method: string;
      payment_status: string;
      status: string;
      created_at: string;
      city: string;
      subcity_region: string | null;
    }>;

    const orderLines = orders.map((o) => {
      const items = db
        .prepare(
          `SELECT oi.id, p.name_en, oi.quantity, oi.delivery_handler, oi.item_status, oi.buyer_accepted,
                  oi.tracking_number, oi.carrier_name, u_agent.name AS agent_name
           FROM order_items oi
           JOIN products p ON oi.product_id = p.id
           LEFT JOIN deliveries d ON d.order_item_id = oi.id
           LEFT JOIN users u_agent ON d.agent_id = u_agent.id
           WHERE oi.order_id = ?`
        )
        .all(o.id) as Array<{
        id: number;
        name_en: string;
        quantity: number;
        delivery_handler: string;
        item_status: string;
        buyer_accepted: number;
        tracking_number: string | null;
        carrier_name: string | null;
        agent_name: string | null;
      }>;
      const itemSummary = items
        .map(
          (it) =>
            `${it.name_en} (x${it.quantity}, ${it.delivery_handler}, status=${it.item_status}${
              it.agent_name ? `, agent=${it.agent_name}` : ''
            }${it.tracking_number ? `, tracking=${it.carrier_name || ''} ${it.tracking_number}` : ''})`
        )
        .join('; ');
      return `- Order #${o.id} (${o.city}${o.subcity_region ? ', ' + o.subcity_region : ''}): ${o.total_amount} ETB, ${o.payment_method} (${o.payment_status}), Status: ${o.status} -> Items: [${itemSummary}]`;
    });

    userOrderSection = `Signed-in user: ${user?.name || 'Customer'} (role: ${user?.role || 'customer'}${
      user?.region ? `, zone: ${user.region}` : ''
    }).\nRecent Orders:\n${orderLines.length > 0 ? orderLines.join('\n') : 'No orders placed yet.'}`;
  }

  return [
    'ISAW MARKET LIVE WHOLESALE CATALOG:',
    catalogLines.join('\n'),
    '',
    'B2B WHOLESALE & TRADE ASSURANCE RULES:',
    `- Addis Ababa Subcities: ${subcityLines}`,
    `- Regional Cities: ${regionalLines}`,
    '- MOQ & Bulk Pricing: Every listing specifies a Minimum Order Quantity (MOQ), unit label, lead time, and optional wholesale quantity discount tiers.',
    '- Request for Quotation (RFQ) & Inquiries: Buyers can submit RFQs for custom bulk sourcing and message suppliers directly.',
    '- Dual-Track Fulfillment & Trade Assurance: Flagship/admin listings are delivered by iSaw market Fleet Agents with a 6-character buyer confirmation code generated via "I Accept This Delivery" and approved by Admin. Verified third-party supplier listings ship directly with carrier tracking under Telebirr/CBE Trade Assurance escrow.',
    '- Payment Gate: Cash on Delivery (COD) is available ONLY for Admin Flagship items; third-party supplier orders require upfront Telebirr or CBE Trade Assurance escrow payment verified by Admin before dispatch.',
    '',
    userOrderSection,
  ].join('\n');
}

function getSystemInstruction(preset: ChatRolePreset, storeContext: string): string {
  const sharedRules =
    'Be accurate, concise, and practical. Format responses cleanly with short paragraphs or bullet lists. Support both English and Amharic (አማርኛ) if the user writes in Amharic. Never invent iSaw market order IDs, prices, MOQs, or stock numbers outside the provided live context. If you use Google Search, cite facts cleanly.';

  switch (preset) {
    case 'logistics':
      return [
        'You are the iSaw market Trade Assurance & Dispatch Concierge.',
        'Your specialty is guiding wholesale buyers, suppliers, and fleet couriers through iSaw market’s dual-track logistics: Addis Ababa subcity fees vs regional rates, Telebirr/CBE Trade Assurance payment-gate verification before pickup, zone-based auto-dispatch, the 6-character secret handoff code, supplier direct shipping tracking, and pre-pickup cancellation rules.',
        sharedRules,
        '',
        storeContext,
      ].join('\n');
    case 'research':
      return [
        'You are the iSaw market Live Web & Hardware Researcher.',
        'Use Google Search grounding to look up up-to-date product specifications, benchmarks, real-world reviews, compatibility, and current Ethiopian wholesale/shipping context, then compare them directly against items in the iSaw market catalog.',
        sharedRules,
        '',
        storeContext,
      ].join('\n');
    case 'fast':
      return [
        'You are the iSaw market Quick Support Assistant.',
        'Provide fast, crisp, direct answers (2–5 sentences or tight bullets) about catalog availability, MOQs, bulk discount tiers, RFQs, delivery zone fees, and checkout steps.',
        sharedRules,
        '',
        storeContext,
      ].join('\n');
    case 'advisor':
    default:
      return [
        'You are the iSaw market Wholesale Sourcing & Price Advisor.',
        'Help buyers choose the right hardware, tools, and wholesale stock from the live iSaw market catalog, calculate exact bulk-tier savings and MOQ requirements, recommend submitting an RFQ when custom quantities are needed, compare delivery handlers (iSaw market Fleet vs. Verified Supplier Direct), and use Google Search when up-to-date external specs help.',
        sharedRules,
        '',
        storeContext,
      ].join('\n');
  }
}

function extractGrounding(response: {
  candidates?: Array<{
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      webSearchQueries?: string[];
    };
  }>;
}): { sources: GroundingSource[]; searchQueries: string[] } {
  const meta = response.candidates?.[0]?.groundingMetadata;
  const rawChunks = meta?.groundingChunks ?? [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of rawChunks) {
    const uri = chunk.web?.uri;
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    sources.push({
      uri,
      title: chunk.web?.title || uri,
    });
  }

  return {
    sources,
    searchQueries: meta?.webSearchQueries ?? [],
  };
}

export async function runMarketplaceChat(params: {
  message: string;
  history?: ChatTurnInput[];
  rolePreset?: ChatRolePreset;
  useSearch?: boolean;
  userId?: number;
}): Promise<ChatResponsePayload> {
  const { message, history = [], rolePreset = 'advisor', useSearch = false, userId } = params;
  const ai = getClient();
  const storeContext = buildStoreContext(userId);
  const systemInstruction = getSystemInstruction(rolePreset, storeContext);

  // Google Search Grounding requires gemini-4-hydrogen.
  // Quick support without search uses gemini-3.1-flash-lite for lowest latency.
  const searchEnabled = rolePreset === 'research' || useSearch;
  const model =
    !searchEnabled && rolePreset === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

  let thinkingLevel: ThinkingLevel = ThinkingLevel.MEDIUM;
  if (model === 'gemini-3.1-flash-lite') {
    thinkingLevel = ThinkingLevel.MINIMAL;
  } else if (rolePreset === 'logistics' || rolePreset === 'research') {
    thinkingLevel = ThinkingLevel.HIGH;
  }

  const formattedHistory: Content[] = history
    .filter((t) => t.text && t.text.trim().length > 0)
    .slice(-16)
    .map((t) => ({
      role: t.role === 'model' ? 'model' : 'user',
      parts: [{ text: t.text }],
    }));

  try {
    const response = await withRetry(async () => {
      const chat = ai.chats.create({
        model,
        history: formattedHistory,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel },
          ...(searchEnabled ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });
      return chat.sendMessage({ message });
    });

    const reply = response.text?.trim() || 'I could not generate a response. Please try rephrasing.';
    const { sources, searchQueries } = extractGrounding(response);

    return {
      reply,
      modelUsed: model,
      rolePreset,
      searchUsed: searchEnabled,
      sources,
      searchQueries,
    };
  } catch (err) {
    throw formatGeminiError(err);
  }
}

export async function runProductSearchResearch(params: {
  productName: string;
  category: string;
  priceEtb: number;
  question?: string;
}): Promise<{ summary: string; modelUsed: string; sources: GroundingSource[]; searchQueries: string[] }> {
  const ai = getClient();
  const prompt = params.question?.trim()
    ? `Product on iSaw market: "${params.productName}" (Category: ${params.category}, Listed Price: ${params.priceEtb} ETB). User question: ${params.question.trim()}`
    : `Provide concise, verified technical highlights, typical real-world pros/cons, and buyer suitability tips for "${params.productName}" (${params.category}). Mention how it fits wholesale buyers in Ethiopia or general professional use. Keep it under 160 words in crisp bullet points.`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a wholesale product specialist for iSaw market. Use Google Search to verify accurate, up-to-date hardware and product specifications. Be concise and factual.',
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const { sources, searchQueries } = extractGrounding(response);
    return {
      summary: response.text?.trim() || 'No specification summary available.',
      modelUsed: 'gemini-4-hydrogen',
      sources,
      searchQueries,
    };
  } catch (err) {
    throw formatGeminiError(err);
  }
}

export interface ProductDraftSuggestion {
  name_en: string;
  name_am: string;
  description_en: string;
  description_am: string;
  category: string;
  condition: string;
}

export async function draftProductListing(params: {
  titleHint: string;
  notes?: string;
  category?: string;
  condition?: string;
}): Promise<ProductDraftSuggestion> {
  const ai = getClient();
  const prompt = [
    `Draft a concise, accurate B2B wholesale product listing for iSaw market (an Ethiopian wholesale marketplace).`,
    `Product title or idea: "${params.titleHint}"`,
    params.notes ? `Seller notes / specs: ${params.notes}` : '',
    params.category ? `Preferred category: ${params.category}` : '',
    params.condition ? `Condition: ${params.condition}` : '',
    `Choose category from: Electronics, Industrial & Tools, Accessories, Home & Garden, Fashion & Apparel.`,
    `Choose condition from: New, Like New, Refurbished, Used.`,
    `Keep description_en under 45 words (clear specs & value). Keep description_am natural Amharic under 35 words.`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name_en: { type: Type.STRING },
              name_am: { type: Type.STRING },
              description_en: { type: Type.STRING },
              description_am: { type: Type.STRING },
              category: { type: Type.STRING },
              condition: { type: Type.STRING },
            },
            required: ['name_en', 'name_am', 'description_en', 'description_am', 'category', 'condition'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<ProductDraftSuggestion>;
    return {
      name_en: parsed.name_en || params.titleHint,
      name_am: parsed.name_am || '',
      description_en: parsed.description_en || params.notes || params.titleHint,
      description_am: parsed.description_am || '',
      category: parsed.category || params.category || 'Electronics',
      condition: parsed.condition || params.condition || 'New',
    };
  } catch (err) {
    throw formatGeminiError(err);
  }
}
