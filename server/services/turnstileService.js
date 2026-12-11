// Cloudflare Turnstile Captcha Verification Service
const AppError = require('../utils/AppError');

async function verifyTurnstileToken(token, remoteIp) {
  const secret = process.env.TURNSTILE_SECRET;

  // In test environment or development without Turnstile configured, bypass check
  if (process.env.NODE_ENV === 'test' || !secret || secret.trim() === '') {
    return true;
  }

  if (!token) {
    throw new AppError('VALIDATION', 'Captcha verification is required', 400, [
      { field: 'turnstileToken', message: 'Turnstile token is required' }
    ]);
  }

  // Cloudflare test tokens
  if (token.startsWith('1x0000000000000000000000') || token === 'dummy_token') {
    return true;
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secret);
    formData.append('response', token);
    if (remoteIp) {
      formData.append('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });

    const outcome = await res.json();
    if (!outcome.success) {
      throw new AppError('VALIDATION', 'Captcha verification failed, please try again', 400, [
        { field: 'turnstileToken', message: 'Invalid captcha challenge' }
      ]);
    }

    return true;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    console.error('[TURNSTILE ERROR]', error);
    throw new AppError('INTERNAL', 'Captcha verification service error', 500);
  }
}

module.exports = {
  verifyTurnstileToken
};
