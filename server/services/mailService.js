// Mail Service with Resend and Cap Guard (AUTH_OTP_SPEC.md section 2 & 7)
const { Resend } = require('resend');
const { Counter } = require('../models');
const { getDayKey, getMonthKey } = require('../utils/dates');
const AppError = require('../utils/AppError');
const { getOtpEmailContent } = require('../emails/otpEmail');

let resendClient = null;

// P0 PROD-R1-FIX: production startup guard – fake/missing Resend key se OTP emails
// kabhi deliver nahi honge, isliye startup par hi fail karo (app load par call hota hai:
// app -> routes -> controllers -> mailService)
function assertProductionMailConfig() {
  if (process.env.NODE_ENV !== 'production') return;
  const key = process.env.RESEND_API_KEY;
  if (!key || String(key).trim() === '' || key === 'test_resend_key') {
    console.error(
      '[CONFIG ERROR] RESEND_API_KEY production me set karein (missing ya test_resend_key hai). Server band kiya ja raha hai.'
    );
    process.exit(1);
  }
}
assertProductionMailConfig();

function getResendClient() {
  if (!resendClient && process.env.RESEND_API_KEY) {
    resendClient = new Resend(process.env.RESEND_API_KEY);
  }
  return resendClient;
}

// Atomically check and reserve email quota
async function checkAndReserveEmailQuota() {
  const dailyCap = parseInt(process.env.EMAIL_DAILY_CAP, 10) || 90;
  const monthlyCap = parseInt(process.env.EMAIL_MONTHLY_CAP, 10) || 2800;

  const dayKey = getDayKey();
  const monthKey = getMonthKey();

  // Atomically increment day counter
  const dayDoc = await Counter.findByIdAndUpdate(
    dayKey,
    { $inc: { sequenceValue: 1 } },
    { new: true, upsert: true }
  );

  // Atomically increment month counter
  const monthDoc = await Counter.findByIdAndUpdate(
    monthKey,
    { $inc: { sequenceValue: 1 } },
    { new: true, upsert: true }
  );

  // Check if either exceeds the cap
  if (dayDoc.sequenceValue > dailyCap || monthDoc.sequenceValue > monthlyCap) {
    // Revert increments
    await Counter.findByIdAndUpdate(dayKey, { $inc: { sequenceValue: -1 } });
    await Counter.findByIdAndUpdate(monthKey, { $inc: { sequenceValue: -1 } });

    throw new AppError(
      'EMAIL_QUOTA_REACHED',
      'Email system daily or monthly quota reached, please try again later',
      503
    );
  }
}

async function sendMail({ to, subject, html, text }) {
  // 1. Guard against email quota limits
  await checkAndReserveEmailQuota();

  const from = process.env.MAIL_FROM || 'Institute <noreply@yourdomain.com>';
  const replyTo = process.env.MAIL_REPLY_TO || 'institutearabicshariah@gmail.com';

  // 2. In test mode or when no API key is provided, log and resolve
  if (process.env.NODE_ENV === 'test' || !process.env.RESEND_API_KEY || process.env.RESEND_API_KEY === 'test_resend_key') {
    return { id: 'mock-mail-id', to, subject };
  }

  // 3. Send using Resend SDK
  const resend = getResendClient();
  const { data, error } = await resend.emails.send({
    from,
    to: [to],
    reply_to: replyTo,
    subject,
    html,
    text
  });

  if (error) {
    console.error('[MAIL ERROR] Failed to send email via Resend:', error);
    throw new AppError('INTERNAL', 'Failed to send verification email', 500);
  }

  return data;
}

async function sendOtpMail({ to, code, purpose, lang = 'en' }) {
  const emailContent = getOtpEmailContent({ code, purpose, lang });
  return sendMail({
    to,
    subject: emailContent.subject,
    html: emailContent.html,
    text: emailContent.text
  });
}

module.exports = {
  checkAndReserveEmailQuota,
  sendMail,
  sendOtpMail
};
