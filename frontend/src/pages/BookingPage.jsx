import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { holdTicket, confirmPayment } from '../services/booking.service';
import { fetchTicketSummary } from '../services/ticket.service';
import LoadingButton from '../components/LoadingButton';
import CountdownTimer from '../components/CountdownTimer';
import BookingForm from '../components/BookingForm';
import { useSocket } from '../context/SocketContext';

// phase: idle -> holding -> held -> paying -> paid | expired | error
export default function BookingPage() {
  const { ticketTypeId } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket();

  const [ticketTypeInfo, setTicketTypeInfo] = useState(null);
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState(null);
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    fetchTicketSummary()
      .then((data) => {
        const tt = data.ticketTypes.find((t) => t.ticketTypeId === ticketTypeId);
        setTicketTypeInfo(tt || null);
      })
      .catch(() => {});
  }, [ticketTypeId]);

  // Keep the displayed availability live while the user is reading this page
  // (before they've clicked "hold") — under heavy load it can sell out in
  // the seconds between page load and click, and the button should reflect
  // that instead of letting the user hit an avoidable 409.
  useEffect(() => {
    if (!socket) return undefined;
    function handleCounts(payload) {
      const tt = payload.ticketTypes.find((t) => t.ticketTypeId === ticketTypeId);
      if (tt) setTicketTypeInfo(tt);
    }
    socket.on('ticket:counts', handleCounts);
    return () => socket.off('ticket:counts', handleCounts);
  }, [socket, ticketTypeId]);

  // The backend releasing our specific ticket (sweeper or Redis TTL) is the
  // authoritative expiry signal — more reliable than the local countdown
  // alone, which can only ever say "probably expired".
  useEffect(() => {
    if (!socket || !booking) return undefined;
    function handleReleased(payload) {
      if (payload.ticketId === booking.ticketId) {
        setPhase('expired');
      }
    }
    socket.on('ticket:released', handleReleased);
    return () => socket.off('ticket:released', handleReleased);
  }, [socket, booking]);

  async function handleHold() {
    setPhase('holding');
    setError(null);
    try {
      const data = await holdTicket(ticketTypeId);
      setBooking(data);
      setPhase('held');
    } catch (err) {
      setError(err.message);
      setPhase('error');
    }
  }

  async function handlePay(formValues) {
    setPhase('paying');
    setError(null);
    try {
      await confirmPayment({ bookingId: booking.bookingId, ...formValues });
      setPhase('paid');
    } catch (err) {
      setError(err.message);
      setPhase(err.statusCode === 410 ? 'expired' : 'held');
    }
  }

  function retry() {
    setPhase('idle');
    setBooking(null);
    setError(null);
  }

  return (
    <div className="container">
      <button className="btn btn-secondary" onClick={() => navigate('/')}>
        ← Quay lại
      </button>

      <div className="card" style={{ marginTop: 16 }}>
        {!ticketTypeInfo && <div className="skeleton" style={{ height: 28, width: '40%' }} />}

        {ticketTypeInfo && (
          <>
            <h2>{ticketTypeInfo.name}</h2>
            <p className="ticket-price">{ticketTypeInfo.price.toLocaleString('vi-VN')}đ</p>
          </>
        )}

        {error && <div className="banner banner-error">{error}</div>}

        {phase === 'idle' && ticketTypeInfo && (
          <LoadingButton onClick={handleHold} disabled={ticketTypeInfo.available <= 0}>
            {ticketTypeInfo.available <= 0 ? 'Đã hết vé' : 'Giữ vé ngay (5 phút)'}
          </LoadingButton>
        )}

        {(phase === 'held' || phase === 'paying') && booking && (
          <>
            <CountdownTimer expiresAt={booking.holdExpiresAt} />
            <p style={{ textAlign: 'center', color: '#9aa1ad' }}>
              Vui lòng hoàn tất thanh toán trước khi hết thời gian giữ vé
            </p>
            <BookingForm onSubmit={handlePay} disabled={phase === 'paying'} />
          </>
        )}

        {phase === 'paid' && (
          <div className="banner banner-info">Thanh toán thành công! Hẹn gặp bạn tại concert.</div>
        )}

        {phase === 'expired' && (
          <div className="banner banner-error">
            Hết thời gian giữ vé hoặc vé đã được người khác đặt.{' '}
            <button className="btn btn-secondary" onClick={retry}>
              Thử lại
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
