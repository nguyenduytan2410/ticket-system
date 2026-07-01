import { api } from './api';

export async function fetchTicketSummary() {
  const { data } = await api.get('/tickets/summary');
  return data.data;
}
