import { api } from './api.js';

const getFounderDashboard = () => api('/founder/dashboard', { method: 'GET' });

// R2-S1 – Cloudflare R2 free-tier usage (storage, Class A, Class B)
const getFounderStorage = () => api('/founder/storage', { method: 'GET' });

const getTeachers = () => api('/founder/teachers', { method: 'GET' });

const setTeacherSalary = (teacherId, monthlySalary, reauthToken) =>
  api(`/founder/teachers/${teacherId}/salary`, {
    method: 'PATCH',
    data: { monthlySalary },
    headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined,
  });

const generatePayroll = (month) => api('/founder/payroll/generate', { method: 'POST', data: { month } });

const getPayroll = () => api('/founder/payroll', { method: 'GET' });

const markPayrollPaid = (id, reauthToken) =>
  api(`/founder/payroll/${id}/pay`, { method: 'POST', headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined });

const createAdmin = (body, reauthToken) =>
  api('/founder/admins', { method: 'POST', data: body, headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined });

const listAdmins = () => api('/founder/admins', { method: 'GET' });

const suspendAdmin = (id, reauthToken) =>
  api(`/founder/admins/${id}/suspend`, { method: 'PATCH', headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined });

const activateAdmin = (id, reauthToken) =>
  api(`/founder/admins/${id}/activate`, { method: 'PATCH', headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined });

const deleteAdmin = (id, reauthToken) =>
  api(`/founder/admins/${id}`, { method: 'DELETE', headers: reauthToken ? { 'X-Reauth': reauthToken } : undefined });

export { getFounderDashboard, getFounderStorage, getTeachers, setTeacherSalary, generatePayroll, getPayroll, markPayrollPaid, createAdmin, listAdmins, suspendAdmin, activateAdmin, deleteAdmin };
