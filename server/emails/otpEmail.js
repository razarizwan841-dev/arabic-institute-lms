// OTP Email Template (AUTH_OTP_SPEC.md section 7 & TECHNICAL_STANDARDS.md section 2)

function getOtpEmailContent({ code, purpose = 'login', lang = 'en' }) {
  const isRtl = lang === 'ur' || lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const textAlign = isRtl ? 'right' : 'left';

  const translations = {
    en: {
      subject: 'Your Institute Verification Code',
      greeting: 'Peace be upon you,',
      loginBody: 'Use the following one-time code to sign in to your institute account:',
      signupBody: 'Use the following one-time code to complete your institute registration:',
      reauthBody: 'Use the following one-time code to verify your identity for this sensitive action:',
      emailChangeBody: 'Use the following one-time code to confirm your new email address:',
      warning: 'Do not share this code with anyone. If you did not request this code, please ignore this email.',
      validity: 'This code is valid for 10 minutes.'
    },
    ur: {
      subject: 'آپ کا تصدیقی کوڈ - معہد',
      greeting: 'السلام علیکم ورحمۃ اللہ،',
      loginBody: 'اپنے ادارے کے اکاؤنٹ میں لاگ ان کے لیے نیچے دیا گیا تصدیقی کوڈ استعمال کریں:',
      signupBody: 'ادارے میں رجسٹریشن مکمل کرنے کے لیے نیچے دیا گیا تصدیقی کوڈ استعمال کریں:',
      reauthBody: 'اس اہم کارروائی کے لیے اپنی تصدیق کا یک وقتی کوڈ استعمال کریں:',
      emailChangeBody: 'اپنا نیا ای میل ایڈریس تصدیق کرنے کے لیے یہ کوڈ استعمال کریں:',
      warning: 'یہ کوڈ کسی سے شیئر نہ کریں۔ اگر آپ نے یہ درخواست نہیں کی تو اس پیغام کو نظر انداز کریں۔',
      validity: 'یہ کوڈ 10 منٹ کے لیے کارآمد ہے۔'
    },
    ar: {
      subject: 'رمز التحقق الخاص بك - المعهد',
      greeting: 'السلام عليكم ورحمة الله،',
      loginBody: 'استخدم رمز التحقق التالي لتسجيل الدخول إلى حسابك في المعهد:',
      signupBody: 'استخدم رمز التحقق التالي لإكمال التسجيل في المعهد:',
      reauthBody: 'استخدم رمز التحقق التالي لتأكيد هويتك لهذا الإجراء الحساس:',
      emailChangeBody: 'استخدم رمز التحقق التالي لتأكيد عنوان بريدك الإلكتروني الجديد:',
      warning: 'لا تشارك هذا الرمز مع أي شخص. إذا لم تكن قد طلبت هذا الرمز، يُرجى تجاهل هذه الرسالة.',
      validity: 'هذا الرمز صالح لمدة 10 دقائق.'
    }
  };

  const t = translations[lang] || translations.en;

  let bodyText = t.loginBody;
  if (purpose === 'signup') {
    bodyText = t.signupBody;
  } else if (purpose === 'reauth') {
    bodyText = t.reauthBody;
  } else if (purpose === 'email_change') {
    bodyText = t.emailChangeBody;
  }

  const html = `
    <!DOCTYPE html>
    <html lang="${lang}" dir="${dir}">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${t.subject}</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #030712;
          color: #f3f4f6;
          margin: 0;
          padding: 24px;
        }
        .container {
          max-width: 520px;
          margin: 0 auto;
          background-color: #111827;
          border: 1px solid #1f2937;
          border-radius: 12px;
          padding: 32px;
          direction: ${dir};
          text-align: ${textAlign};
        }
        .header {
          font-size: 20px;
          font-weight: 700;
          color: #10b981;
          margin-bottom: 20px;
        }
        .greeting {
          font-size: 16px;
          margin-bottom: 16px;
          color: #e5e7eb;
        }
        .body-text {
          font-size: 14px;
          color: #9ca3af;
          line-height: 1.6;
          margin-bottom: 24px;
        }
        .code-box {
          background-color: #1f2937;
          border: 1px solid #374151;
          border-radius: 8px;
          padding: 16px 24px;
          font-size: 32px;
          font-weight: 700;
          letter-spacing: 8px;
          color: #10b981;
          text-align: center;
          margin: 24px 0;
          font-family: monospace;
          direction: ltr;
        }
        .validity {
          font-size: 13px;
          color: #6b7280;
          text-align: center;
          margin-bottom: 20px;
        }
        .warning {
          font-size: 13px;
          color: #ef4444;
          background-color: rgba(239, 68, 68, 0.1);
          border-left: 3px solid #ef4444;
          padding: 12px;
          border-radius: 4px;
          margin-top: 24px;
          line-height: 1.5;
        }
        .footer {
          margin-top: 32px;
          padding-top: 16px;
          border-top: 1px solid #1f2937;
          font-size: 12px;
          color: #6b7280;
          text-align: center;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">معهد اللغة العربية والشريعة الإسلامية</div>
        <div class="greeting">${t.greeting}</div>
        <div class="body-text">${bodyText}</div>
        <div class="code-box">${code}</div>
        <div class="validity">${t.validity}</div>
        <div class="warning">${t.warning}</div>
        <div class="footer">
          Institute of Arabic Language & Islamic Sharia — Karachi
        </div>
      </div>
    </body>
    </html>
  `;

  return {
    subject: t.subject,
    html,
    text: `${t.greeting}\n\n${bodyText}\n\n${code}\n\n${t.validity}\n\n${t.warning}`
  };
}

module.exports = {
  getOtpEmailContent
};
