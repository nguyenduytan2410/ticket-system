import { useCountdown } from '../hooks/useCountdown';

export default function CountdownTimer({ expiresAt, compact = false }) {
  const { label, isExpired, remainingMs } = useCountdown(expiresAt);
  const warning = remainingMs < 60000;

  if (compact) {
    return <span className={warning ? 'warning' : ''}>{isExpired ? 'Hết hạn' : label}</span>;
  }

  return (
    <div className={`countdown ${warning ? 'warning' : ''}`}>{isExpired ? 'Hết thời gian giữ vé' : label}</div>
  );
}
