import { useEffect, useRef, useState } from 'react';
import type { ClientGameState } from '../../../shared/types';
import { emitWithAck, getSocket } from '../lib/socket';
import { soundFX } from '../lib/sound';

interface SurvivalCirclePlayerInputProps {
  state: ClientGameState;
  selfPairId: string;
}

export function SurvivalCirclePlayerInput({
  state,
  selfPairId,
}: SurvivalCirclePlayerInputProps) {
  const sc = state.survivalCircle;
  const rt = sc.runtime;
  const isMyTurn = rt.phase === 'RUNNING' && rt.currentTurnPairId === selfPairId;
  const isEliminated = rt.eliminatedPairIds.includes(selfPairId);
  const isWinner = rt.winnerPairIds.includes(selfPairId);

  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'warn' | 'ok'; msg: string } | null>(null);
  const [shaking, setShaking] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Auto-focus when it becomes our turn; clear stale input when turn leaves us or topic changes
  useEffect(() => {
    if (isMyTurn) {
      setFeedback(null);
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setText('');
      setFeedback(null);
    }
  }, [isMyTurn, rt.topicIndex]);

  const triggerShake = () => {
    setShaking(false);
    requestAnimationFrame(() => {
      setShaking(true);
      setTimeout(() => setShaking(false), 420);
    });
  };

  const handleChange = (val: string) => {
    setText(val);
    if (isMyTurn) {
      getSocket().emit('survival:draft', { text: val });
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isMyTurn || submitting) return;
    const trimmed = text.trim();
    if (!trimmed) {
      triggerShake();
      setFeedback({ kind: 'error', msg: 'Hãy nhập tên tướng!' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await emitWithAck<{ code: 'ACCEPTED' | 'DUPLICATE' | 'INVALID'; canonicalName?: string }>(
        'survival:submit',
        { text: trimmed }
      );
      if (res.ok) {
        soundFX.correct();
        setText('');
        setFeedback({ kind: 'ok', msg: `✓ ${res.data?.canonicalName ?? trimmed} — CHÍNH XÁC!` });
      } else {
        const isDup =
          res.data?.code === 'DUPLICATE' ||
          Boolean(res.error && (res.error.toLowerCase().includes('trùng') || res.error.includes('Đã có đội gọi')));
        if (isDup) soundFX.failER();
        else soundFX.r8Wrong();
        triggerShake();
        const dupName = res.data?.canonicalName ? `"${res.data.canonicalName}" ` : '';
        setFeedback({
          kind: isDup ? 'warn' : 'error',
          msg: isDup ? `🔁 BỊ TRÙNG! ${dupName}đã có đội gọi rồi — gõ tướng khác!` : res.error || 'Không hợp lệ!',
        });
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activePairName = state.pairs.find((p) => p.id === rt.currentTurnPairId)?.name ?? 'Đội khác';

  if (rt.phase === 'FINISHED') {
    return (
      <div className={`${isWinner ? 'arcade-panel-gold' : 'arcade-panel'} p-5 text-center`}>
        <div className="font-display text-xl font-black uppercase text-[#ffd166]">
          {isWinner ? `🏆 ĐỘI BẠN CHIẾN THẮNG (+${rt.rewardPoints} SS)!` : rt.summaryText ?? 'CHỦ ĐỀ ĐÃ KẾT THÚC!'}
        </div>
        <div className="mt-1 font-pixel text-[11px] uppercase text-slate-300">
          CHỜ MC CHUYỂN SANG CHỦ ĐỀ TIẾP THEO
        </div>
      </div>
    );
  }

  if (isEliminated && rt.phase !== 'IDLE') {
    return (
      <div className="arcade-panel-pink p-5 text-center">
        <div className="font-display text-xl font-black uppercase text-[#ff8fb4]">
          💀 ĐỘI BẠN ĐÃ BỊ LOẠI KHỎI CHỦ ĐỀ NÀY
        </div>
        <div className="mt-1 text-xs font-bold text-slate-300">
          Hết {rt.turnDurationSec} giây (1 mạng duy nhất). Theo dõi các đội còn lại đến khi sang chủ đề tiếp theo!
        </div>
      </div>
    );
  }

  return (
    <div className={`${isMyTurn ? 'arcade-panel-cyan' : 'arcade-panel'} space-y-3 p-4`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-pixel text-[11px] uppercase text-[#00e5ff]">
          {isMyTurn
            ? '⚡ TỚI LƯỢT ĐỘI BẠN — NHẬP TÊN TƯỚNG!'
            : rt.phase === 'PAUSED'
            ? '⏸ VÒNG ĐANG TẠM DỪNG'
            : rt.phase === 'IDLE'
            ? '⏳ CHỜ MC BẮT ĐẦU VÒNG'
            : `🔒 ĐANG TỚI LƯỢT: ${activePairName}`}
        </span>
        {isMyTurn && (
          <span className="border-2 border-[#10e58f] bg-[#10e58f]/20 px-2 py-0.5 font-pixel text-[10px] text-[#10e58f]">
            ENTER ĐỂ CHỐT
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <input
          ref={inputRef}
          type="text"
          value={text}
          disabled={!isMyTurn}
          onChange={(e) => handleChange(e.target.value)}
          placeholder={
            isMyTurn
              ? 'Gõ tên tướng rồi nhấn Enter...'
              : rt.phase === 'RUNNING'
              ? `Ô nhập tạm khóa — đang tới lượt ${activePairName}`
              : 'Chờ MC bấm Bắt Đầu để lộ chủ đề...'
          }
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={`min-w-0 flex-1 border-2 px-3.5 py-3 font-display text-base font-bold text-white outline-none transition-transform placeholder:text-slate-500 ${
            !isMyTurn
              ? 'cursor-not-allowed border-[#223863] bg-[#040710]/70 opacity-60'
              : feedback?.kind === 'error'
              ? 'border-[#ff2e74] bg-[#040710] focus:border-[#ff2e74]'
              : feedback?.kind === 'warn'
              ? 'border-[#ffd166] bg-[#040710] focus:border-[#ffd166]'
              : 'border-[#00e5ff] bg-[#040710] focus:border-white'
          } ${shaking ? 'animate-arena-shake' : ''}`}
        />
        <button
          type="submit"
          disabled={!isMyTurn || submitting}
          className="kahoot-btn kahoot-green shrink-0 px-6 py-3 text-sm uppercase disabled:cursor-not-allowed disabled:opacity-45"
        >
          {submitting ? '...' : 'GỬI ↵'}
        </button>
      </form>

      {feedback && (
        <div
          className={`border-2 px-3 py-2 text-center font-pixel text-xs uppercase ${
            feedback.kind === 'ok'
              ? 'border-[#10e58f] bg-[#10e58f]/15 text-[#10e58f]'
              : feedback.kind === 'warn'
              ? 'border-[#ffd166] bg-[#ffd166]/15 text-[#ffd166]'
              : 'border-[#ff2e74] bg-[#ff2e74]/20 text-[#ff8fb4]'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="border-2 border-dashed border-[#223863] bg-[#040710] px-3 py-2 text-[11px] font-medium text-slate-300">
        Gõ tên tướng và nhấn <strong className="text-white">Enter</strong> hoặc bấm <strong className="text-white">GỬI</strong>. Gõ sai hoặc trùng vẫn được gõ tiếp trong {rt.turnDurationSec} giây!
      </div>
    </div>
  );
}
