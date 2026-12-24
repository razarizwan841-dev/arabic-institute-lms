import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useAuth } from '../../hooks/useAuth';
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
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './StudentDashboard.css';

const TODAY_DATE_STR = new Date().toISOString().split('T')[0];

const formatClassDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDueDate = (value) => {
  if (!value) return '-';
  const raw = String(value).trim();
  // handle YYYY-MM-DD or ISO
  const date = new Date(raw.length === 10 ? `${raw}T00:00:00Z` : raw);
  if (Number.isNaN(date.getTime())) return raw;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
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

const buildWeekClassChips = (batches = []) => {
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
    const weekday = date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    const monthShort = date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const dayLabel = `${weekday} ${date.getUTCDate()} ${monthShort}`;
    const isToday = offset === todayIdx;
    const isCancelled = cancelled.has(iso);
    const dayBatches = list.filter((batch) => (batch.schedule?.daysOfWeek || []).includes(offset));
    for (const batch of dayBatches) {
      const isOneToOne = batch.classMode === 'one_to_one';
      const batchName = isOneToOne ? (batch.studentName || batch.name) : batch.name;
      const time = batch.schedule
        ? `${formatTime12(batch.schedule.startTime)} - ${formatTime12(batch.schedule.endTime)}`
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

const getModeLabel = (batches = []) => {
  const list = Array.isArray(batches) ? batches : [];
  const hasOne = list.some((b) => b.classMode === 'one_to_one');
  const hasGroup = list.some((b) => b.classMode !== 'one_to_one');
  if (hasOne && hasGroup) return '1-to-1 + Group';
  if (hasOne) return '1-to-1';
  if (hasGroup) return 'Group';
  return '';
};

const getFeePill = (feeStatus) => {
  if (!feeStatus) return { label: 'Unknown', tone: 'muted' };
  if (feeStatus.isLocked) return { label: 'Locked', tone: 'danger' };
  const latest = feeStatus.payments?.[0];
  if (latest?.status === 'pending') return { label: 'Pending', tone: 'warn' };
  if (latest?.status === 'approved' || latest?.status === 'paid') return { label: 'Paid', tone: 'ok' };
  return { label: 'Due', tone: 'warn' };
};

const StudentDashboard = () => {
  const { user } = useAuth() || {};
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
      setSuccess('Voucher generated.');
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
      setError({ message: 'Payment date zaroori hai' });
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
      setSuccess('Receipt submitted.');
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
      setError({ message: 'Comment is required' });
      return;
    }
    setReviewSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await submitReview({ rating: Number(reviewRating), comment: reviewComment.trim() });
      setReviewComment('');
      setReviewRating('5');
      setSuccess('Feedback submitted');
      setFeedbackOpen(false);
    } catch (err) {
      setError(err);
    } finally {
      setReviewSubmitting(false);
    }
  };

  const feePill = getFeePill(feeStatus);
  const displayName = user?.name?.trim() || 'Student';
  const levelValue = user?.requestedLevel ? String(user.requestedLevel) : '-';
  const weekChips = buildWeekClassChips(myClasses);
  const payments = feeStatus?.payments || [];
  const modeLabel = getModeLabel(myClasses);

  return (
    <section className="student-dashboard">
      <div className="student-dashboard-container">
        <div className="student-dashboard-shell">
          <div className="student-dashboard-greeting">
            <h1 className="student-dashboard-title">Assalam o alaikum, {displayName}</h1>
            {modeLabel ? <span className="student-dashboard-mode-pill">{modeLabel}</span> : null}
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your information. Please try again.'}</Banner>
          ) : null}

          {!loading && success ? <Banner type="success">{success}</Banner> : null}

          {user?.isLocked ? (
            <p className="student-dashboard-locked">Your account is locked until your level is confirmed and fee is paid.</p>
          ) : null}

          <div className="student-dashboard-stats">
            <div className="student-dashboard-stat">
              <p className="student-dashboard-label">Level</p>
              <p className="student-dashboard-stat-value">{levelValue}</p>
            </div>
            <div className="student-dashboard-stat">
              <p className="student-dashboard-label">Next class</p>
              <p className="student-dashboard-stat-value student-dashboard-stat-value--small">
                {nextClass?.date ? formatClassDate(nextClass.date) : '-'}
              </p>
            </div>
            <Link to="/student/attendance" className="student-dashboard-stat student-dashboard-stat--link" aria-label="Open attendance">
              <p className="student-dashboard-label">Attendance</p>
              <p className="student-dashboard-stat-value">
                {loading || statsError || !attendanceTotals ? '-' : String(attendanceTotals.present ?? 0)}
              </p>
              <p className="student-dashboard-stat-hint">Present</p>
            </Link>
            <Link to="/student/assignments" className="student-dashboard-stat student-dashboard-stat--link" aria-label="Open assignments">
              <p className="student-dashboard-label">Assignments</p>
              <p className="student-dashboard-stat-value">
                {loading || statsError || pendingAssignments === null ? '-' : String(pendingAssignments)}
              </p>
              <p className="student-dashboard-stat-hint">Pending</p>
            </Link>
          </div>

          <div className="student-dashboard-card">
            <div className="student-dashboard-card-head">
              <h2 className="student-dashboard-card-title">My Schedule</h2>
            </div>

            {weekChips.length === 0 ? (
              <p className="student-dashboard-empty">Is hafte koi class nahi</p>
            ) : (
              <div className="student-dashboard-class-chips" aria-label="This week class days">
                {weekChips.map((chip) => (
                  <div
                    key={chip.key}
                    className={`student-dashboard-class-chip ${chip.isOneToOne ? 'is-one' : 'is-group'}${chip.isToday ? ' is-today' : ''}${chip.isCancelled ? ' is-cancelled' : ''}`}
                  >
                    <div className="student-dashboard-class-chip-top">
                      <p className="student-dashboard-class-chip-day">{chip.dayLabel}</p>
                      <span className={`student-dashboard-pill ${chip.isOneToOne ? 'student-dashboard-pill--muted' : 'student-dashboard-pill--ok'}`}>
                        {chip.isOneToOne ? '1-to-1' : 'Group'}
                      </span>
                    </div>
                    <p className="student-dashboard-class-chip-name">{chip.batchName}</p>
                    <p className="student-dashboard-class-chip-time">{chip.time}</p>
                    {chip.isCancelled ? <span className="student-dashboard-class-chip-cancelled">Cancelled</span> : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          {feeStatus ? (
            <div className="student-dashboard-card student-dashboard-fee-card">
              <div className="student-dashboard-card-head">
                <div>
                  <h2 className="student-dashboard-card-title">Fee</h2>
                </div>
                <span className={`student-dashboard-pill student-dashboard-pill--${feePill.tone}`}>{feePill.label}</span>
              </div>

              <div className="student-dashboard-fee-meta">
                <div className="student-dashboard-fee-meta-item">
                  <p className="student-dashboard-label">Monthly fee</p>
                  <p className="student-dashboard-body student-dashboard-body--amount">{formatMoney(feeStatus.monthlyFee)}</p>
                </div>
                <div className="student-dashboard-fee-meta-item">
                  <p className="student-dashboard-label">Due date</p>
                  <p className="student-dashboard-body">{formatDueDate(feeStatus.nextFeeDueDate)}</p>
                </div>
              </div>

              <div className="student-dashboard-actions">
                <button type="button" className="student-dashboard-btn student-dashboard-btn--primary" onClick={() => { setError(null); setSuccess(null); setActiveSheet('voucher'); }}>
                  Generate Voucher
                </button>
                <button type="button" className="student-dashboard-btn student-dashboard-btn--ghost" onClick={() => { setError(null); setSuccess(null); setActiveSheet('receipt'); }}>
                  Upload Receipt
                </button>
                <Link to="/student/fees#history" className="student-dashboard-history-chip" aria-label={`View payment history (${payments.length})`}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="student-dashboard-history-chip-icon">
                    <circle cx="12" cy="12" r="8" />
                    <path d="M12 8v5l3 2" />
                  </svg>
                  <span>History ({payments.length})</span>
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
              <span className="student-dashboard-card-title">Give feedback</span>
              <span className="student-dashboard-collapsible-chevron" aria-hidden="true">{feedbackOpen ? '-' : '+'}</span>
            </button>
            {feedbackOpen ? (
              <form className="student-dashboard-feedback-form" onSubmit={handleReviewSubmit}>
                <div className="student-dashboard-field">
                  <label className="student-dashboard-label" htmlFor="student-review-rating">Rating</label>
                  <select
                    id="student-review-rating"
                    className="student-dashboard-input"
                    value={reviewRating}
                    onChange={(event) => setReviewRating(event.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </select>
                </div>
                <div className="student-dashboard-field">
                  <label className="student-dashboard-label" htmlFor="student-review-comment">Comment</label>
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
                  {reviewSubmitting ? 'Submitting...' : 'Submit'}
                </button>
              </form>
            ) : null}
          </div>
        </div>

        {activeSheet ? (
          <div className="student-dashboard-sheet-overlay" role="dialog" aria-modal="true" aria-label={activeSheet === 'voucher' ? 'Generate voucher' : 'Upload receipt'}>
            <button type="button" className="student-dashboard-sheet-backdrop" aria-label="Close" onClick={() => setActiveSheet(null)} />
            <div className="student-dashboard-sheet">
              <div className="student-dashboard-sheet-handle" aria-hidden="true" />
              <div className="student-dashboard-sheet-head">
                <div>
                  <p className="student-dashboard-sheet-title">{activeSheet === 'voucher' ? 'Generate voucher' : 'Upload receipt'}</p>
                  <p className="student-dashboard-sheet-sub">{activeSheet === 'voucher' ? 'Select month for the voucher.' : 'Attach receipt and payment details.'}</p>
                </div>
                <button type="button" className="student-dashboard-sheet-close" onClick={() => setActiveSheet(null)} aria-label="Close">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {activeSheet === 'voucher' ? (
                <form className="student-dashboard-sheet-form" onSubmit={handleGenerateVoucher}>
                  <div className="student-dashboard-field">
                    <label className="student-dashboard-label" htmlFor="student-dashboard-voucher-month">Month (YYYY-MM)</label>
                    <input
                      id="student-dashboard-voucher-month"
                      className="student-dashboard-input"
                      type="month"
                      value={voucherMonth}
                      onChange={(event) => setVoucherMonth(event.target.value)}
                    />
                  </div>
                  <button type="submit" className="student-dashboard-btn student-dashboard-btn--primary student-dashboard-btn--full" disabled={voucherLoading}>
                    {voucherLoading ? 'Generating...' : 'Generate Voucher'}
                  </button>
                </form>
              ) : (
                <form className="student-dashboard-sheet-form" onSubmit={handleReceiptSubmit}>
                  <div className="student-dashboard-field">
                    <label className="student-dashboard-label" htmlFor="student-dashboard-receipt-file">Receipt (JPG/PNG/PDF)</label>
                    <input
                      id="student-dashboard-receipt-file"
                      className="student-dashboard-input"
                      type="file"
                      accept="image/jpeg,image/png,application/pdf"
                      onChange={(event) => setReceiptFile(event.target.files?.[0] || null)}
                    />
                  </div>
                  <div className="student-dashboard-field">
                    <label className="student-dashboard-label" htmlFor="student-dashboard-amount">Amount (optional)</label>
                    <input
                      id="student-dashboard-amount"
                      className="student-dashboard-input"
                      type="number"
                      min="0"
                      value={receiptAmount}
                      onChange={(event) => setReceiptAmount(event.target.value)}
                      placeholder="Monthly salary"
                    />
                  </div>
                  <div className="student-dashboard-field">
                    <label className="student-dashboard-label" htmlFor="student-dashboard-paid-at">Payment Date</label>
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
                    {submitting ? 'Submitting...' : 'Submit Payment'}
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
