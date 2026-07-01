import { useTickets } from '../hooks/useTickets';
import TicketCard from '../components/TicketCard';

export default function HomePage() {
  const { ticketTypes, status, error, reload } = useTickets();

  return (
    <div className="container">
      <h2>Concert Tickets — Đặt vé ngay</h2>
      <p style={{ color: '#9aa1ad' }}>Số lượng vé hiển thị theo thời gian thực.</p>

      {status === 'error' && (
        <div className="banner banner-error">
          {error}{' '}
          <button className="btn btn-secondary" onClick={reload}>
            Thử lại
          </button>
        </div>
      )}

      {status === 'loading' && (
        <div className="ticket-grid">
          {[1, 2].map((i) => (
            <div key={i} className="ticket-card skeleton" style={{ height: 180 }} />
          ))}
        </div>
      )}

      {status === 'success' && (
        <div className="ticket-grid">
          {ticketTypes.map((tt) => (
            <TicketCard key={tt.ticketTypeId} ticketType={tt} />
          ))}
        </div>
      )}
    </div>
  );
}
