// api.js — Reusable API service functions for communicating with the EliteX backend

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const buildQuery = (params = {}) => {
  const clean = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') clean[k] = v;
  });
  const q = new URLSearchParams(clean).toString();
  return q ? `?${q}` : '';
};

function getAuthHeaders(extraHeaders = {}) {
  const token = localStorage.getItem('elitex_token');
  const headers = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: getAuthHeaders(options.headers),
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

// ---- Auth & Profile ----
export const loginApi = (email, password) =>
  request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

export const registerApi = (payload) =>
  request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const getCurrentUserApi = () => request('/auth/me');

export const updateProfileApi = (updates) =>
  request('/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(updates),
  });

export const changePasswordApi = (currentPassword, newPassword) =>
  request('/auth/password', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newPassword }),
  });

// ---- EliteEats (Foods) ----
export const getFoodsApi = (params = {}) => {
  const cleanParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      cleanParams[key] = value;
    }
  });
  const query = new URLSearchParams(cleanParams).toString();
  return request(`/foods${query ? `?${query}` : ''}`);
};

export const getFoodByIdApi = (id) => request(`/foods/${id}`);

export const getFoodReviewsApi = (id) => request(`/foods/${id}/reviews`);

// ---- EliteMart (Groceries) ----
export const getGroceriesApi = (params = {}) => request(`/groceries${buildQuery(params)}`);

// ---- Orders ----
export const getOrdersApi = () => request('/orders');

export const createOrderApi = (type, items) =>
  request('/orders', {
    method: 'POST',
    body: JSON.stringify({ type, items }),
  });

export const rateOrderApi = (orderId, rating, review = '') =>
  request(`/orders/${orderId}/rate`, {
    method: 'POST',
    body: JSON.stringify({ rating, review }),
  });

export const cancelOrderApi = (orderId) =>
  request(`/orders/${orderId}/cancel`, {
    method: 'PUT',
  });

export const updateOrderStatusApi = (orderId, status) =>
  request(`/orders/${orderId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });

// ---- EliteRide ----
export const getRidesApi = (params = {}) => request(`/rides${buildQuery(params)}`);

export const getRideByIdApi = (id) => request(`/rides/${id}`);

export const createRideApi = (rideData) =>
  request('/rides', {
    method: 'POST',
    body: JSON.stringify(rideData),
  });

export const updateRideApi = (id, updates) =>
  request(`/rides/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });

export const deleteRideApi = (id) =>
  request(`/rides/${id}`, {
    method: 'DELETE',
  });

export const getMyRideBookingsApi = () => request('/rides/bookings/my');

export const createRideBookingApi = (booking) =>
  request('/rides/bookings', {
    method: 'POST',
    body: JSON.stringify(booking),
  });

export const cancelRideBookingApi = (bookingId) =>
  request(`/rides/bookings/${bookingId}/cancel`, {
    method: 'PUT',
  });

// ---- SOS Emergency ----
export const createSosApi = (payload) =>
  request('/sos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const getMySosApi = () => request('/sos/my');

export const cancelSosApi = (id) =>
  request(`/sos/${id}/cancel`, {
    method: 'PUT',
  });

// ---- EliteBot Chat ----
export const sendChatMessageApi = (message) =>
  request('/chat/message', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });

export const getChatHistoryApi = () => request('/chat/history');

export const clearChatHistoryApi = () =>
  request('/chat/history', {
    method: 'DELETE',
  });

// ---- Vendor Portal ----
export const vendorLoginApi = (email, password) =>
  request('/vendor/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

export const getVendorDashboardApi = () => request('/vendor/dashboard');

export const getVendorFoodsApi = (params = {}) =>
  request(`/vendor/foods${buildQuery(params)}`);

export const getVendorGroceriesApi = (params = {}) =>
  request(`/vendor/groceries${buildQuery(params)}`);

export const getVendorOrdersApi = (params = {}) =>
  request(`/vendor/orders${buildQuery(params)}`);

// ---- Admin Portal ----

export const adminLoginApi = (email, password, rememberMe = false) =>
  request('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, rememberMe }),
  });

export const getAdminDashboardApi = () => request('/admin/dashboard');

export const getAdminUsersApi = (params = {}) =>
  request(`/admin/users${buildQuery(params)}`);

export const getAdminUserDetailsApi = (id) => request(`/admin/users/${id}`);

export const updateAdminUserStatusApi = (id, payload) =>
  request(`/admin/users/${id}/status`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const deleteAdminUserApi = (id) =>
  request(`/admin/users/${id}`, {
    method: 'DELETE',
  });

export const getAdminFoodsApi = (params = {}) =>
  request(`/admin/foods${buildQuery(params)}`);

export const createFoodApi = (payload) =>
  request('/foods', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateFoodApi = (id, payload) =>
  request(`/foods/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const deleteFoodApi = (id) =>
  request(`/foods/${id}`, {
    method: 'DELETE',
  });

export const getAdminGroceriesApi = (params = {}) =>
  request(`/admin/groceries${buildQuery(params)}`);

export const createGroceryApi = (payload) =>
  request('/groceries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateGroceryApi = (id, payload) =>
  request(`/groceries/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const deleteGroceryApi = (id) =>
  request(`/groceries/${id}`, {
    method: 'DELETE',
  });

export const getAdminOrdersApi = (params = {}) =>
  request(`/admin/orders${buildQuery(params)}`);

export const updateAdminOrderStatusApi = (id, status) =>
  request(`/admin/orders/${id}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });

export const getAdminRatingsApi = (params = {}) =>
  request(`/admin/ratings${buildQuery(params)}`);

export const moderateAdminRatingApi = (id, ratingStatus, moderationNote = '') =>
  request(`/admin/ratings/${id}/moderate`, {
    method: 'PUT',
    body: JSON.stringify({ ratingStatus, moderationNote }),
  });

export const getAdminRidesApi = (params = {}) =>
  request(`/admin/rides${buildQuery(params)}`);

export const updateAdminRideApi = (id, payload) =>
  request(`/admin/rides/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const deleteAdminRideApi = (id) =>
  request(`/admin/rides/${id}`, {
    method: 'DELETE',
  });

export const updateAdminRideBookingStatusApi = (id, status) =>
  request(`/admin/rides/bookings/${id}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });

export const getAdminSosApi = (params = {}) =>
  request(`/admin/sos${buildQuery(params)}`);

export const updateAdminSosStatusApi = (id, status, adminNote = '') =>
  request(`/admin/sos/${id}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status, adminNote }),
  });

export const getAdminAnalyticsApi = () => request('/admin/analytics');

export const getAdminProfileApi = () => request('/admin/profile');

export const updateAdminProfileApi = (payload) =>
  request('/admin/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
