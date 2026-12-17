import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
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

export class GeminiApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.statusCode = statusCode;
  }
}

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const LITE_MODEL = 'gemini-3.5-flash-lite';

// In-memory cache for default product research checks to conserve free-tier quota
const productResearchCache = new Map<
  string,
  {
    expiresAt: number;
    data: { summary: string; modelUsed: string; sources: GroundingSource[]; searchQueries: string[] };
  }
>();
const RESEARCH_CACHE_TTL_MS = 15 * 60 * 1000;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiApiError(
      'GEMINI_API_KEY is not configured. Please verify your API key in the Settings > Secrets panel.',
      503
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

function isRateLimitError(err: unknown): boolean {
  const msg = (err as Error)?.message || '';
  return msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.toLowerCase().includes('rate limit') || msg.toLowerCase().includes('quota');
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
      const delayMs = isRateLimitError(err) ? 900 * attempt : 450 * attempt;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

function formatGeminiError(err: unknown): GeminiApiError {
  if (err instanceof GeminiApiError) return err;
  const raw = (err as Error)?.message || 'Gemini request failed.';
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return new GeminiApiError(
      'Gemini API authentication error. Please check your API key in the Settings > Secrets panel.',
      403
    );
  }
  if (isRateLimitError(err)) {
    return new GeminiApiError(
      'Gemini free-tier rate limit reached (429). Please wait 30–60 seconds and retry, or attach a billing-enabled API key in Settings > Secrets for higher quota.',
      429
    );
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return new GeminiApiError(
      'Requested Gemini model was not found. Please verify model configuration.',
      404
    );
  }
  return new GeminiApiError(raw, 502);
}

async function buildStoreContext(userId?: number): Promise<string> {
  const products = await db.all<{
    id: number;
    name_en: string;
    base_price: number;
    stock_qty: number;
    moq: number;
    unit_label: string;
    lead_time_days: number;
    category: string;
    delivery_type: string;
    custom_delivery_fee: number | null;
    seller_name: string;
    seller_role: string;
  }>(
    `SELECT p.id, p.name_en, p.base_price, p.stock_qty, p.moq, p.unit_label, p.lead_time_days, p.category,
            p.delivery_type, p.custom_delivery_fee, u.name AS seller_name, u.role AS seller_role
     FROM products p
     JOIN users u ON p.seller_id = u.id
     WHERE p.is_active = 1
     ORDER BY p.id DESC
     LIMIT 15`
  );

  const catalogLines = await Promise.all(
    products.map(async (p) => {
      const discounts = await db.all<{ min_qty: number; max_qty: number | null; discount_percent: number }>(
        `SELECT min_qty, max_qty, discount_percent FROM product_bulk_discounts WHERE product_id = ? ORDER BY min_qty ASC`,
        p.id
      );
      const discStr =
        discounts.length > 0
          ? ` | Tiers: ${discounts
              .map((d) => `${d.min_qty}${d.max_qty ? '-' + d.max_qty : '+'}=${d.discount_percent}%`)
              .join(',')}`
          : '';
      const handler = p.seller_role === 'admin' ? 'Platform' : p.seller_name;
      const delInfo =
        p.delivery_type === 'custom'
          ? `${p.custom_delivery_fee ?? 0} ETB`
          : p.delivery_type;
      return `- #${p.id} ${p.name_en}: ${p.base_price} ETB/${p.unit_label || 'pc'}, MOQ ${p.moq || 1}, Stock ${p.stock_qty}, ${p.category}, Del:${delInfo}, Seller:${handler}${discStr}`;
    })
  );

  const subcityLines = Object.entries(SUBCITY_FEES)
    .filter(([k]) => k !== 'Gullele')
    .map(([k, v]) => `${k}:${v}`)
    .join(', ');
  const regionalLines = Object.entries(CITY_FEES)
    .map(([k, v]) => `${k}:${v}`)
    .join(', ');

  let userOrderSection = 'User: Guest';
  if (userId) {
    const user = await db.get<{ name: string; role: string; region: string | null }>(
      `SELECT name, role, region FROM users WHERE id = ?`,
      userId
    );

    const orders = await db.all<{
      id: number;
      total_amount: number;
      payment_method: string;
      payment_status: string;
      status: string;
      city: string;
      subcity_region: string | null;
    }>(
      `SELECT o.id, o.total_amount, o.payment_method, o.payment_status, o.status,
              a.city, a.subcity_region
       FROM orders o
       JOIN addresses a ON o.address_id = a.id
       WHERE o.user_id = ?
       ORDER BY o.id DESC
       LIMIT 3`,
      userId
    );

    const orderLines = await Promise.all(
      orders.map(async (o) => {
        const items = await db.all<{
          name_en: string;
          quantity: number;
          item_status: string;
          tracking_number: string | null;
        }>(
          `SELECT p.name_en, oi.quantity, oi.item_status, oi.tracking_number
           FROM order_items oi
           JOIN products p ON oi.product_id = p.id
           WHERE oi.order_id = ?`,
          o.id
        );
        const itemSummary = items
          .map((it) => `${it.name_en} x${it.quantity} (${it.item_status}${it.tracking_number ? ` #${it.tracking_number}` : ''})`)
          .join('; ');
        return `- Order #${o.id} (${o.city}${o.subcity_region ? '/' + o.subcity_region : ''}): ${o.total_amount} ETB, ${o.payment_method}/${o.payment_status}, ${o.status} -> ${itemSummary}`;
      })
    );

    userOrderSection = `User: ${user?.name || 'Customer'} (${user?.role || 'customer'}${
      user?.region ? `, ${user.region}` : ''
    }). Orders:\n${orderLines.length > 0 ? orderLines.join('\n') : 'None yet.'}`;
  }

  return [
    'ISAW MARKET LIVE CATALOG:',
    catalogLines.join('\n'),
    '',
    `ADDIS SUBCITY FEES (ETB): ${subcityLines}`,
    `REGIONAL FEES (ETB): ${regionalLines}`,
    'RULES: COD is for Flagship listings only; 3rd-party supplier orders use upfront Telebirr/CBE Escrow until 6-char delivery handoff code verification. RFQs & direct supplier chat available.',
    userOrderSection,
  ].join('\n');
}

function getSystemInstruction(preset: ChatRolePreset, storeContext: string): string {
  const sharedRules =
    'Be accurate, concise, and practical. Format cleanly with short paragraphs or bullets. Support English and Amharic (አማርኛ) if requested. Never invent order IDs, prices, MOQs, or stock outside the provided live context.';

  switch (preset) {
    case 'logistics':
      return [
        'You are the iSaw market Trade Assurance & Dispatch Concierge for Ethiopian wholesale & retail delivery.',
        sharedRules,
        storeContext,
      ].join('\n');
    case 'research':
      return [
        'You are the iSaw market Live Web & Hardware Researcher. Compare real-world specifications with items in the iSaw market catalog.',
        sharedRules,
        storeContext,
      ].join('\n');
    case 'fast':
      return [
        'You are the iSaw market Quick Support Assistant. Give crisp 2-5 sentence answers on catalog availability, MOQs, bulk tiers, fees, and checkout.',
        sharedRules,
        storeContext,
      ].join('\n');
    case 'advisor':
    default:
      return [
        'You are the iSaw market Wholesale Sourcing & Price Advisor. Help buyers pick stock, compute bulk tier savings, and plan delivery.',
        sharedRules,
        storeContext,
      ].join('\n');
  }
}

function extractInteractionSources(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): GroundingSource[] {
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({
                uri: ann.url,
                title: ann.title || ann.url,
              });
            }
          }
        }
      }
    }
  }
  return sources;
}

