const env = import.meta.env || {};
const BASE_URL = env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const api = async (endpoint, { method = 'GET', data, headers } = {}) => {
  const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(headers || {}),
    },
    body: isFormData ? data : data ? JSON.stringify(data) : undefined,
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(body?.error?.message || 'Request failed');
    error.code = body?.error?.code;
    error.status = response.status;
    error.details = body?.error?.details;
    error.requestId = body?.error?.requestId;
    throw error;
  }

  return body;
};

export { api };
