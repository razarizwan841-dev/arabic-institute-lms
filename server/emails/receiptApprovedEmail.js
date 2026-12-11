// Receipt Approved Email Template (TECHNICAL_STANDARDS.md section 2)

function getReceiptApprovedEmailContent({ student, payment, lang = 'ur' }) {
  const isRtl = lang === 'ur' || lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const textAlign = isRtl ? 'right' : 'left';

  const translations = {
    en: {
      subject: 'Fee Receipt Approved — Institute of Arabic',
      greeting: `Peace be upon you, ${student.name}`,
      body: `Your payment receipt for month ${payment.forMonth} (Amount: Rs ${payment.amount.toLocaleString()}) has been approved.`,
      nextDueDateText: student.nextFeeDueDate
        ? `Your next fee due date has been updated to: ${new Date(student.nextFeeDueDate).toLocaleDateString('en-GB')}.`
        : '',
      closing: 'Thank you for your prompt payment.'
    },
    ur: {
      subject: 'فیس رسید کی منظوری - معہد',
      greeting: `السلام علیکم ورحمۃ اللہ، ${student.name}`,
      body: `ماہ ${payment.forMonth} کے لیے آپ کی فیس کی رسید (${payment.amount.toLocaleString()} روپے) منظور کر لی گئی ہے۔`,
      nextDueDateText: student.nextFeeDueDate
        ? `آپ کی اگلی فیس کی آخری تاریخ: ${new Date(student.nextFeeDueDate).toLocaleDateString('en-GB')} ہے۔`
        : '',
      closing: 'بروقت ادائیگی کا شکریہ۔'
    },
    ar: {
      subject: 'تم قبول إيصال الرسوم - المعهد',
      greeting: `السلام عليكم ورحمة الله، ${student.name}`,
      body: `تمت الموافقة على إيصال الرسوم لشهر ${payment.forMonth} (المبلغ: ${payment.amount.toLocaleString()} روبية باكستانية).`,
      nextDueDateText: student.nextFeeDueDate
        ? `تاريخ استحقاق الرسوم القادمة: ${new Date(student.nextFeeDueDate).toLocaleDateString('en-GB')}.`
        : '',
      closing: 'شكراً لالتزامكم بالسداد في الموعد.'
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
        .badge { display: inline-block; background-color: rgba(16, 185, 129, 0.15); color: #10b981; padding: 6px 14px; border-radius: 9999px; font-size: 14px; font-weight: 600; margin-bottom: 16px; }
        .text { font-size: 14px; line-height: 1.6; color: #e5e7eb; margin-bottom: 16px; }
        .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #1f2937; font-size: 12px; color: #6b7280; text-align: center; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">معهد اللغة العربية والشريعة الإسلامية</div>
        <div class="badge">Approved / منظور</div>
        <div class="text">${t.greeting}</div>
        <div class="text">${t.body}</div>
        ${t.nextDueDateText ? `<div class="text" style="color: #10b981;">${t.nextDueDateText}</div>` : ''}
        <div class="text">${t.closing}</div>
        <div class="footer">Institute of Arabic Language & Islamic Sharia — Karachi</div>
      </div>
    </body>
    </html>
  `;

  return {
    subject: t.subject,
    html,
    text: `${t.greeting}\n\n${t.body}\n${t.nextDueDateText}\n\n${t.closing}`
  };
}

module.exports = {
  getReceiptApprovedEmailContent
};
