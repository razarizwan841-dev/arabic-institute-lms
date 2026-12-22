import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useAuth } from '../../hooks/useAuth';
import {
  getFeeStatus,
  submitReview,
  listMyClasses,
  getStudentDashboard,
  getMyAttendance,
  listAssignments,
} from '../../services/studentService';
import { formatMoney } from '../../utils/formatMoney';
import { formatTime12 } from '../../utils/formatTime';
import { WeekStrip } from '../../components/schedule/WeekStrip';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './StudentDashboard.css';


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

const buildWeekRows = (batches = []) => {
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

  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(weekStart.getTime() + offset * 86400000);
    const iso = date.toISOString().slice(0, 10);
    const dayBatches = list.filter((batch) => (batch.schedule?.daysOfWeek || []).includes(offset));
    const times = [...new Set(dayBatches
      .map((batch) => batch.schedule)
      .filter(Boolean)
      .map((schedule) => `${formatTime12(schedule.startTime)} - ${formatTime12(schedule.endTime)}`))];
    const label = date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    return {
      key: iso,
      label,
      isToday: offset === todayIdx,
      isCancelled: cancelled.has(iso),
      times,
    };
  });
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
  const [reviewRating, setReviewRating] = useState('5');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(null);
  const [myClasses, setMyClasses] = useState([]);
  const [nextClass, setNextClass] = useState(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [attendanceTotals, setAttendanceTotals] = useState(null);
  const [pendingAssignments, setPendingAssignments] = useState(null);
  const [statsError, setStatsError] = useState(false);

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

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!reviewComment.trim()) {
      setError({ message: 'Comment is required' });
      return;
    }
    setReviewSubmitting(true);
    setError(null);
    setReviewSuccess(null);
    try {
      await submitReview({ rating: Number(reviewRating), comment: reviewComment.trim() });
      setReviewComment('');
      setReviewRating('5');
      setReviewSuccess('Feedback submitted');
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
  const weekRows = buildWeekRows(myClasses);

  return (
    <section className="student-dashboard">
      <div className="student-dashboard-container">
        <div className="student-dashboard-shell">
          <h1 className="student-dashboard-title">Assalam o alaikum, {displayName}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your fee information. Please try again.'}</Banner>
          ) : null}

          {!loading && reviewSuccess ? <Banner type="success">{reviewSuccess}</Banner> : null}

          {user?.isLocked ? (
            <p className="student-dashboard-locked">Your account is locked until your level is confirmed and fee is paid.</p>
          ) : null}

          <div className="student-dashboard-stats">
            <div className="student-dashboard-stat">
              <p className="student-dashboard-label">Level</p>
              <p className="student-dashboard-stat-value">{levelValue}</p>
            </div>
            {nextClass?.date ? (
              <div className="student-dashboard-stat">
                <p className="student-dashboard-label">Next class</p>
                <p className="student-dashboard-stat-value student-dashboard-stat-value--small">
                  {formatClassDate(nextClass.date)}
                </p>
              </div>
            ) : null}
          </div>

          <div className="student-dashboard-stats">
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

          {feeStatus ? (
            <Link to="/student/fees" className="student-dashboard-card student-dashboard-card--link" aria-label="Open fees details">
              <div className="student-dashboard-card-head">
                <div>
                  <h2 className="student-dashboard-card-title">Fee</h2>
                  <p className="student-dashboard-link-hint">View details</p>
                </div>
                <span className={`student-dashboard-pill student-dashboard-pill--${feePill.tone}`}>{feePill.label}</span>
              </div>

              <div className="student-dashboard-fee-meta">
                <div className="student-dashboard-fee-meta-item">
                  <p className="student-dashboard-label">Monthly fee</p>
                  <p className="student-dashboard-body">{formatMoney(feeStatus.monthlyFee)}</p>
                </div>
                <div className="student-dashboard-fee-meta-item">
                  <p className="student-dashboard-label">Due date</p>
                  <p className="student-dashboard-body">{feeStatus.nextFeeDueDate || '-'}</p>
                </div>
              </div>
            </Link>
          ) : null}

          <div className="student-dashboard-card">
            <div className="student-dashboard-card-head">
              <h2 className="student-dashboard-card-title">My Schedule</h2>
            </div>

            <WeekStrip batches={myClasses} />

            <div className="student-dashboard-week-list" aria-label="This week schedule">
              {weekRows.map((row) => (
                <div
                  key={row.key}
                  className={`student-dashboard-week-row${row.isToday ? ' is-today' : ''}`}
                >
                  <p className="student-dashboard-week-day">{row.label}</p>
                  <div className="student-dashboard-week-status">
                    {row.isCancelled ? <span className="student-dashboard-week-cancelled">Cancelled</span> : null}
                    <p className="student-dashboard-week-time">
                      {row.times.length > 0 ? row.times.join(', ') : 'No class'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="student-dashboard-card">
            <button
              type="button"
              className="student-dashboard-collapsible-toggle student-dashboard-collapsible-toggle--card"
              onClick={() => setFeedbackOpen((v) => !v)}
              aria-expanded={feedbackOpen}
            >
              <span className="student-dashboard-card-title">Give feedback</span>
              <span className="student-dashboard-collapsible-chevron" aria-hidden="true">{feedbackOpen ? '−' : '+'}</span>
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
      </div>
    </section>
  );
};

export { StudentDashboard };
