import { api } from './api.js';

const getFeeStatus = () => api('/student/fees', { method: 'GET' });

const generateVoucher = ({ forMonth } = {}) => api('/student/fees/voucher', { method: 'POST', data: { forMonth } });

const submitReceipt = (formData) => api('/student/fees/receipt', { method: 'POST', data: formData });

const getReceiptDownloadUrl = (id) => api(`/student/payments/${id}/receipt`, { method: 'GET' });

const listAssignments = (status) => api(`/student/assignments${status ? `?status=${encodeURIComponent(status)}` : ''}`, { method: 'GET' });

const getMyAttendance = () => api('/student/attendance', { method: 'GET' });

const submitReview = (body) => api('/student/reviews', { method: 'POST', data: body });

const listMyLectures = () => api('/student/lectures', { method: 'GET' });

// SCH3 – Class schedule (batch + 1-to-1)
const listMyClasses = () => api('/classes', { method: 'GET' });

const getStudentDashboard = () => api('/student/dashboard', { method: 'GET' });

// R2-S1 – books: apni level ki ya public, aur download ke liye signed URL
const listMyBooks = () => api('/student/books', { method: 'GET' });

const downloadBook = (id) => api(`/student/books/${id}/download`, { method: 'GET' });

const API_BASE = (import.meta.env && import.meta.env.VITE_API_BASE_URL) || 'http://localhost:5000/api';
const streamLectureUrl = (id) => `${API_BASE}/student/lectures/${id}/stream`;

const requestLeave = (body) => api('/student/leaves', { method: 'POST', data: body });

const listMyLeaves = () => api('/student/leaves', { method: 'GET' });

const submitAssignment = (id, formData) => api(`/student/assignments/${id}/submit`, { method: 'POST', data: formData });

export { getFeeStatus, generateVoucher, submitReceipt, getReceiptDownloadUrl, listAssignments, submitAssignment, getMyAttendance, requestLeave, listMyLeaves, listMyLectures, streamLectureUrl, submitReview, listMyClasses, getStudentDashboard, listMyBooks, downloadBook };
