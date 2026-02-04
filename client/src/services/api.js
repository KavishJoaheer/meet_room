import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://192.168.8.27:5000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Rooms
export const getRooms = () => api.get('/rooms');
export const getRoom = (id) => api.get(`/rooms/${id}`);
export const getRoomStatus = (id) => api.get(`/rooms/${id}/status`);
export const getRoomAvailability = (id, date) => api.get(`/rooms/${id}/availability`, { params: { date } });

// Bookings
export const getBookings = (userId, date) => api.get(`/bookings/user/${userId}`, { params: { date } });
export const getRoomBookings = (roomId, date) => api.get(`/bookings/room/${roomId}`, { params: { date } });
export const getActiveBookings = () => api.get('/bookings/active/today');
export const createBooking = (bookingData) => api.post('/bookings', bookingData);
export const cancelBooking = (id, reason) => api.delete(`/bookings/${id}`, { data: { reason } });
export const getBookingAvailability = (roomId, date) => api.get(`/bookings/availability/${roomId}`, { params: { date } });

// NFC
export const scanNfc = (nfcTagId, userId) => api.post('/nfc/scan', { nfc_tag_id: nfcTagId, user_id: userId });
export const getNfcEvents = (roomId) => api.get(`/nfc/events/room/${roomId}`);

// Users
export const getUsers = () => api.get('/users');
export const getUser = (id) => api.get(`/users/${id}`);
export const createUser = (email, name) => api.post('/users', { email, name });

// Analytics
export const getDashboardAnalytics = (startDate, endDate) => 
  api.get('/analytics/dashboard', { params: { startDate, endDate } });
export const getTimelineData = (date) => api.get('/analytics/timeline', { params: { date } });

export default api;
