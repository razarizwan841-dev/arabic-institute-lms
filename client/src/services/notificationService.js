import { api } from './api.js';

const getNotifications = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.unread) qs.set('unread', params.unread);
  if (params.page) qs.set('page', params.page);
  if (params.limit) qs.set('limit', params.limit);
  const query = qs.toString();
  return api(`/notifications${query ? `?${query}` : ''}`, { method: 'GET' });
};

const markAsRead = (id) => api(`/notifications/${id}/read`, { method: 'PATCH' });

const markAllAsRead = () => api('/notifications/read-all', { method: 'POST' });

const sendAdminNotification = (body) =>
  api('/admin/notifications', { method: 'POST', data: body });

const sendTeacherNotification = (body) =>
  api('/teacher/notifications', { method: 'POST', data: body });

const listSentNotifications = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', params.page);
  if (params.limit) qs.set('limit', params.limit);
  const query = qs.toString();
  return api(`/admin/notifications/sent${query ? `?${query}` : ''}`, { method: 'GET' });
};

const hideNotification = (id) => api(`/admin/notifications/${id}/hide`, { method: 'PATCH' });

const unhideNotification = (id) => api(`/admin/notifications/${id}/unhide`, { method: 'PATCH' });

const deleteNotification = (id, reauthToken) =>
  api(`/admin/notifications/${id}`, { method: 'DELETE', headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined });

const recallNotification = (id) => api(`/teacher/notifications/${id}/hide`, { method: 'PATCH' });

const listMySentNotifications = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', params.page);
  if (params.limit) qs.set('limit', params.limit);
  const query = qs.toString();
  return api(`/teacher/notifications/sent${query ? `?${query}` : ''}`, { method: 'GET' });
};

export { getNotifications, markAsRead, markAllAsRead, sendAdminNotification, sendTeacherNotification, listSentNotifications, hideNotification, unhideNotification, deleteNotification, recallNotification, listMySentNotifications };