function formatConversationInput(history: ChatTurnInput[], message: string): string {
  const recent = history
    .filter((t) => t.text && t.text.trim().length > 0)
    .slice(-6);
  if (recent.length === 0) return message;
  const transcript = recent
    .map((t) => `${t.role === 'model' ? 'Assistant' : 'User'}: ${t.text.trim()}`)
    .join('\n');
  return `Recent conversation:\n${transcript}\n\nCurrent User message:\n${message}`;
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
  const storeContext = await buildStoreContext(userId);
  const systemInstruction = getSystemInstruction(rolePreset, storeContext);
  const inputPrompt = formatConversationInput(history, message);

  const searchEnabled = rolePreset === 'research' || useSearch;
  const primaryModel = !searchEnabled && rolePreset === 'fast' ? LITE_MODEL : PRIMARY_MODEL;
  const primaryThinking: 'minimal' | 'low' | 'medium' =
    primaryModel === LITE_MODEL
      ? 'minimal'
      : rolePreset === 'logistics' || rolePreset === 'research'
      ? 'medium'
      : 'low';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: primaryModel,
        input: inputPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: primaryThinking },
        ...(searchEnabled ? { tools: [{ type: 'google_search' as const }] } : {}),
        store: false,
      })
    );

    const reply =
      interaction.output_text?.trim() || 'I could not generate a response. Please try rephrasing.';
    const sources = extractInteractionSources(interaction);

    return {
      reply,
      modelUsed: primaryModel,
      rolePreset,
      searchUsed: searchEnabled,
      sources,
      searchQueries: [],
    };
  } catch (primaryErr) {
    // If primary model / search hit 429, fall back to the lightweight free-tier model without search
    if (isRateLimitError(primaryErr) && (primaryModel !== LITE_MODEL || searchEnabled)) {
      try {
        const fallbackInteraction = await withRetry(
          () =>
            ai.interactions.create({
              model: LITE_MODEL,
              input: inputPrompt,
              system_instruction: systemInstruction,
              generation_config: { thinking_level: 'minimal' },
              store: false,
            }),
          2
        );
        const reply =
          fallbackInteraction.output_text?.trim() ||
          'I could not generate a response. Please try rephrasing.';
        return {
          reply,
          modelUsed: LITE_MODEL,
          rolePreset,
          searchUsed: false,
          sources: [],
          searchQueries: [],
        };
      } catch (fallbackErr) {
        throw formatGeminiError(fallbackErr);
      }
    }
    throw formatGeminiError(primaryErr);
  }
}

