import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { useTranslate } from '../../hooks/useTranslate';
import { getFeeStatus, generateVoucher, submitReceipt, getReceiptDownloadUrl, submitReview, listMyClasses, getStudentDashboard } from '../../services/studentService';
import { formatMoney } from '../../utils/formatMoney';
import { formatDate } from '../../utils/formatDate';
import { formatTime12 } from '../../utils/formatTime';
import { useLanguageContext } from '../../context/LanguageContext';
import { WeekStrip } from '../../components/schedule/WeekStrip';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentDashboard.css';

const TODAY_DATE_STR = new Date().toISOString().split('T')[0];

// SCH3 – day labels for schedule display (0 = Sunday ... 6 = Saturday)
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const formatDays = (daysOfWeek = []) => {
  if (daysOfWeek.length === 0) return '—';
  return [...daysOfWeek].sort((a, b) => a - b).map((day) => DAY_LABELS[day] || '?').join(', ');
};

const formatClassDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const StudentDashboard = () => {
  const navigate = useNavigate();
  const translate = useTranslate();
  const { user, logout: logoutUser } = useAuth() || {};
  const { lang } = useLanguageContext() || {};
  const [feeStatus, setFeeStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [voucherMonth, setVoucherMonth] = useState('');
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [receiptAmount, setReceiptAmount] = useState('');
  const [receiptPaidAt, setReceiptPaidAt] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receiptLoadingId, setReceiptLoadingId] = useState(null);
  const [reviewRating, setReviewRating] = useState('5');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(null);

  // SCH3 – Class schedule section
  const [myClasses, setMyClasses] = useState([]);
  const [nextClass, setNextClass] = useState(null);

  const loadFeeStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getFeeStatus();
      setFeeStatus(response?.data || null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [feeResponse, classesResponse, dashboardResponse] = await Promise.all([
          getFeeStatus(),
          listMyClasses(),
          getStudentDashboard(),
        ]);
        if (!cancelled) {
          setFeeStatus(feeResponse?.data || null);
          setMyClasses(classesResponse?.data || []);
          setNextClass(dashboardResponse?.data?.nextClass || null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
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
    try {
      await generateVoucher({ forMonth: voucherMonth });
      await loadFeeStatus();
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
    if (receiptAmount) {
      formData.append('amount', receiptAmount);
    }
    if (receiptPaidAt) {
      formData.append('forMonth', receiptPaidAt.slice(0, 7));
      formData.append('paidAt', new Date(receiptPaidAt).toISOString());
    }
    if (receiptFile) {
      formData.append('file', receiptFile);
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitReceipt(formData);
      setReceiptPaidAt('');
      setReceiptAmount('');
      setReceiptFile(null);
      await loadFeeStatus();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewReceipt = async (paymentId) => {
    setReceiptLoadingId(paymentId);
    setError(null);
    try {
      const response = await getReceiptDownloadUrl(paymentId);
      const signedUrl = response?.data?.signedUrl;
      if (signedUrl) {
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(err);
    } finally {
      setReceiptLoadingId(null);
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
    setReviewSuccess(null);
    try {
      await submitReview({ rating: Number(reviewRating), comment: reviewComment.trim() });
      setReviewComment('');
      setReviewRating('5');
      setReviewSuccess('Feedback submitted');
    } catch (err) {
      setError(err);
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // local user state clear karna hi zaroori hai
    }
    navigate('/');
  };

  // O2O-2 – Class Schedule list split into 1-to-1 + group sub-sections
  const oneToOneClasses = myClasses.filter((batch) => batch.classMode === 'one_to_one');
  const groupClasses = myClasses.filter((batch) => batch.classMode !== 'one_to_one');
  const classSections = [
    { key: 'one-to-one', title: '1-to-1 Classes', items: oneToOneClasses },
    { key: 'group', title: 'Group Classes', items: groupClasses },
  ];

  return (
    <section className="student-dashboard">
      <div className="student-dashboard-container">
        <div className="glass-card student-dashboard-card">
          <h1 className="student-dashboard-title">{translate('term.dashboard')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your fee information. Please try again.'}</Banner>
          ) : null}

          {!loading && reviewSuccess ? (
            <Banner type="success">{reviewSuccess}</Banner>
          ) : null}

          {user?.isLocked ? <p className="student-dashboard-locked">Your account is locked until your level is confirmed and fee is paid.</p> : null}

          <div className="student-dashboard-info">
            <p className="student-dashboard-text">Name: {user?.name}</p>
            <p className="student-dashboard-text">Email: {user?.email}</p>
            <p className="student-dashboard-text">Level: {user?.requestedLevel}</p>
            <p className="student-dashboard-text">Class Mode: {user?.classMode}</p>
            <p className="student-dashboard-text">Language: {user?.preferredLanguage}</p>
          </div>

          {feeStatus ? (
            <div className="student-dashboard-fee">
              <h2 className="student-dashboard-fee-title">Fee Payment</h2>

              <div className="student-dashboard-fee-summary">
                <p className="student-dashboard-text">Monthly Fee: {formatMoney(feeStatus.monthlyFee)}</p>
                <p className="student-dashboard-text">Next Fee Due Date: {feeStatus.nextFeeDueDate || '—'}</p>
                {feeStatus.isLocked ? (
                  <p className="student-dashboard-fee-lock">Lock Reason: {feeStatus.lockReason || 'fee not paid'}</p>
                ) : null}
              </div>

              <div className="student-dashboard-fee-payments">
                <h3 className="student-dashboard-fee-subtitle">Payments</h3>
                {feeStatus.payments?.length ? (
                  <div className="student-dashboard-list">
                    {feeStatus.payments.map((payment) => (
                      <div key={payment._id} className="student-dashboard-fee-item">
                        <p className="student-dashboard-item-text">Month: {payment.forMonth}</p>
                        <p className="student-dashboard-item-text">Amount: {formatMoney(payment.amount)}</p>
                        <p className="student-dashboard-item-text">Status: {payment.status}</p>
                        <p className="student-dashboard-item-text">Paid on: {formatDate(payment.paidAt, lang) || '-'}</p>
                        <p className="student-dashboard-item-text">Submitted on: {formatDate(payment.createdAt, lang) || '-'}</p>
                        {payment.reviewedAt ? <p className="student-dashboard-item-text">Reviewed on: {formatDate(payment.reviewedAt, lang) || '-'}</p> : null}
                        {payment.receiptKey ? (
                          <Button
                            variant="primary"
                            className="student-dashboard-fee-voucher-btn"
                            disabled={receiptLoadingId === payment._id}
                            onClick={() => handleViewReceipt(payment._id)}
                          >
                            {receiptLoadingId === payment._id ? 'Opening...' : 'View receipt'}
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="student-dashboard-empty">No payment history yet</p>
                )}
              </div>

              <form className="student-dashboard-fee-voucher" onSubmit={handleGenerateVoucher}>
                <div className="student-dashboard-fee-voucher-field">
                  <label className="student-dashboard-fee-voucher-label" htmlFor="student-voucher-month">
                    Month (YYYY-MM)
                  </label>
                  <input
                    id="student-voucher-month"
                    className="student-dashboard-fee-voucher-input"
                    type="month"
                    value={voucherMonth}
                    onChange={(event) => setVoucherMonth(event.target.value)}
                  />
                </div>
                <Button type="submit" variant="primary" className="student-dashboard-fee-voucher-btn" disabled={voucherLoading}>
                  {voucherLoading ? 'Generating...' : 'Generate Voucher'}
                </Button>
              </form>

              <form className="student-dashboard-fee-receipt" onSubmit={handleReceiptSubmit}>
                <div className="student-dashboard-fee-receipt-field">
                  <label className="student-dashboard-fee-voucher-label" htmlFor="student-receipt-file">
                    Receipt (JPG/PNG/PDF)
                  </label>
                  <input
                    id="student-receipt-file"
                    className="student-dashboard-fee-receipt-input"
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                    onChange={(event) => setReceiptFile(event.target.files?.[0] || null)}
                  />
                </div>
                <div className="student-dashboard-fee-voucher-field">
                  <label className="student-dashboard-fee-voucher-label" htmlFor="student-receipt-amount">
                    Amount (optional)
                  </label>
                  <input
                    id="student-receipt-amount"
                    className="student-dashboard-fee-voucher-input"
                    type="number"
                    min="0"
                    value={receiptAmount}
                    onChange={(event) => setReceiptAmount(event.target.value)}
                    placeholder="Monthly salary"
                  />
                </div>
                <div className="student-dashboard-fee-voucher-field">
                  <label className="student-dashboard-fee-voucher-label" htmlFor="student-receipt-paid-at">
                    Payment Date
                  </label>
                  <input
                    id="student-receipt-paid-at"
                    className="student-dashboard-fee-voucher-input"
                    type="date"
                    max={TODAY_DATE_STR}
                    value={receiptPaidAt}
                    onChange={(event) => setReceiptPaidAt(event.target.value)}
                  />
                </div>
                <Button type="submit" variant="primary" className="student-dashboard-fee-receipt-btn" disabled={submitting || !receiptFile}>
                  {submitting ? 'Submitting...' : 'Submit Payment'}
                </Button>
              </form>
            </div>
          ) : null}

          <div className="student-dashboard-fee student-dashboard-schedule">
            <h2 className="student-dashboard-fee-title">{translate('term.classSchedule')}</h2>

            {nextClass?.date ? (
              <div className="student-dashboard-next-class">
                <p className="student-dashboard-next-class-label">Next Class</p>
                <p className="student-dashboard-next-class-time">{formatClassDate(nextClass.date)}</p>
              </div>
            ) : null}

            <WeekStrip batches={myClasses} />

            {myClasses.length === 0 ? (
              <div className="student-dashboard-item">
                <p className="student-dashboard-empty">No classes scheduled yet</p>
              </div>
            ) : (
              <div className="student-dashboard-class-groups">
                {classSections
                  .filter((section) => section.items.length > 0)
                  .map((section) => (
                    <div key={section.key} className="student-dashboard-class-group">
                      <h3 className="student-dashboard-class-group-title">{section.title}</h3>
                      <div className="student-dashboard-list">
                        {section.items.map((batch) => {
                          const isOneToOne = batch.classMode === 'one_to_one';
                          const label = isOneToOne ? batch.studentName || batch.name : batch.name;
                          return (
                            <div key={batch._id} className="student-dashboard-item">
                              <p className="student-dashboard-item-text">
                                <strong>{label}</strong> — {isOneToOne ? '1-to-1' : 'Group'}
                              </p>
                              <p className="student-dashboard-item-text">
                                Days: {formatDays(batch.schedule?.daysOfWeek)}
                              </p>
                              <p className="student-dashboard-item-text">
                                Time:{' '}
                                {batch.schedule
                                  ? `${formatTime12(batch.schedule.startTime)} – ${formatTime12(batch.schedule.endTime)}`
                                  : '—'}
                              </p>
                              <p className="student-dashboard-item-text">
                                Timezone: {batch.schedule?.timezone || '—'}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="student-dashboard-feedback">
            <h2 className="student-dashboard-fee-title">Feedback</h2>
            <form className="student-dashboard-feedback-form" onSubmit={handleReviewSubmit}>
              <div className="student-dashboard-fee-voucher-field">
                <label className="student-dashboard-fee-voucher-label" htmlFor="student-review-rating">Rating</label>
                <select
                  id="student-review-rating"
                  className="student-dashboard-fee-voucher-input"
                  value={reviewRating}
                  onChange={(event) => setReviewRating(event.target.value)}
                >
                  {[1, 2, 3, 4, 5].map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>
              <div className="student-dashboard-fee-voucher-field">
                <label className="student-dashboard-fee-voucher-label" htmlFor="student-review-comment">Comment</label>
                <textarea
                  id="student-review-comment"
                  className="student-dashboard-fee-voucher-input"
                  rows={3}
                  value={reviewComment}
                  onChange={(event) => setReviewComment(event.target.value)}
                  required
                />
              </div>
              <Button type="submit" variant="primary" className="student-dashboard-fee-voucher-btn" disabled={reviewSubmitting}>
                {reviewSubmitting ? 'Submitting...' : 'Submit Feedback'}
              </Button>
            </form>
          </div>

          <Button variant="primary" onClick={() => navigate('/student/assignments')}>
            Assignments
          </Button>
          <Button variant="primary" onClick={() => navigate('/student/attendance')}>
            Attendance
          </Button>
          <Button variant="primary" onClick={() => navigate('/student/leaves')}>
            Leaves
          </Button>
          <Button variant="primary" onClick={() => navigate('/student/lectures')}>
            Lectures
          </Button>

          <Button variant="primary" className="student-dashboard-logout" onClick={handleLogout}>
            {translate('action.logout')}
          </Button>
        </div>
      </div>
    </section>
  );
};

export { StudentDashboard };
