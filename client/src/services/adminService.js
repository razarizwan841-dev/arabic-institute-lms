import { api } from './api.js';

const getStudents = () => api('/admin/students', { method: 'GET' });

const listActiveBatches = () => api('/admin/batches', { method: 'GET' });

// BCRUD-C1 – create batch (teacher create endpoint; admin allowed too)
const createBatch = (body) => api('/classes', { method: 'POST', data: body });

// SCH3 – Admin batch schedule management
const updateBatchSchedule = (id, body) => api(`/admin/batches/${id}/schedule`, { method: 'PATCH', data: body });
// O2O-2 – admin rename (custom name disables auto naming)
const updateBatchName = (id, body) => api(`/admin/batches/${id}/name`, { method: 'PATCH', data: body });
// BT-C1 – admin batch teacher + students assignment
const updateBatchAssignment = (id, body) =>
  api(`/admin/batches/${id}/assignment`, { method: 'PATCH', data: body });

const addCancelledDate = (id, date) =>
  api(`/admin/batches/${id}/cancelled-dates`, { method: 'POST', data: { date } });

const addSubstitution = (id, body) => api(`/admin/batches/${id}/substitutions`, { method: 'POST', data: body });

const listStudentOptions = () => api('/admin/students/options', { method: 'GET' });

const listTeacherOptions = () => api('/admin/teachers/options', { method: 'GET' });

// ATS-S1 – admin dashboard counts + teacher-wise batch summary
const getAdminDashboard = () => api('/admin/dashboard', { method: 'GET' });
const getTeachersSummary = () => api('/admin/teachers/summary', { method: 'GET' });

const getPayments = (status) => api(`/admin/payments${status ? `?status=${encodeURIComponent(status)}` : ''}`, { method: 'GET' });
const approvePayment = (id, reauthToken) => api(`/admin/payments/${id}/approve`, { method: 'POST', headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined });
const rejectPayment = (id, reason, reauthToken) => api(`/admin/payments/${id}/reject`, { method: 'POST', data: { reason }, headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined });
const getReceiptDownloadUrl = (id) => api(`/admin/payments/${id}/receipt`, { method: 'GET' });

const getTeachers = () => api('/admin/teachers', { method: 'GET' });
const createTeacher = (body) => api('/admin/teachers', { method: 'POST', data: body });
// STEP TEACHER-STATUS – active/suspended toggle (X-Reauth required)
const updateTeacherStatus = (id, accountStatus, reauthToken) =>
  api(`/admin/teachers/${id}/status`, {
    method: 'PATCH',
    data: { accountStatus },
    headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined
  });

// STEP TEACHER-SHEET-EDIT ? edit teacher (email change par X-Reauth)
const updateTeacher = (id, body, reauthToken) =>
  api(`/admin/teachers/${id}`, {
    method: 'PATCH',
    data: body,
    headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined
  });
const updateStudent = (id, body) => api(`/admin/students/${id}`, { method: 'PATCH', data: body });
const toggleStudentLock = (id, body) => api(`/admin/students/${id}/lock`, { method: 'PATCH', data: body });

const listLeaves = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.role) qs.set('role', params.role);
  if (params.page) qs.set('page', params.page);
  if (params.limit) qs.set('limit', params.limit);
  const query = qs.toString();
  return api(`/admin/leaves${query ? `?${query}` : ''}`, { method: 'GET' });
};

const updateLeaveDecision = (id, body, reauthToken) => api(`/admin/leaves/${id}`, {
  method: 'PATCH',
  data: body,
  headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined
});

const getBatchAttendance = (batchId, date) => {
  const qs = new URLSearchParams();
  if (date) qs.set('date', date);
  const query = qs.toString();
  return api(`/admin/batches/${batchId}/attendance${query ? `?${query}` : ''}`, { method: 'GET' });
};

const listClasses = () => api('/classes', { method: 'GET' });

const listRecordings = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.batchId) qs.set('batchId', params.batchId);
  const query = qs.toString();
  return api(`/admin/recordings${query ? `?${query}` : ''}`, { method: 'GET' });
};

const listContactMessages = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.isRead !== undefined && params.isRead !== null && params.isRead !== '') {
    qs.set('isRead', String(params.isRead));
  }
  const query = qs.toString();
  return api(`/admin/contact-messages${query ? `?${query}` : ''}`, { method: 'GET' });
};

const markContactMessageRead = (id) =>
  api(`/admin/contact-messages/${id}`, { method: 'PATCH', data: { isRead: true } });

