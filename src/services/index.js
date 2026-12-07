import { http } from './api.js';

// كل دالة تغلّف endpoint واحدًا من توثيق الـ APIs. الأسماء قريبة من وظائفها.

export const authApi = {
  register: (body) => http.post('/auth/register', body),
  login: (body) => http.post('/auth/login', body),
  me: () => http.get('/auth/me'),
  logout: () => http.post('/auth/logout'),
};

export const restaurantApi = {
  list: (q) => http.get('/restaurants', { params: q ? { q } : {} }),
  get: (id) => http.get(`/restaurants/${id}`),
  menu: (id) => http.get(`/restaurants/${id}/menu`),
};

export const orderApi = {
  list: (filters = {}) => http.get('/group-orders', { params: filters }),
  create: (body) => http.post('/group-orders', body),
  get: (id) => http.get(`/group-orders/${id}`),
  join: (joinCode) => http.post('/group-orders/join', { joinCode }),
  update: (id, body) => http.patch(`/group-orders/${id}`, body),
  members: (id) => http.get(`/group-orders/${id}/members`),
  leave: (id) => http.delete(`/group-orders/${id}/members/me`),
  cart: (id) => http.get(`/group-orders/${id}/cart`),
  addItem: (id, body) => http.post(`/group-orders/${id}/cart/items`, body),
  updateItem: (id, itemId, body) => http.patch(`/group-orders/${id}/cart/items/${itemId}`, body),
  removeItem: (id, itemId) => http.delete(`/group-orders/${id}/cart/items/${itemId}`),
  lock: (id) => http.post(`/group-orders/${id}/lock`),
  reopen: (id, body) => http.post(`/group-orders/${id}/reopen`, body),
  confirm: (id) => http.post(`/group-orders/${id}/confirm`),
  setStatus: (id, status) => http.patch(`/group-orders/${id}/status`, { status }),
  summary: (id) => http.get(`/group-orders/${id}/summary`),
  bill: (id) => http.get(`/group-orders/${id}/bill`),
  setPayment: (id, userId, paid) => http.patch(`/group-orders/${id}/members/${userId}/payment`, { paid }),
};

export const adminApi = {
  createRestaurant: (body) => http.post('/admin/restaurants', body),
  updateRestaurant: (id, body) => http.patch(`/admin/restaurants/${id}`, body),
  createMenuItem: (restaurantId, body) => http.post(`/admin/restaurants/${restaurantId}/menu`, body),
  updateMenuItem: (restaurantId, itemId, body) =>
    http.patch(`/admin/restaurants/${restaurantId}/menu/${itemId}`, body),
};
