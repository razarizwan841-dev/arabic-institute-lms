import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useAuth } from '../../hooks/useAuth';
import { useTranslate } from '../../hooks/useTranslate';
import {
  getFeeStatus,
  generateVoucher,
  submitReceipt,
  submitReview,
  listMyClasses,
  getStudentDashboard,
  getMyAttendance,
  listAssignments,
} from '../../services/studentService';
import { formatMoney } from '../../utils/formatMoney';
import { formatTime12 } from '../../utils/formatTime';
import { formatDate } from '../../utils/formatDate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './StudentDashboard.css';

const TODAY_DATE_STR = new Date().toISOString().split('T')[0];

const formatClassDate = (value, lang) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  try {
    return new Intl.DateTimeFormat(lang || 'en', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '-';
  }
};

const calendarDateInTz = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month') - 1, day: get('day') };
};

const utcDate = (year, month, day) => new Date(Date.UTC(year, month, day));

const buildWeekClassChips = (batches = [], lang = 'en') => {
  const list = Array.isArray(batches) ? batches : [];
  const tz = list.find((batch) => batch.schedule?.timezone)?.schedule?.timezone;
  const now = new Date();
  const { year, month, day } = calendarDateInTz(now, tz);
  const today = utcDate(year, month, day);
  const todayIdx = today.getUTCDay();
  const weekStart = utcDate(year, month, day - todayIdx);

  const cancelled = new Set();
  for (const batch of list) {
    for (const entry of batch.cancelledDates || []) {
      const value = typeof entry === 'string' ? entry : new Date(entry).toISOString();
      cancelled.add(value.slice(0, 10));
    }
  }

  const chips = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const date = new Date(weekStart.getTime() + offset * 86400000);
    const iso = date.toISOString().slice(0, 10);
    const weekday = new Intl.DateTimeFormat(lang || 'en', { weekday: 'short', timeZone: 'UTC' }).format(date);
    const monthShort = new Intl.DateTimeFormat(lang || 'en', { month: 'short', timeZone: 'UTC' }).format(date);
    const dayNum = new Intl.NumberFormat(lang || 'en', { useGrouping: false }).format(date.getUTCDate());
    const dayLabel = `${weekday} ${dayNum} ${monthShort}`;
    const isToday = offset === todayIdx;
    const isCancelled = cancelled.has(iso);
    const dayBatches = list.filter((batch) => (batch.schedule?.daysOfWeek || []).includes(offset));
    for (const batch of dayBatches) {
      const isOneToOne = batch.classMode === 'one_to_one';
      const batchName = isOneToOne ? (batch.studentName || batch.name) : batch.name;
      const time = batch.schedule
        ? `${formatTime12(batch.schedule.startTime, lang)} - ${formatTime12(batch.schedule.endTime, lang)}`
        : '-';
      chips.push({
        key: `${iso}-${batch._id || batch.id || batchName}`,
        dayLabel,
        batchName,
        time,
        isToday,
        isCancelled,
        isOneToOne,
      });
    }
  }
  return chips;
};

const getModeKey = (batches = []) => {
  const list = Array.isArray(batches) ? batches : [];
  const hasOne = list.some((b) => b.classMode === 'one_to_one');
  const hasGroup = list.some((b) => b.classMode !== 'one_to_one');
  if (hasOne && hasGroup) return 'student.dashboard.modeMixed';
  if (hasOne) return 'student.dashboard.modeOneToOne';
  if (hasGroup) return 'student.dashboard.modeGroup';
  return '';
};

const getFeePill = (feeStatus) => {
  if (!feeStatus) return { key: 'status.unknown', tone: 'muted' };
  if (feeStatus.isLocked) return { key: 'status.locked', tone: 'danger' };
  const latest = feeStatus.payments?.[0];
  if (latest?.status === 'pending') return { key: 'status.pending', tone: 'warn' };
  if (latest?.status === 'approved' || latest?.status === 'paid') return { key: 'status.paid', tone: 'ok' };
  return { key: 'status.due', tone: 'warn' };
};

