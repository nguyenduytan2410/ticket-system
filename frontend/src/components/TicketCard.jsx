import { useNavigate } from 'react-router-dom';

function formatVnd(amount) {
  return amount.toLocaleString('vi-VN') + 'đ';
}

export default function TicketCard({ ticketType }) {
  const navigate = useNavigate();
  const { ticketTypeId, name, price, totalQuantity, available } = ticketType;
  const soldRatio = totalQuantity > 0 ? ((totalQuantity - available) / totalQuantity) * 100 : 0;
  const isSoldOut = available <= 0;

  return (
    <div className="ticket-card">
      <h3>{name}</h3>
      <div className="ticket-price">{formatVnd(price)}</div>
      <div className="ticket-availability">
        Còn lại {available}/{totalQuantity} vé
      </div>
      <div className="progress-bar">
        <div className="progress-bar-fill" style={{ width: `${soldRatio}%` }} />
      </div>
      <button
        className="btn btn-primary"
        disabled={isSoldOut}
        onClick={() => navigate(`/booking/${ticketTypeId}`)}
      >
        {isSoldOut ? 'Đã hết vé' : 'Chọn vé'}
      </button>
    </div>
  );
}
