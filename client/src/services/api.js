
const env = import.meta.env || {};

// CHANGE: Default API URL is now relative.
// REASON: Requests go through the same public Ngrok domain
// and Vite forwards them to the local backend.
const BASE_URL = env.VITE_API_BASE_URL || '/api';

const api = async (endpoint, { method = 'GET', data, headers } = {}) => {
  const isFormData =
    typeof FormData !== 'undefined' && data instanceof FormData;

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
