import { useState, useEffect, useRef, type ReactNode } from 'react';
import {
  X,
  Send,
  RotateCcw,
  MessageSquare,
  Truck,
  ShoppingBag,
  Zap,
  Loader2,
} from 'lucide-react';
import type { ChatMessage, ChatRolePreset, User } from '../types';
import { apiFetch } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useExtraTranslations } from '../lib/amharicHelpers';

interface AssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}

interface ChatApiResponse {
  reply: string;
  modelUsed: string;
  rolePreset: ChatRolePreset;
}

const ROLE_PRESETS: Array<{
  id: ChatRolePreset;
  label: string;
  subtitle: string;
  icon: typeof ShoppingBag;
}> = [
  {
    id: 'advisor',
    label: 'Shopping Advisor',
    subtitle: 'Catalog picks & bulk pricing',
    icon: ShoppingBag,
  },
  {
    id: 'logistics',
    label: 'Delivery Concierge',
    subtitle: 'Dispatch, fees & handoff codes',
    icon: Truck,
  },
  {
    id: 'fast',
    label: 'Quick Support',
    subtitle: 'Instant store & Amharic Q&A',
    icon: Zap,
  },
];

const STARTER_PROMPTS: Array<{ label: string; preset: ChatRolePreset }> = [
  {
    label: 'Compare laptops under ETB 75,000 in stock',
    preset: 'advisor',
  },
  {
    label: 'Check my active orders and handoff verification status',
    preset: 'logistics',
  },
  {
    label: 'Explain Addis Ababa subcity fees vs regional delivery',
    preset: 'fast',
  },
];

function renderFormattedLine(line: string, keyPrefix: string): ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${i}`} className="font-semibold text-neutral-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-${i}`}
          className="px-1 py-0.5 rounded bg-neutral-100 font-mono text-[11px] text-neutral-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={`${keyPrefix}-${i}`}>{part}</span>;
  });
}

function FormattedMessage({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-xs leading-relaxed">
      {lines.map((raw, idx) => {
        const trimmed = raw.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-[#C2410C] font-bold mt-0.5">•</span>
              <span className="flex-1">{renderFormattedLine(trimmed.slice(2), `l-${idx}`)}</span>
            </div>
          );
        }
        return <p key={idx}>{renderFormattedLine(raw, `p-${idx}`)}</p>;
      })}
    </div>
  );
}