const StudentDashboard = () => {
  const { user } = useAuth() || {};
  const t = useTranslate();
  const lang = t.lang;
  const [feeStatus, setFeeStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [reviewRating, setReviewRating] = useState('5');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const [myClasses, setMyClasses] = useState([]);
  const [nextClass, setNextClass] = useState(null);
  const [attendanceTotals, setAttendanceTotals] = useState(null);
  const [pendingAssignments, setPendingAssignments] = useState(null);
  const [statsError, setStatsError] = useState(false);

  const [activeSheet, setActiveSheet] = useState(null); // 'voucher' | 'receipt' | null

  const [voucherMonth, setVoucherMonth] = useState('');
  const [voucherLoading, setVoucherLoading] = useState(false);

  const [receiptAmount, setReceiptAmount] = useState('');
  const [receiptPaidAt, setReceiptPaidAt] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadFeeStatus = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const response = await getFeeStatus();
      setFeeStatus(response?.data || null);
    } catch (err) {
      setError(err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [feeResult, classesResult, dashboardResult, attendanceResult, assignmentsResult] = await Promise.allSettled([
          getFeeStatus(),
          listMyClasses(),
          getStudentDashboard(),
          getMyAttendance(),
          listAssignments('pending'),
        ]);
        if (cancelled) return;

        if (feeResult.status === 'fulfilled') setFeeStatus(feeResult.value?.data || null);
        else setError(feeResult.reason);

        if (classesResult.status === 'fulfilled') setMyClasses(classesResult.value?.data || []);
        else setError((prev) => prev || classesResult.reason);

        if (dashboardResult.status === 'fulfilled') setNextClass(dashboardResult.value?.data?.nextClass || null);
        else setError((prev) => prev || dashboardResult.reason);

        if (attendanceResult.status === 'fulfilled') {
          setAttendanceTotals(attendanceResult.value?.data?.totals || { present: 0, absent: 0, leave: 0 });
        } else {
          setAttendanceTotals(null);
          setStatsError(true);
        }

        if (assignmentsResult.status === 'fulfilled') {
          const items = assignmentsResult.value?.data || [];
          setPendingAssignments(Array.isArray(items) ? items.length : 0);
        } else {
          setPendingAssignments(null);
          setStatsError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleGenerateVoucher = async (event) => {
    event.preventDefault();
    setVoucherLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await generateVoucher({ forMonth: voucherMonth });
      setSuccess(t('student.dashboard.voucherGenerated'));
      setActiveSheet(null);
      await loadFeeStatus({ silent: true });
    } catch (err) {
      setError(err);
    } finally {
      setVoucherLoading(false);
    }
  };

  const handleReceiptSubmit = async (event) => {
    event.preventDefault();
    if (!receiptPaidAt) {
      setError({ message: t('student.dashboard.paymentDateRequired') });
      return;
    }
    const formData = new FormData();
    if (receiptAmount) formData.append('amount', receiptAmount);
    if (receiptPaidAt) {
      formData.append('forMonth', receiptPaidAt.slice(0, 7));
      formData.append('paidAt', new Date(receiptPaidAt).toISOString());
    }
    if (receiptFile) formData.append('file', receiptFile);

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await submitReceipt(formData);
      setReceiptPaidAt('');
      setReceiptAmount('');
      setReceiptFile(null);
      setSuccess(t('student.dashboard.receiptSubmitted'));
      setActiveSheet(null);
      await loadFeeStatus({ silent: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!reviewComment.trim()) {
      setError({ message: t('student.dashboard.commentRequired') });
      return;
    }
    setReviewSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await submitReview({ rating: Number(reviewRating), comment: reviewComment.trim() });
      setReviewComment('');
      setReviewRating('5');
      setSuccess(t('student.dashboard.feedbackSubmitted'));
      setFeedbackOpen(false);
    } catch (err) {
      setError(err);
    } finally {
      setReviewSubmitting(false);
    }
  };

  const feePill = getFeePill(feeStatus);
  const displayName = user?.name?.trim() || t('student.dashboard.fallbackName');
  const levelValue = user?.requestedLevel ? String(user.requestedLevel) : '-';
  const weekChips = buildWeekClassChips(myClasses, lang);
  const payments = feeStatus?.payments || [];
  const modeKey = getModeKey(myClasses);
  const formatCount = (value) => new Intl.NumberFormat(lang || 'en').format(Number(value || 0));

  return (
    <section className="student-dashboard">
      <div className="student-dashboard-container">
        <div className="student-dashboard-shell">
          <div className="student-dashboard-greeting">
            <h1 className="student-dashboard-title">{t('student.dashboard.greeting', { name: displayName })}</h1>
            {modeKey ? <span className="student-dashboard-mode-pill">{t(modeKey)}</span> : null}
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('student.dashboard.loadError')}</Banner>
          ) : null}

          {!loading && success ? <Banner type="success">{success}</Banner> : null}

          {user?.isLocked ? (
            <p className="student-dashboard-locked">{t('student.dashboard.lockedMessage')}</p>
          ) : null}

          <div className="student-dashboard-stats">
            <div className="student-dashboard-stat">
              <p className="student-dashboard-label">{t('student.dashboard.level')}</p>
              <p className="student-dashboard-stat-value">{levelValue}</p>
            </div>
            <div className="student-dashboard-stat">
              <p className="student-dashboard-label">{t('student.dashboard.nextClass')}</p>
              <p className="student-dashboard-stat-value student-dashboard-stat-value--small">
                {nextClass?.date ? formatClassDate(nextClass.date, lang) : '-'}
              </p>
            </div>
            <Link to="/student/attendance" className="student-dashboard-stat student-dashboard-stat--link" aria-label={t('student.dashboard.openAttendance')}>
              <p className="student-dashboard-label">{t('student.dashboard.attendance')}</p>
              <p className="student-dashboard-stat-value">
                {loading || statsError || !attendanceTotals ? '-' : formatCount(attendanceTotals.present ?? 0)}
              </p>
              <p className="student-dashboard-stat-hint">{t('student.dashboard.present')}</p>
            </Link>
            <Link to="/student/assignments" className="student-dashboard-stat student-dashboard-stat--link" aria-label={t('student.dashboard.openAssignments')}>
              <p className="student-dashboard-label">{t('student.dashboard.assignments')}</p>
              <p className="student-dashboard-stat-value">
                {loading || statsError || pendingAssignments === null ? '-' : formatCount(pendingAssignments)}
              </p>
              <p className="student-dashboard-stat-hint">{t('student.dashboard.pending')}</p>
            </Link>
          </div>

          <div className="student-dashboard-card">
            <div className="student-dashboard-card-head">
              <h2 className="student-dashboard-card-title">{t('student.dashboard.mySchedule')}</h2>
            </div>

            {weekChips.length === 0 ? (
              <p className="student-dashboard-empty">{t('student.dashboard.noClassesWeek')}</p>
            ) : (
              <div className="student-dashboard-class-chips" aria-label={t('student.dashboard.thisWeekClassDays')}>
                {weekChips.map((chip) => (
                  <div
                    key={chip.key}
                    className={`student-dashboard-class-chip ${chip.isOneToOne ? 'is-one' : 'is-group'}${chip.isToday ? ' is-today' : ''}${chip.isCancelled ? ' is-cancelled' : ''}`}
                  >
                    <div className="student-dashboard-class-chip-top">
                      <p className="student-dashboard-class-chip-day">{chip.dayLabel}</p>
                      <span className={`student-dashboard-pill ${chip.isOneToOne ? 'student-dashboard-pill--muted' : 'student-dashboard-pill--ok'}`}>
                        {chip.isOneToOne ? t('student.dashboard.modeOneToOne') : t('student.dashboard.modeGroup')}
                      </span>
                    </div>
                    <p className="student-dashboard-class-chip-name">{chip.batchName}</p>
                    <p className="student-dashboard-class-chip-time">{chip.time}</p>
                    {chip.isToday ? <span className="student-dashboard-class-chip-cancelled">{t('student.dashboard.today')}</span> : null}
                    {chip.isCancelled ? <span className="student-dashboard-class-chip-cancelled">{t('student.dashboard.cancelled')}</span> : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          {feeStatus ? (
            <div className="student-dashboard-card student-dashboard-fee-card">
              <div className="student-dashboard-card-head">
                <div>
                  <h2 className="student-dashboard-card-title">{t('student.dashboard.fee')}</h2>
                </div>
                <span className={`student-dashboard-pill student-dashboard-pill--${feePill.tone}`}>{t(feePill.key)}</span>
              </div>

              <div className="student-dashboard-fee-meta">
                <div className="student-dashboard-fee-meta-item">
                  <p className="student-dashboard-label">{t('student.dashboard.monthlyFee')}</p>
                  <p className="student-dashboard-body student-dashboard-body--amount">{formatMoney(feeStatus.monthlyFee, lang)}</p>
                </div>
                <div className="student-dashboard-fee-meta-item">
                  <p className="student-dashboard-label">{t('student.dashboard.dueDate')}</p>
                  <p className="student-dashboard-body">{formatDate(feeStatus.nextFeeDueDate, lang) || '-'}</p>
                </div>
              </div>

              <div className="student-dashboard-actions">
                <button type="button" className="student-dashboard-btn student-dashboard-btn--primary" onClick={() => { setError(null); setSuccess(null); setActiveSheet('voucher'); }}>
                  {t('student.dashboard.generateVoucher')}
                </button>
                <button type="button" className="student-dashboard-btn student-dashboard-btn--ghost" onClick={() => { setError(null); setSuccess(null); setActiveSheet('receipt'); }}>
                  {t('student.dashboard.uploadReceipt')}
                </button>
                <Link to="/student/fees#history" className="student-dashboard-history-chip" aria-label={t('student.dashboard.viewPaymentHistory', { count: formatCount(payments.length) })}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="student-dashboard-history-chip-icon">
                    <circle cx="12" cy="12" r="8" />
                    <path d="M12 8v5l3 2" />
                  </svg>
                  <span>{t('student.dashboard.historyCount', { count: formatCount(payments.length) })}</span>
                </Link>
              </div>
            </div>
          ) : null}

          <div className="student-dashboard-card student-dashboard-feedback-card">
            <button
              type="button"
              className="student-dashboard-collapsible-toggle student-dashboard-collapsible-toggle--card"
              onClick={() => setFeedbackOpen((v) => !v)}
              aria-expanded={feedbackOpen}
            >
              <span className="student-dashboard-card-title">{t('student.dashboard.giveFeedback')}</span>
              <span className="student-dashboard-collapsible-chevron" aria-hidden="true">{feedbackOpen ? '-' : '+'}</span>
            </button>
            {feedbackOpen ? (
              <form className="student-dashboard-feedback-form" onSubmit={handleReviewSubmit}>
                <div className="student-dashboard-field">
                  <label className="student-dashboard-label" htmlFor="student-review-rating">{t('student.dashboard.rating')}</label>
                  <select
                    id="student-review-rating"
                    className="student-dashboard-input"
                    value={reviewRating}
                    onChange={(event) => setReviewRating(event.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <option key={value} value={value}>{formatCount(value)}</option>
                    ))}
                  </select>
                </div>
                <div className="student-dashboard-field">
                  <label className="student-dashboard-label" htmlFor="student-review-comment">{t('student.dashboard.comment')}</label>
                  <textarea
                    id="student-review-comment"
                    className="student-dashboard-input student-dashboard-input--textarea"
                    rows={3}
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="student-dashboard-btn student-dashboard-btn--primary" disabled={reviewSubmitting}>
                  {reviewSubmitting ? t('common.submitting') : t('common.submit')}
                </button>
              </form>
            ) : null}
            <p className="student-dashboard-feedback-video-hint">
              {t('student.dashboard.videoTestimonialHint')}{' '}
              <a className="student-dashboard-link" href="https://wa.me/923702062229" target="_blank" rel="noopener noreferrer">
                {t('student.dashboard.videoTestimonialWhatsapp')}
              </a>
            </p>
          </div>
        </div>

        {activeSheet ? (
          <div className="student-dashboard-sheet-overlay" role="dialog" aria-modal="true" aria-label={activeSheet === 'voucher' ? t('student.dashboard.generateVoucher') : t('student.dashboard.uploadReceipt')}>
            <button type="button" className="student-dashboard-sheet-backdrop" aria-label={t('common.close')} onClick={() => setActiveSheet(null)} />
            <div className="student-dashboard-sheet">
              <div className="student-dashboard-sheet-handle" aria-hidden="true" />
              <div className="student-dashboard-sheet-head">
                <div>
                  <p className="student-dashboard-sheet-title">{activeSheet === 'voucher' ? t('student.dashboard.generateVoucher') : t('student.dashboard.uploadReceipt')}</p>
                  <p className="student-dashboard-sheet-sub">{activeSheet === 'voucher' ? t('student.dashboard.selectMonthVoucher') : t('student.dashboard.attachReceiptDetails')}</p>
                </div>
                <button type="button" className="student-dashboard-sheet-close" onClick={() => setActiveSheet(null)} aria-label={t('common.close')}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {activeSheet === 'voucher' ? (
                <form className="student-dashboard-sheet-form" onSubmit={handleGenerateVoucher}>
                  <div className="student-dashboard-field">
                    <label className="student-dashboard-label" htmlFor="student-dashboard-voucher-month">{t('student.dashboard.monthPlaceholder')}</label>
                    <input
                      id="student-dashboard-voucher-month"
                      className="student-dashboard-input"
                      type="month"
                      value={voucherMonth}
                      onChange={(event) => setVoucherMonth(event.target.value)}
                    />
                  </div>
                  <button type="submit" className="student-dashboard-btn student-dashboard-btn--primary student-dashboard-btn--full" disabled={voucherLoading}>
                    {voucherLoading ? t('common.generating') : t('student.dashboard.generateVoucher')}
                  </button>
                </form>
              ) : (
                <form className="student-dashboard-sheet-form" onSubmit={handleReceiptSubmit}>
                  <div className="student-dashboard-field">
                    <label className="student-dashboard-label" htmlFor="student-dashboard-receipt-file">{t('common.receiptFile')}</label>
                    <input
                      id="student-dashboard-receipt-file"
                      className="student-dashboard-input"
                      type="file"
                      accept="image/jpeg,image/png,application/pdf"
                      onChange={(event) => setReceiptFile(event.target.files?.[0] || null)}
                    />
                  </div>
                  <div className="student-dashboard-field">
                    <label className="student-dashboard-label" htmlFor="student-dashboard-amount">{t('student.dashboard.amountOptional')}</label>
                    <input
                      id="student-dashboard-amount"
                      className="student-dashboard-input"
                      type="number"
                      min="0"
                      value={receiptAmount}
                      onChange={(event) => setReceiptAmount(event.target.value)}
                      placeholder={t('student.dashboard.monthlySalaryPlaceholder')}
                    />
                  </div>
                  <div className="student-dashboard-field">
                    <label className="student-dashboard-label" htmlFor="student-dashboard-paid-at">{t('common.paymentDate')}</label>
                    <input
                      id="student-dashboard-paid-at"
                      className="student-dashboard-input"
                      type="date"
                      max={TODAY_DATE_STR}
                      value={receiptPaidAt}
                      onChange={(event) => setReceiptPaidAt(event.target.value)}
                    />
                  </div>
                  <button type="submit" className="student-dashboard-btn student-dashboard-btn--primary student-dashboard-btn--full" disabled={submitting || !receiptFile}>
                    {submitting ? t('common.submitting') : t('student.dashboard.submitPayment')}
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { StudentDashboard };
