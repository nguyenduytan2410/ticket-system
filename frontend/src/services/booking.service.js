import { api } from './api';

export async function holdTicket(ticketTypeId) {
  const { data } = await api.post('/bookings/hold', { ticketTypeId });
  return data.data;
}

export async function confirmPayment({ bookingId, buyerName, buyerEmail, buyerPhone }) {
  const { data } = await api.post('/payments/confirm', { bookingId, buyerName, buyerEmail, buyerPhone });
  return data.data;
}
