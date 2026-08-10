import axios from 'axios';

// const baseURL = "http://localhost:3000/"

// const api = axios.create({ baseURL: 'http://localhost:3000/api' });
const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const auth = {
  login: (email: string, password: string) => api.post('/auth/login', { email, password }).then(r => r.data),
  register: (data: { email: string; password: string; name: string }) => api.post('/auth/register', data).then(r => r.data),
};

export const conversations = {
  list: (orgId: string, status?: string) => api.get('/conversations', { params: { orgId, status } }).then(r => r.data),
  get: (id: string) => api.get(`/conversations/${id}`).then(r => r.data),
  create: (data: { organizationId: string; customerName?: string; customerId?: string; platform?: string }) => api.post('/conversations', data).then(r => r.data),
  updateStatus: (id: string, status: string) => api.patch(`/conversations/${id}/status`, { status }).then(r => r.data),
  assign: (id: string, userId: string) => api.patch(`/conversations/${id}/assign`, { userId }).then(r => r.data),
};

export const messages = {
  send: (data: { content: string; role: string; type: string; conversationId: string }) => api.post('/messages', data).then(r => r.data),
  list: (conversationId: string) => api.get(`/messages/${conversationId}`).then(r => r.data),
};

export const organizations = {
  create: (data: { name: string; slug: string }) => api.post('/organizations', data).then(r => r.data),
  get: (id: string) => api.get(`/organizations/${id}`).then(r => r.data),
};

export default api;
