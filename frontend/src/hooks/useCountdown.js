import { useEffect, useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { correctedNow } from '../utils/time';

// Recomputes remaining time from the fixed absolute `targetTimestamp` on
// every tick, rather than decrementing a local counter — this makes the
// countdown self-correct for clock drift or background-tab throttling
// instead of accumulating error over time.
export function useCountdown(targetTimestamp) {
  const { serverTimeOffset } = useSocket();
  const target = targetTimestamp ? new Date(targetTimestamp).getTime() : null;
  const [remainingMs, setRemainingMs] = useState(() => (target ? target - correctedNow(serverTimeOffset) : 0));

  useEffect(() => {
    if (!target) return undefined;

    function tick() {
      setRemainingMs(Math.max(target - correctedNow(serverTimeOffset), 0));
    }

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [target, serverTimeOffset]);

  const totalSeconds = Math.max(Math.ceil(remainingMs / 1000), 0);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return {
    remainingMs,
    isExpired: remainingMs <= 0,
    label: `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
  };
}
