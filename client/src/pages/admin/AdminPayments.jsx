import { useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { matchesQuery } from '../../utils/normalizeText';
import { getPayments, approvePayment, rejectPayment, getReceiptDownloadUrl } from '../../services/adminService';
import { formatDate } from '../../utils/formatDate';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import { useTranslate } from '../../hooks/useTranslate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminPayments.css';

const PAYMENT_STATUSES = ['pending', 'approved', 'rejected'];

// STEP CARDS-SEARCH – payment status -> PortalCard status tone
const PAYMENT_STATUS_TONE = {
  pending: 'warn',
  approved: 'ok',
  rejected: 'danger',
};

const AdminPayments = () => {
  const translate = useTranslate();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('pending');
  // STEP CARDS-SEARCH – search (student naam / amount / month) – client-side,
  // server status filter waise hi rehta hai
  const [query, setQuery] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [receiptLoadingId, setReceiptLoadingId] = useState(null);
  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reauthRequired, setReauthRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadPayments = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getPayments(statusFilter);
        if (!cancelled) {
          setPayments(response?.data || []);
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

    loadPayments();

    return () => {
      cancelled = true;
    };
  }, [statusFilter]);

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

  const handleApprove = async (paymentId, reauthToken) => {
    setActionLoadingId(paymentId);
    setError(null);
    try {
      await approvePayment(paymentId, reauthToken);
      const response = await getPayments(statusFilter);
      setPayments(response?.data || []);
    } catch (err) {
      if (err?.code === 'REAUTH_REQUIRED') {
        setReauthRequired(true);
        setPendingAction({ type: 'approve', id: paymentId });
      } else {
        setError(err);
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (paymentId, reason, reauthToken) => {
    const trimmedReason = reason?.trim() || '';
    if (!trimmedReason) {
      setError({ message: 'Rejection reason is required' });
      return;
    }
    setActionLoadingId(paymentId);
    setError(null);
    try {
      await rejectPayment(paymentId, trimmedReason, reauthToken);
      const response = await getPayments(statusFilter);
      setPayments(response?.data || []);
      setRejectTargetId(null);
      setRejectReason('');
    } catch (err) {
      if (err?.code === 'REAUTH_REQUIRED') {
        setReauthRequired(true);
        setPendingAction({ type: 'reject', id: paymentId, reason: trimmedReason });
      } else {
        setError(err);
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  useEffect(() => {
    if (!reauthRequired) {
      return undefined;
    }
    requestReauthOtp().catch(() => null);
    return undefined;
  }, [reauthRequired]);

  const handleVerifyReauth = async (event) => {
    event.preventDefault();
    if (reauthEmailCode.trim().length !== 6 || reauthTotpCode.trim().length !== 6) {
      setError({ message: 'Both codes must be exactly 6 digits' });
      return;
    }
    setReauthLoading(true);
    setError(null);
    try {
      const response = await verifyReauthOtp({ code: reauthEmailCode.trim(), totpCode: reauthTotpCode.trim() });
      const token = response?.data?.reauthToken;
      setReauthRequired(false);
      if (pendingAction) {
        if (pendingAction.type === 'approve') {
          await handleApprove(pendingAction.id, token);
        } else if (pendingAction.type === 'reject') {
          await handleReject(pendingAction.id, pendingAction.reason, token);
        }
      }
    } catch (err) {
      setError(err);
    } finally {
      setReauthLoading(false);
    }
  };

  // STEP CARDS-SEARCH – search filter (client-side, matchesQuery/normalizeText)
  const visiblePayments = useMemo(() => payments.filter((payment) => matchesQuery(
    `${payment.studentId?.name || ''} ${payment.amount || ''} ${payment.forMonth || ''} ${payment.status || ''}`,
    query,
  )), [payments, query]);

  return (
    <section className="admin-payments">
      <div className="admin-payments-container">
        <div className="glass-card admin-payments-card">
          <h1 className="admin-payments-title">{translate('term.payment')}</h1>

          <div className="admin-payments-filters">
            {PAYMENT_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                className={`admin-payments-filter-btn${statusFilter === status ? ' admin-payments-filter-btn-active' : ''}`}
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>

          {!loading && payments.length > 0 ? (
            <ListSearch
              id="admin-payments-search"
              value={query}
              onChange={setQuery}
              placeholder="Search by student or amount"
              ariaLabel="Search payments by student or amount"
            />
          ) : null}

          {reauthRequired ? (
            <div className="admin-payments-reauth">
              <h3 className="admin-payments-reauth-title">Re-authentication required</h3>
              <p className="admin-payments-reauth-text">Please enter the verification code sent to your email to complete this action.</p>
              <form className="admin-payments-reauth-form" onSubmit={handleVerifyReauth}>
                <div className="admin-payments-reauth-field">
                  <label className="admin-payments-reauth-label" htmlFor="admin-payments-reauth-email-code">
                    Email code
                  </label>
                  <input
                    id="admin-payments-reauth-email-code"
                    className="admin-payments-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    name="reauthEmailCode"
                    value={reauthEmailCode}
                    onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>
                <div className="admin-payments-reauth-field">
                  <label className="admin-payments-reauth-label" htmlFor="admin-payments-reauth-totp-code">
                    Authenticator code
                  </label>
                  <input
                    id="admin-payments-reauth-totp-code"
                    className="admin-payments-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    name="reauthTotpCode"
                    value={reauthTotpCode}
                    onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>
                <Button type="submit" variant="primary" className="admin-payments-reauth-verify" disabled={reauthLoading}>
                  {reauthLoading ? 'Verifying...' : 'Verify'}
                </Button>
                <button type="button" className="admin-payments-reauth-cancel" onClick={() => { setReauthRequired(false); setPendingAction(null); setReauthEmailCode(''); setReauthTotpCode(''); }}>
                  Cancel
                </button>
              </form>
            </div>
          ) : null}

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load payments. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && payments.length === 0 ? (
            <p className="admin-payments-empty">No payments found</p>
          ) : null}

          {!loading && !error && payments.length > 0 && visiblePayments.length === 0 ? (
            <p className="admin-payments-empty">
              {`No payments match "${query.trim()}"`}
            </p>
          ) : null}

          {!loading && !error && visiblePayments.length > 0 ? (
            <div className="admin-payments-list">
              {visiblePayments.map((payment) => (
                <PortalCard
                  key={payment._id}
                  title={payment.studentId?.name || '—'}
                  status={payment.status || 'pending'}
                  tone={PAYMENT_STATUS_TONE[payment.status] || 'muted'}
                  chips={[
                    `Amount: ${payment.amount}`,
                    `Date: ${payment.forMonth || payment.createdAt}`,
                    `Paid on: ${formatDate(payment.paidAt) || '-'}`,
                  ]}
                  actions={
                    <>
                      {payment.receiptKey ? (
                        <Button type="button" variant="ghost" className="admin-payments-view" disabled={receiptLoadingId === payment._id} onClick={() => handleViewReceipt(payment._id)}>
                          {receiptLoadingId === payment._id ? 'Opening...' : 'View receipt'}
                        </Button>
                      ) : null}
                      <Button type="button" variant="primary" className="admin-payments-approve" disabled={actionLoadingId === payment._id} onClick={() => handleApprove(payment._id)}>
                        {actionLoadingId === payment._id ? 'Approving...' : 'Approve'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="admin-payments-reject"
                        disabled={actionLoadingId === payment._id}
                        onClick={() => {
                          setRejectTargetId(rejectTargetId === payment._id ? null : payment._id);
                          if (rejectTargetId !== payment._id) {
                            setRejectReason('');
                          }
                        }}
                      >
                        Reject
                      </Button>
                    </>
                  }
                >
                  {rejectTargetId === payment._id ? (
                    <div className="admin-payments-reject-row">
                      <input className="admin-payments-reject-input" type="text" value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} placeholder="Rejection reason" />
                      <Button type="button" variant="primary" disabled={actionLoadingId === payment._id} onClick={() => handleReject(payment._id, rejectReason)}>
                        Confirm Reject
                      </Button>
                      <button type="button" className="admin-payments-reject-cancel" onClick={() => { setRejectTargetId(null); setRejectReason(''); }}>
                        Cancel
                      </button>
                    </div>
                  ) : null}
                </PortalCard>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminPayments };
