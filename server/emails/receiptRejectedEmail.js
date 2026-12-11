// Receipt Rejected Email Template (TECHNICAL_STANDARDS.md section 2)

function getReceiptRejectedEmailContent({ student, payment, reason, lang = 'ur' }) {
  const isRtl = lang === 'ur' || lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const textAlign = isRtl ? 'right' : 'left';

  const translations = {
    en: {
      subject: 'Fee Receipt Update — Institute of Arabic',
      greeting: `Peace be upon you, ${student.name}`,
      body: `Your payment receipt for month ${payment.forMonth} could not be approved.`,
      reasonLabel: 'Reason for rejection:',
      instruction: 'Please verify your payment transaction details and upload a clear receipt through your student portal.',
      closing: 'Contact administration if you require further assistance.'
    },
    ur: {
      subject: 'فیس رسید کا فیصلہ - معہد',
      greeting: `السلام علیکم ورحمۃ اللہ، ${student.name}`,
      body: `ماہ ${payment.forMonth} کے لیے آپ کی فیس کی رسید منظور نہیں کی جا سکی۔`,
      reasonLabel: 'نامنظوری کی وجہ:',
      instruction: 'برائے مہربانی اپنی ادائیگی کی درست تفصیلات چیک کریں اور پورٹل سے واضح رسید دوبارہ اپلوڈ کریں۔',
      closing: 'اگر آپ کو مدد کی ضرورت ہو تو ایڈمن سے رابطہ کریں۔'
    },
    ar: {
      subject: 'تحديث بشأن إيصال الرسوم - المعهد',
      greeting: `السلام عليكم ورحمة الله، ${student.name}`,
      body: `لم يتم قبول إيصال سداد الرسوم لشهر ${payment.forMonth}.`,
      reasonLabel: 'سبب الرفض:',
      instruction: 'يرجى التأكد من تفاصيل المعاملة وإعادة رفع الإيصال الصحيح عبر بوابة الطالب.',
      closing: 'تواصل مع الإدارة في حال وجود أي استفسار.'
    }
  };

  const t = translations[lang] || translations.ur;

  const html = `
    <!DOCTYPE html>
    <html lang="${lang}" dir="${dir}">
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: sans-serif; background-color: #030712; color: #f3f4f6; margin: 0; padding: 24px; }
        .container { max-width: 520px; margin: 0 auto; background-color: #111827; border: 1px solid #1f2937; border-radius: 12px; padding: 32px; direction: ${dir}; text-align: ${textAlign}; }
        .header { font-size: 20px; font-weight: 700; color: #10b981; margin-bottom: 20px; }
        .badge { display: inline-block; background-color: rgba(239, 68, 68, 0.15); color: #ef4444; padding: 6px 14px; border-radius: 9999px; font-size: 14px; font-weight: 600; margin-bottom: 16px; }
        .text { font-size: 14px; line-height: 1.6; color: #e5e7eb; margin-bottom: 16px; }
        .reason-box { background-color: #1f2937; border-left: 3px solid #ef4444; padding: 12px 16px; border-radius: 4px; margin: 16px 0; color: #fca5a5; font-size: 14px; }
        .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #1f2937; font-size: 12px; color: #6b7280; text-align: center; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">معهد اللغة العربية والشريعة الإسلامية</div>
        <div class="badge">Rejected / نامنظور</div>
        <div class="text">${t.greeting}</div>
        <div class="text">${t.body}</div>
        <div class="reason-box">
          <strong>${t.reasonLabel}</strong><br>
          ${reason}
        </div>
        <div class="text">${t.instruction}</div>
        <div class="text">${t.closing}</div>
        <div class="footer">Institute of Arabic Language & Islamic Sharia — Karachi</div>
      </div>
    </body>
    </html>
  `;

  return {
    subject: t.subject,
    html,
    text: `${t.greeting}\n\n${t.body}\n\n${t.reasonLabel} ${reason}\n\n${t.instruction}\n\n${t.closing}`
  };
}

module.exports = {
  getReceiptRejectedEmailContent
};
