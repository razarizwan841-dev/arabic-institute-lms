import { api } from './api.js';

const requestLoginOtp = (email) => api('/auth/login/request-otp', { method: 'POST', data: { email } });
const verifyLoginOtp = (email, code) => api('/auth/login/verify-otp', { method: 'POST', data: { email, code } });

const requestSignupOtp = (email) => api('/auth/signup/request-otp', { method: 'POST', data: { email } });
const verifySignupOtp = (email, code) => api('/auth/signup/verify-otp', { method: 'POST', data: { email, code } });

const completeSignup = ({
  signupToken,
  name,
  phone,
  country,
  timezone,
  preferredLanguage,
  requestedLevel,
  classMode,
  gender,
}) =>
  api('/auth/signup/complete', {
    method: 'POST',
    data: { signupToken, name, phone, country, timezone, preferredLanguage, requestedLevel, classMode, gender },
  });

const logout = () => api('/auth/logout', { method: 'POST' });

// UX-S1-FIX: session flag — /auth/me sirf tab call karo jab logged-in ho,
// warna logout ke baad har app load par console mein 401 aata tha.
const SESSION_FLAG = 'lms.session';

const hasSession = () => {
  try {
    return window.localStorage.getItem(SESSION_FLAG) === '1';
  } catch {
    return true; // localStorage unavailable → purani behavior (me() hamesha call)
  }
};

const clearSession = () => {
  try {
    window.localStorage.removeItem(SESSION_FLAG);
  } catch {
    // ignore (private mode)
  }
};

const me = async () => {
  try {
    const response = await api('/auth/me', { method: 'GET' });
    try {
      window.localStorage.setItem(SESSION_FLAG, '1');
    } catch {
      // ignore (private mode)
    }
    return response;
  } catch (err) {
    clearSession(); // session khatam → agla boot me() na maange
    throw err;
  }
};

const adminVerifyTotp = ({ challengeToken, code }) => api('/auth/admin/verify-totp', { method: 'POST', data: { challengeToken, code } });

const requestReauthOtp = () => api('/auth/reauth/request-otp', { method: 'POST' });
const verifyReauthOtp = ({ code, totpCode }) => api('/auth/reauth/verify-otp', { method: 'POST', data: { code, totpCode } });

export { requestLoginOtp, verifyLoginOtp, requestSignupOtp, verifySignupOtp, completeSignup, logout, me, hasSession, clearSession, adminVerifyTotp, requestReauthOtp, verifyReauthOtp };
