import { api } from './api.js';

const getSalary = () => api('/teacher/salary', { method: 'GET' });

const getTeacherDashboard = () => api('/teacher/dashboard', { method: 'GET' });

const getSalaryProfile = () => api('/teacher/profile/salary', { method: 'GET' });

const createAssignment = (body) => api('/teacher/assignments', { method: 'POST', data: body });

const listAssignments = (params) => api(`/teacher/assignments${params ? `?${new URLSearchParams(params).toString()}` : ''}`, { method: 'GET' });

const getSubmissions = (id) => api(`/teacher/assignments/${id}/submissions`, { method: 'GET' });

const listStudents = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.page) qs.set('page', params.page);
  if (params.limit) qs.set('limit', params.limit);
  const query = qs.toString();
  return api(`/teacher/students${query ? `?${query}` : ''}`, { method: 'GET' });
};

const listBatches = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.page) qs.set('page', params.page);
  if (params.limit) qs.set('limit', params.limit);
  const query = qs.toString();
  return api(`/teacher/batches${query ? `?${query}` : ''}`, { method: 'GET' });
};

const reviewSubmission = (id, studentId, body) => api(`/teacher/assignments/${id}/submissions/${studentId}`, { method: 'PATCH', data: body });

const getRoster = (batchId) => api(`/teacher/batches/${batchId}/roster`, { method: 'GET' });

const getAttendanceSheet = (batchId, date) => {
  const qs = new URLSearchParams();
  if (date) qs.set('date', date);
  const query = qs.toString();
  return api(`/teacher/batches/${batchId}/attendance${query ? `?${query}` : ''}`, { method: 'GET' });
};

const recordAttendance = (batchId, payload) => api(`/teacher/batches/${batchId}/attendance`, { method: 'PUT', data: payload });

const listLeaves = (status) => api(`/teacher/leaves${status ? `?status=${encodeURIComponent(status)}` : ''}`, { method: 'GET' });

const updateLeaveDecision = (id, body) => api(`/teacher/leaves/${id}`, { method: 'PATCH', data: body });

const getMyAttendance = () => api('/teacher/my-attendance', { method: 'GET' });

const checkInMyAttendance = () => api('/teacher/my-attendance/check-in', { method: 'POST' });

const listMyLeaves = () => api('/teacher/my-leaves', { method: 'GET' });

const requestMyLeave = (body) => api('/teacher/my-leave', { method: 'POST', data: body });

const listRecordings = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.batchId) qs.set('batchId', params.batchId);
  const query = qs.toString();
  return api(`/teacher/recordings${query ? `?${query}` : ''}`, { method: 'GET' });
};


// R2-S1 - teacher-owned books (same direct R2 upload flow as admin)
const listMyBooks = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.levelId) qs.set('levelId', params.levelId);
  const query = qs.toString();
  return api(`/teacher/books${query ? `?${query}` : ''}`, { method: 'GET' });
};

const presignBook = (body) => api('/teacher/books/presign', { method: 'POST', data: body });
const confirmBook = (body) => api('/teacher/books/confirm', { method: 'POST', data: body });
const deleteBook = (id) => api(`/teacher/books/${id}`, { method: 'DELETE' });
const setBookHidden = (id, isHidden) => api(`/teacher/books/${id}/hidden`, { method: 'PATCH', data: { isHidden } });
export { getSalary, getTeacherDashboard, getSalaryProfile, createAssignment, listAssignments, getSubmissions, reviewSubmission, listStudents, listBatches, getRoster, getAttendanceSheet, recordAttendance, listLeaves, updateLeaveDecision, getMyAttendance, checkInMyAttendance, listMyLeaves, requestMyLeave, listRecordings, listMyBooks, presignBook, confirmBook, deleteBook, setBookHidden };
