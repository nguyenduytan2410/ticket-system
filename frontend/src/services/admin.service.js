import { api } from './api';

export async function adminLogin(username, password) {
  const { data } = await api.post('/admin/login', { username, password });
  return data.data;
}

export async function fetchAdminStats() {
  const { data } = await api.get('/admin/stats');
  return data.data;
}

export async function fetchHeldTickets() {
  const { data } = await api.get('/admin/held-tickets');
  return data.data;
}
