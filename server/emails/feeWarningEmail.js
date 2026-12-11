// Fee Warning Email Template (TECHNICAL_STANDARDS.md section 2)

function getFeeWarningEmailContent({ student, dueDate, isLocked = false, lang = 'ur' }) {
  const isRtl = lang === 'ur' || lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const textAlign = isRtl ? 'right' : 'left';

  const formattedDate = dueDate ? new Date(dueDate).toLocaleDateString('en-GB') : '';

  const translations = {
    en: {
      subject: isLocked ? 'Account Restricted — Fee Overdue' : 'Fee Payment Reminder — Institute of Arabic',
      greeting: `Peace be upon you, ${student.name}`,
      body: isLocked
        ? `Your institute account has been restricted because your monthly fee is overdue (Due Date: ${formattedDate}).`
        : `This is a friendly reminder that your monthly fee is due on ${formattedDate}. Please upload your payment receipt within the grace period to avoid class interruptions.`,
      instruction: 'Log in to your student portal, generate a fee voucher, and submit your receipt.',
      closing: 'Thank you for your cooperation.'
    },
    ur: {
      subject: isLocked ? 'اکاؤنٹ عارضی طور پر مقفل - فیس واجب الادا' : 'فیس ادائیگی کی یاد دہانی - معہد',
      greeting: `السلام علیکم ورحمۃ اللہ، ${student.name}`,
      body: isLocked
        ? `فیس کی مقررہ تاریخ (${formattedDate}) گزر جانے کی وجہ سے آپ کا اکاؤنٹ مقفل کر دیا گیا ہے۔`
        : `یاد دہانی: آپ کی ماہانہ فیس کی آخری تاریخ (${formattedDate}) ہے۔ کلاسز بلا تعطل جاری رکھنے کے لیے مہلت کے دوران فیس جمع کروا کر رسید اپلوڈ کریں۔`,
      instruction: 'اپنے پورٹل میں لاگ ان کریں، فیس چالان حاصل کریں اور رسید اپلوڈ کریں۔',
      closing: 'تعاون کا شکریہ۔'
    },
    ar: {
      subject: isLocked ? 'الحساب مقيّد بسبب تأخر الرسوم' : 'تذكير بسداد الرسوم الشهرية - المعهد',
      greeting: `السلام عليكم ورحمة الله، ${student.name}`,
      body: isLocked
        ? `تم تقييد حسابكم مؤقتاً بسبب تأخر سداد الرسوم المستحقة (تاريخ الاستحقاق: ${formattedDate}).`
        : `تذكير بموعد استحقاق الرسوم الشهرية في (${formattedDate}). يرجى رفع إيصال السداد خلال فترة السماح لضمان استمرار الحصص.`,
      instruction: 'سجّل الدخول إلى بوابة الطالب، واستخرج قسيمة الرسوم ثم ارفع الإيصال.',
      closing: 'شكراً لحسن تعاونكم.'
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
        .badge { display: inline-block; background-color: ${isLocked ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)'}; color: ${isLocked ? '#ef4444' : '#f59e0b'}; padding: 6px 14px; border-radius: 9999px; font-size: 14px; font-weight: 600; margin-bottom: 16px; }
        .text { font-size: 14px; line-height: 1.6; color: #e5e7eb; margin-bottom: 16px; }
        .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #1f2937; font-size: 12px; color: #6b7280; text-align: center; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">معهد اللغة العربية والشريعة الإسلامية</div>
        <div class="badge">${isLocked ? 'Account Restricted / مقفل' : 'Fee Reminder / یاد دہانی'}</div>
        <div class="text">${t.greeting}</div>
        <div class="text">${t.body}</div>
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
    text: `${t.greeting}\n\n${t.body}\n\n${t.instruction}\n\n${t.closing}`
  };
}

module.exports = {
  getFeeWarningEmailContent
};