export async function runProductSearchResearch(params: {
  productName: string;
  category: string;
  priceEtb: number;
  question?: string;
}): Promise<{ summary: string; modelUsed: string; sources: GroundingSource[]; searchQueries: string[] }> {
  const customQ = params.question?.trim() || '';
  const cacheKey = `${params.productName}::${params.category}`;
  if (!customQ) {
    const cached = productResearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const ai = getClient();
  const prompt = customQ
    ? `Product on iSaw market: "${params.productName}" (Category: ${params.category}, Listed Price: ${params.priceEtb} ETB). User question: ${customQ}`
    : `Provide concise, verified technical highlights, typical real-world pros/cons, and buyer suitability tips for "${params.productName}" (${params.category}). Mention how it fits wholesale buyers in Ethiopia or general professional use. Keep it under 160 words in crisp bullet points.`;

  const sysInstr =
    'You are a wholesale product specialist for iSaw market. Verify accurate hardware and product specifications. Be concise and factual.';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: PRIMARY_MODEL,
        input: prompt,
        system_instruction: sysInstr,
        tools: [{ type: 'google_search' as const }],
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );

    const sources = extractInteractionSources(interaction);
    const result = {
      summary: interaction.output_text?.trim() || 'No specification summary available.',
      modelUsed: PRIMARY_MODEL,
      sources,
      searchQueries: [],
    };
    if (!customQ) {
      productResearchCache.set(cacheKey, {
        expiresAt: Date.now() + RESEARCH_CACHE_TTL_MS,
        data: result,
      });
    }
    return result;
  } catch (err) {
    if (isRateLimitError(err)) {
      try {
        const fallback = await withRetry(() =>
          ai.interactions.create({
            model: LITE_MODEL,
            input: prompt,
            system_instruction: sysInstr,
            generation_config: { thinking_level: 'minimal' },
            store: false,
          })
        );
        const result = {
          summary: fallback.output_text?.trim() || 'No specification summary available.',
          modelUsed: LITE_MODEL,
          sources: [],
          searchQueries: [],
        };
        if (!customQ) {
          productResearchCache.set(cacheKey, {
            expiresAt: Date.now() + RESEARCH_CACHE_TTL_MS,
            data: result,
          });
        }
        return result;
      } catch (fallbackErr) {
        throw formatGeminiError(fallbackErr);
      }
    }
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

  const responseFormat = {
    type: 'text' as const,
    mime_type: 'application/json' as const,
    schema: {
      type: 'object',
      properties: {
        name_en: { type: 'string' },
        name_am: { type: 'string' },
        description_en: { type: 'string' },
        description_am: { type: 'string' },
        category: { type: 'string' },
        condition: { type: 'string' },
      },
      required: [
        'name_en',
        'name_am',
        'description_en',
        'description_am',
        'category',
        'condition',
      ],
    },
  };

  try {
    let interaction;
    try {
      interaction = await withRetry(() =>
        ai.interactions.create({
          model: LITE_MODEL,
          input: prompt,
          generation_config: { thinking_level: 'minimal' },
          response_format: responseFormat,
          store: false,
        })
      );
    } catch (firstErr) {
      if (isRateLimitError(firstErr)) {
        interaction = await withRetry(() =>
          ai.interactions.create({
            model: PRIMARY_MODEL,
            input: prompt,
            generation_config: { thinking_level: 'low' },
            response_format: responseFormat,
            store: false,
          })
        );
      } else {
        throw firstErr;
      }
    }

    const parsed = JSON.parse((interaction.output_text ?? '{}').trim()) as Partial<ProductDraftSuggestion>;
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
