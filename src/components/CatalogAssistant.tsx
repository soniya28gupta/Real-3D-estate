import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage, Property } from '../types/property.ts';
import { formatCr, sendCatalogQuery } from '../services/api.ts';

interface CatalogAssistantProps {
  properties: Property[];
  onSelectProperty: (property: Property) => void;
}

const SUGGESTIONS = [
  '3 BHK in Kota under 1 crore',
  '2 BHK in Andheri Mumbai',
  'Villa in Goa',
];

export const CatalogAssistant: React.FC<CatalogAssistantProps> = ({
  properties,
  onSelectProperty,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Tell me your preferred city, bedroom count, or budget and I will search the current catalog.',
      timestamp: new Date().toISOString(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, open]);

  const runQuery = async (raw: string) => {
    const q = raw.trim();
    if (!q || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await sendCatalogQuery(q);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          matches: res.matches,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: 'The catalog search endpoint is temporarily unreachable. Please use the main filter bar above.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runQuery(input);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="catalog-assistant-drawer"
        className="fixed right-4 sm:right-6 bottom-4 sm:bottom-6 z-40 inline-flex items-center gap-2 bg-[#191715] text-[#FBF9F5] border border-[#3B352F] px-5 py-3 text-[13px] font-medium tracking-[0.02em] shadow-xl hover:bg-[#8C6526] transition-colors cursor-pointer min-h-[46px]"
      >
        <MessageSquare className="w-4 h-4" aria-hidden="true" />
        <span>Ask EstateVerse</span>
      </button>

      {open && (
        <div
          id="catalog-assistant-drawer"
          role="dialog"
          aria-label="Property search helper"
          className="fixed right-4 sm:right-6 bottom-[74px] sm:bottom-[80px] z-40 w-[min(410px,calc(100vw-32px))] h-[min(520px,calc(100dvh-110px))] bg-[#FBF9F5] border border-[#E4DDD2] shadow-2xl flex flex-col overflow-hidden"
        >
          <header className="px-5 py-4 border-b border-[#E4DDD2] flex items-start justify-between gap-3 bg-[#F3EFE8]">
            <div>
              <h3 className="font-serif text-[22px] leading-none text-[#191715]">
                Search Helper
              </h3>
              <p className="mt-1 text-[11px] text-[#5F584F]">
                Queries demonstration catalog · Not financial advice
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close search helper"
              className="w-8 h-8 inline-flex items-center justify-center text-[#191715] hover:bg-[#E4DDD2] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <div
            ref={scrollRef}
            aria-live="polite"
            className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] px-3.5 py-2.5 text-[13px] leading-[1.55] whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#191715] text-[#FBF9F5]'
                      : 'bg-[#F3EFE8] text-[#191715] border border-[#E4DDD2]'
                  }`}
                >
                  {msg.text}
                </div>
                {msg.matches && msg.matches.length > 0 && (
                  <div className="mt-2 w-full max-w-[90%] space-y-1.5">
                    {msg.matches.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          const full = properties.find((p) => p.id === m.id);
                          if (full) {
                            onSelectProperty(full);
                            setOpen(false);
                          }
                        }}
                        className="w-full text-left px-3 py-2 bg-[#FBF9F5] border border-[#E4DDD2] hover:border-[#8C6526] transition-colors flex items-center justify-between gap-2 text-[12px] cursor-pointer"
                      >
                        <span className="font-medium text-[#191715] truncate">
                          {m.name} · {m.bhkLabel} · {m.locality}, {m.city}
                        </span>
                        <span className="tabular-nums text-[#8C6526] shrink-0">
                          {formatCr(m.priceCr)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <p className="text-[12px] text-[#6E675F] px-1">Searching catalog…</p>
            )}
          </div>

          <div className="px-4 py-2 border-t border-[#E4DDD2] bg-[#F3EFE8]/60 flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => runQuery(s)}
                className="px-2.5 py-1 text-[11px] bg-[#FBF9F5] border border-[#D8CFC2] text-[#35302B] hover:border-[#8C6526] transition-colors cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-[#E4DDD2] flex items-center gap-2 bg-[#FBF9F5]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={400}
              placeholder="e.g. 2 BHK in Andheri under 2 crore"
              aria-label="Ask search helper"
              className="flex-1 min-w-0 bg-[#F3EFE8] border border-[#D8CFC2] px-3 py-2 text-[14px] text-[#191715] placeholder:text-[#8A8277] min-h-[40px]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send query"
              className="w-10 h-10 inline-flex items-center justify-center bg-[#191715] text-[#FBF9F5] hover:bg-[#8C6526] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