const listReviews = () => api('/admin/reviews', { method: 'GET' });

const approveReview = (id) => api(`/admin/reviews/${id}/approve`, { method: 'POST' });

const hideReview = (id) => api(`/admin/reviews/${id}/hide`, { method: 'POST' });

const deleteReview = (id) => api(`/admin/reviews/${id}`, { method: 'DELETE' });
const getReviewVideoUsage = () => api('/admin/reviews/video/usage', { method: 'GET' });
const presignReviewVideo = (body) => api('/admin/reviews/video/presign', { method: 'POST', data: body });
const confirmReviewVideo = (body) => api('/admin/reviews/video/confirm', { method: 'POST', data: body });

const getSettings = () => api('/admin/settings', { method: 'GET' });

const updateSettings = (body) => api('/admin/settings', { method: 'PUT', data: body });

const listAdmissionInquiries = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.q) qs.set('q', params.q);
  if (params.page) qs.set('page', params.page);
  if (params.limit) qs.set('limit', params.limit);
  const query = qs.toString();
  return api(`/admin/admission-inquiries${query ? `?${query}` : ''}`, { method: 'GET' });
};

const updateAdmissionInquiryStatus = (id, status) =>
  api(`/admin/admission-inquiries/${id}/status`, { method: 'PATCH', data: { status } });

const listLevels = () => api('/admin/levels', { method: 'GET' });

const listUpcomingBatches = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', params.page);
  if (params.limit) qs.set('limit', params.limit);
  const query = qs.toString();
  return api(`/admin/upcoming-batches${query ? `?${query}` : ''}`, { method: 'GET' });
};

const createUpcomingBatch = (body) => api('/admin/upcoming-batches', { method: 'POST', data: body });

const updateUpcomingBatch = (id, body) => api(`/admin/upcoming-batches/${id}`, { method: 'PATCH', data: body });

const setUpcomingBatchHidden = (id, isHidden) => api(`/admin/upcoming-batches/${id}/hidden`, { method: 'PATCH', data: { isHidden } });

const deleteUpcomingBatch = (id) => api(`/admin/upcoming-batches/${id}`, { method: 'DELETE' });

const listTeamMembers = () => api('/admin/team-members', { method: 'GET' });
const getTeamMember = (id) => api(`/admin/team-members/${id}`, { method: 'GET' });

const createTeamMember = (body) => api('/admin/team-members', { method: 'POST', data: body });

const updateTeamMember = (id, body) => api(`/admin/team-members/${id}`, { method: 'PATCH', data: body });

const deleteTeamMember = (id) => api(`/admin/team-members/${id}`, { method: 'DELETE' });

// R2-S1 – direct R2 upload: presign -> browser PUT -> confirm (fileKey kabhi client par nahi)
const presignBook = (body) => api('/admin/books/presign', { method: 'POST', data: body });

const confirmBook = (body) => api('/admin/books/confirm', { method: 'POST', data: body });

const listBooks = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.levelId) qs.set('levelId', params.levelId);
  const query = qs.toString();
  return api(`/admin/books${query ? `?${query}` : ''}`, { method: 'GET' });
};

const deleteBook = (id) => api(`/admin/books/${id}`, { method: 'DELETE' });

const setBookHidden = (id, isHidden) =>
  api(`/admin/books/${id}/hidden`, { method: 'PATCH', data: { isHidden } });

export { getStudents, listActiveBatches, createBatch, updateBatchSchedule, updateBatchName, updateBatchAssignment, addCancelledDate, addSubstitution, listStudentOptions, listTeacherOptions, getAdminDashboard, getTeachersSummary, getPayments, approvePayment, rejectPayment, getReceiptDownloadUrl, getTeachers, createTeacher, updateTeacher, updateTeacherStatus, updateStudent, toggleStudentLock, listLeaves, updateLeaveDecision, getBatchAttendance, listClasses, listRecordings, listContactMessages, markContactMessageRead, listReviews, approveReview, hideReview, deleteReview, getReviewVideoUsage, presignReviewVideo, confirmReviewVideo, getSettings, updateSettings, listAdmissionInquiries, updateAdmissionInquiryStatus, listLevels, listUpcomingBatches, createUpcomingBatch, updateUpcomingBatch, setUpcomingBatchHidden, deleteUpcomingBatch, listTeamMembers, getTeamMember, createTeamMember, updateTeamMember, deleteTeamMember, presignBook, confirmBook, listBooks, deleteBook, setBookHidden };
