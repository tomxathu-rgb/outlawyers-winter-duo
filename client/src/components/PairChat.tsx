import { useEffect, useRef, useState } from 'react';
import { Send, X, MessageSquare } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ChatMessage } from '../../../shared/types';
import { emitWithAck } from '../lib/socket';
import { PxEmoji } from './PxEmoji';

const QUICK_PIXEL_EMOJIS = ['🎄', '❄️', '🔥', '🎁', '🎉', '❤️', '😂', '😭', '👍', '✨', '💣', '🏆'];

interface PairChatProps {
  open: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  selfId: string;
  pairName: string;
  partnerName?: string | null;
}

export function PairChat({ open, onClose, messages, selfId, pairName, partnerName }: PairChatProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setSendErr('');
    const res = await emitWithAck('pair:chat', { text });
    if (res.ok) setDraft('');
    else setSendErr(res.error || 'Không gửi được tin nhắn.');
    setSending(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="arcade-panel-cyan flex h-[78vh] w-full max-w-md flex-col overflow-hidden sm:h-[540px]"
          >
            <div className="flex items-center justify-between border-b-2 border-[#00e5ff]/40 bg-[#040710] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="h-5 w-5 text-[#00e5ff]" />
                <div>
                  <div className="font-display text-sm font-bold uppercase text-white">
                    PRIVATE LINK // {pairName}
                  </div>
                  <div className="text-[10px] text-[#00e5ff]">
                    {partnerName ? `Kênh mật với ${partnerName}` : 'Chờ đồng đội'}
                  </div>
                </div>
              </div>
              <button onClick={onClose} className="border border-[#223863] p-1 text-slate-300 hover:border-[#ff2e74] hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-400">
                  <p className="font-bold uppercase tracking-widest text-[#00e5ff]">[ KÊNH BÍ MẬT ]</p>
                  <p className="mt-2">Nhắn gợi ý A/B hoặc bàn chiến thuật tại đây.</p>
                </div>
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === selfId;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <span className="mb-0.5 text-[10px] font-bold uppercase text-slate-400">
                        {mine ? 'BẠN' : m.senderName}
                      </span>
                      <div
                        className={`max-w-[82%] border-2 px-3 py-2 text-xs leading-snug ${
                          mine
                            ? 'border-[#00e5ff] bg-[#00e5ff] font-bold text-[#040710]'
                            : 'border-[#223863] bg-[#0d182e] text-white'
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto border-t border-[#223863]/80 bg-[#071022] px-3 py-1.5">
              {QUICK_PIXEL_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setDraft((prev) => (prev.length < 236 ? `${prev}${em}` : prev))}
                  className="shrink-0 border border-[#223863] bg-[#0a1224] p-1 hover:border-[#00e5ff] active:translate-y-[1px]"
                  title={`Chèn ${em}`}
                >
                  <PxEmoji emoji={em} size={18} />
                </button>
              ))}
            </div>

            {sendErr && (
              <div className="border-t border-[#ff2e74] bg-[#2a0716] px-3 py-1.5 text-[11px] font-bold text-[#ff8fb4]">
                {sendErr}
              </div>
            )}
            <form onSubmit={handleSend} className="flex items-center gap-2 border-t-2 border-[#223863] bg-[#040710] p-3">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Gõ tin nhắn mật..."
                maxLength={240}
                className="min-h-[42px] flex-1 border-2 border-[#223863] bg-[#0a1224] px-3 py-2 text-base text-white placeholder-slate-500 outline-none focus:border-[#00e5ff] sm:text-xs"
              />
              <button type="submit" disabled={!draft.trim() || sending} className="kahoot-btn kahoot-cyan min-h-[42px] px-3.5 py-2">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