export function AssistantDrawer({
  open,
  onClose,
  user,
  initialPrompt,
  onConsumeInitialPrompt,
}: AssistantDrawerProps) {
  const { lang, t } = useI18n();
  const extra = useExtraTranslations();
  const [rolePreset, setRolePreset] = useState<ChatRolePreset>('advisor');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  const sendMessage = async (
    textToSend: string,
    overridePreset?: ChatRolePreset,
    _overrideSearch?: boolean,
    retryErrorId?: string
  ) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const activePreset = overridePreset ?? rolePreset;

    const historyPayload = messages
      .filter((m) => !m.error && m.id !== retryErrorId)
      .filter((m, idx, arr) => !(retryErrorId && idx === arr.length - 1 && m.role === 'user' && m.text === trimmed))
      .map((m) => ({ role: m.role, text: m.text }));

    if (retryErrorId) {
      setMessages((prev) => prev.filter((m) => m.id !== retryErrorId));
    } else {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: trimmed,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }
    setSending(true);

    try {
      const res = await apiFetch<ChatApiResponse>('/api/gemini/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          rolePreset: activePreset,
          useSearch: false,
        }),
      });

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: res.reply,
        modelUsed: res.modelUsed,
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'model',
          text: (err as Error).message || 'Could not reach assistant.',
          error: true,
          retryPayload: {
            text: trimmed,
            preset: activePreset,
            search: false,
          },
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (open && initialPrompt && initialPrompt.trim()) {
      const promptText = initialPrompt.trim();
      onConsumeInitialPrompt?.();
      setRolePreset('advisor');
      void sendMessage(promptText, 'advisor', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt]);

  if (!open) return null;

  const isAm = lang === 'am';
  const presets = isAm
    ? [
        { id: 'advisor' as const, label: 'የግዢ አማካሪ', subtitle: 'ምርቶች እና የጅምላ ዋጋ', icon: ShoppingBag },
        { id: 'logistics' as const, label: 'የመላኪያ ረዳት', subtitle: 'መላኪያ፣ ዋጋ እና ኮዶች', icon: Truck },
        { id: 'fast' as const, label: 'ፈጣን ድጋፍ', subtitle: 'ፈጣን የገበያ እና የአማርኛ መልስ', icon: Zap },
      ]
    : ROLE_PRESETS;
  const starterPrompts = isAm
    ? extra.assistant.presets.map((label, idx) => ({
        label,
        preset: (['advisor', 'logistics', 'fast', 'advisor'] as ChatRolePreset[])[idx % 4],
      }))
    : STARTER_PROMPTS;
  const activePresetMeta = presets.find((p) => p.id === rolePreset) || presets[0];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-neutral-200 shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-neutral-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#C2410C]" />
              {t('ai.title')}
            </h2>
            <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
              {activePresetMeta.subtitle}
              {user ? ` · ${user.name.split(' ')[0]}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-600 hover:border-neutral-400 cursor-pointer"
                title="Start new conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('ai.reset')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              aria-label="Close assistant"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Role Selector */}
        <div className="px-5 py-3 bg-neutral-50 border-b border-neutral-200 space-y-2">
          <div className="grid grid-cols-3 gap-1.5">
            {presets.map((preset) => {
              const Icon = preset.icon;
              const active = rolePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setRolePreset(preset.id)}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EA580C] text-white border-[#EA580C]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isAm ? preset.label : preset.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Thread */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-[#F8FAFC]">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2">
                <p className="font-display text-sm font-bold text-neutral-900">
                  {t('ai.introTitle')}
                </p>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  {t('ai.introDesc')}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  {t('ai.suggested')}
                </div>
                {starterPrompts.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => {
                      setRolePreset(sp.preset);
                      void sendMessage(sp.label, sp.preset, false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-neutral-800 hover:border-[#EA580C] hover:text-[#C2410C] transition-colors cursor-pointer"
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-[#EA580C] text-white'
                      : msg.error
                      ? 'bg-red-50 border border-red-200 text-red-900'
                      : 'bg-white border border-neutral-200 text-neutral-800'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <FormattedMessage text={msg.text} />
                  )}

                  {msg.error && msg.retryPayload && (
                    <div className="mt-2.5 pt-2 border-t border-red-200/70 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() =>
                          void sendMessage(
                            msg.retryPayload!.text,
                            msg.retryPayload!.preset,
                            msg.retryPayload!.search,
                            msg.id
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-red-200 text-[11px] font-semibold text-red-800 hover:border-red-400 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {isAm ? 'እንደገና ሞክር' : 'Retry'}
                      </button>
                      {msg.retryPayload.preset !== 'fast' && (
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => {
                            setRolePreset('fast');
                            void sendMessage(msg.retryPayload!.text, 'fast', false, msg.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EA580C] text-[11px] font-semibold text-white hover:bg-[#C2410C] cursor-pointer disabled:opacity-50"
                        >
                          <Zap className="w-3 h-3" />
                          {isAm ? 'በፈጣን ድጋፍ ሞክር' : 'Retry in Quick Support'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {msg.role === 'model' && msg.modelUsed && !msg.error && (
                  <span className="mt-1 px-1 text-[10px] font-mono text-neutral-400">
                    {msg.modelUsed}
                  </span>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-start">
              <div className="bg-white border border-neutral-200 rounded-2xl px-4 py-3 text-xs text-neutral-500 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C2410C]" />
                <span>{extra.assistant.thinking}</span>
              </div>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-4 border-t border-neutral-200 bg-white flex items-end gap-2"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            rows={2}
            placeholder={t('ai.inputPlaceholder')}
            className="flex-1 px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 bg-[#F8FAFC] resize-none focus:outline-none focus:border-[#EA580C]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-3 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
