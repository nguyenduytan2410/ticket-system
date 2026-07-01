import { useCallback, useEffect, useState } from 'react';
import { fetchTicketSummary } from '../services/ticket.service';
import { useSocket } from '../context/SocketContext';

export function useTickets() {
  const { socket } = useSocket();
  const [ticketTypes, setTicketTypes] = useState([]);
  const [status, setStatus] = useState('loading'); // idle | loading | success | error
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const data = await fetchTicketSummary();
      setTicketTypes(data.ticketTypes);
      setStatus('success');
    } catch (err) {
      setError(err.message);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    function handleCounts(payload) {
      setTicketTypes(payload.ticketTypes);
    }
    socket.on('ticket:counts', handleCounts);
    return () => socket.off('ticket:counts', handleCounts);
  }, [socket]);

  return { ticketTypes, status, error, reload: load };
}
