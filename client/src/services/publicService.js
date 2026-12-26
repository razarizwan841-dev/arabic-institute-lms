import { api } from './api.js';

const getPublicCourses = () => api('/public/courses', { method: 'GET' });
const getSampleLectures = () => api('/public/lectures/samples', { method: 'GET' });

const getBatchesByLevel = (levelId) => api(`/public/batches?levelId=${encodeURIComponent(levelId)}`, { method: 'GET' });
const getTeam = () => api('/public/team', { method: 'GET' });
const getReviews = () => api('/public/reviews', { method: 'GET' });
const getUpcomingBatch = () => api('/public/upcoming-batch', { method: 'GET' });
const getUpcomingBatches = () => api('/public/upcoming-batches', { method: 'GET' });

const createAdmissionInquiry = (inquiry) => api('/public/pre-register', { method: 'POST', data: inquiry });
const createContactMessage = (message) => api('/public/contact', { method: 'POST', data: message });

export {
  getPublicCourses,
  getSampleLectures,
  getBatchesByLevel,
  getTeam,
  getReviews,
  getUpcomingBatch,
  getUpcomingBatches,
  createAdmissionInquiry,
  createContactMessage,
};
