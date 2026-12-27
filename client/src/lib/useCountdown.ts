import { useEffect, useRef, useState } from 'react';

export function useCountdown(endsAt: number | null, serverTime?: number): number {
  const offsetRef = useRef<number>(typeof serverTime === 'number' ? serverTime - Date.now() : 0);

  useEffect(() => {
    if (typeof serverTime === 'number') {
      offsetRef.current = serverTime - Date.now();
    }
  }, [serverTime]);

  const computeSec = () => {
    if (!endsAt) return 0;
    const msLeft = endsAt - (Date.now() + offsetRef.current);
    return Math.max(0, Math.ceil(msLeft / 1000));
  };

  const [remainingSec, setRemainingSec] = useState<number>(computeSec);

  useEffect(() => {
    if (!endsAt) {
      setRemainingSec(0);
      return;
    }
    const update = () => {
      const next = computeSec();
      setRemainingSec((prev) => (prev === next ? prev : next));
    };
    update();
    const timer = setInterval(update, 100);
    return () => clearInterval(timer);
  }, [endsAt]);

  return remainingSec;
}

export function useCountdownDetailed(
  endsAt: number | null,
  startedAt: number | null,
  fallbackDurationSec?: number | null,
  serverTime?: number
): { remainingSec: number; remainingMs: number; progress: number; active: boolean } {
  const offsetRef = useRef<number>(typeof serverTime === 'number' ? serverTime - Date.now() : 0);

  useEffect(() => {
    if (typeof serverTime === 'number') {
      offsetRef.current = serverTime - Date.now();
    }
  }, [serverTime]);

  const compute = () => {
    if (!endsAt) return { remainingSec: 0, remainingMs: 0, progress: 0, active: false };
    const nowSynced = Date.now() + offsetRef.current;
    const remainingMs = Math.max(0, endsAt - nowSynced);
    const totalMs =
      startedAt && endsAt > startedAt
        ? endsAt - startedAt
        : Math.max(1000, (fallbackDurationSec ?? 20) * 1000);
    const progress = Math.max(0, Math.min(1, remainingMs / totalMs));
    return {
      remainingSec: Math.ceil(remainingMs / 1000),
      remainingMs,
      progress,
      active: remainingMs > 0,
    };
  };

  const [val, setVal] = useState(compute);

  useEffect(() => {
    setVal(compute());
    if (!endsAt) return;
    const timer = setInterval(() => setVal(compute()), 100);
    return () => clearInterval(timer);
  }, [endsAt, startedAt, fallbackDurationSec]);

  return val;
}
