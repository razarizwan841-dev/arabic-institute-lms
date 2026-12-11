import { useEffect, useRef, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listLeaves, updateLeaveDecision } from '../../services/adminService';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminLeaves.css';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' }
];

const AdminLeaves = () => {
  const [leaves, setLeaves] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reauthRequired, setReauthRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [rejectionReasons, setRejectionReasons] = useState({});
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);
  const reauthRequestedRef = useRef(false);

  const loadLeaves = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listLeaves({ status: statusFilter === 'all' ? undefined : statusFilter });
      setLeaves(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaves();
  }, [statusFilter]);

  useEffect(() => {
    if (!reauthRequired) {
      reauthRequestedRef.current = false;
      return undefined;
    }
    if (reauthRequestedRef.current) {
      return undefined;
    }
    reauthRequestedRef.current = true;

    let cancelled = false;
    requestReauthOtp().catch((err) => {
      if (cancelled) return;
      if (err?.code === 'OTP_COOLDOWN') {
        setError({ message: 'Naya code 20-60 second baad mangein' });
      } else {
        setError(err);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [reauthRequired]);

  const startDecision = (leave, decision) => {
    const id = leave._id || leave.id;
    setPendingAction({
      type: decision === 'approved' ? 'approve' : 'reject',
      id,
      reason: rejectionReasons[id] || ''
    });
    setReauthRequired(true);
    setReauthEmailCode('');
    setReauthTotpCode('');
    setError(null);
  };

  const handleVerifyReauth = async (event) => {
    event.preventDefault();

    if (pendingAction?.type === 'reject' && !(pendingAction.reason || '').trim()) {
      setError({ message: 'Reason is required for rejection' });
      return;
    }

    if (reauthEmailCode.trim().length !== 6 || reauthTotpCode.trim().length !== 6) {
      setError({ message: 'Both codes must be exactly 6 digits' });
      return;
    }

    setReauthLoading(true);
    setError(null);
    try {
      const response = await verifyReauthOtp({ code: reauthEmailCode.trim(), totpCode: reauthTotpCode.trim() });
      const token = response?.data?.reauthToken;
      if (!token) {
        setError({ message: 'Reauth token nahi mila' });
        return;
      }
      const action = pendingAction;
      setPendingAction(null);
      setReauthRequired(false);

      if (action?.id) {
        const body = action.type === 'approve'
          ? { decision: 'Approved' }
          : { decision: 'Rejected', reason: (action.reason || '').trim() || 'Rejected by admin' };
        await updateLeaveDecision(action.id, body, token);
        await loadLeaves();
      }
    } catch (err) {
      setError(err);
    } finally {
      setReauthLoading(false);
    }
  };

  const handleCancelReauth = () => {
    setReauthRequired(false);
    setPendingAction(null);
    setReauthEmailCode('');
    setReauthTotpCode('');
  };

  return (
    <section className="admin-leaves">
      <div className="admin-leaves-container">
        <div className="glass-card admin-leaves-card">
          <h1 className="admin-leaves-title">Leave Requests</h1>

          <div className="admin-leaves-filter">
            <label className="admin-leaves-label" htmlFor="admin-leaves-status">Status</label>
            <select
              id="admin-leaves-status"
              className="admin-leaves-input"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load leave requests. Please try again.'}</Banner>
          ) : null}

          {reauthRequired ? (
            <div className="admin-leaves-reauth">
              <h3 className="admin-leaves-reauth-title">Re-authentication required</h3>
              <p className="admin-leaves-reauth-text">Enter the verification code sent to your email.</p>
              <form className="admin-leaves-reauth-form" onSubmit={handleVerifyReauth}>
                <div className="admin-leaves-reauth-field">
                  <label className="admin-leaves-reauth-label" htmlFor="admin-reauth-email-code">Email code</label>
                  <input
                    id="admin-reauth-email-code"
                    className="admin-leaves-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={reauthEmailCode}
                    onChange={(event) => setReauthEmailCode(event.target.value)}
                  />
                </div>
                <div className="admin-leaves-reauth-field">
                  <label className="admin-leaves-reauth-label" htmlFor="admin-reauth-totp-code">Authenticator code</label>
                  <input
                    id="admin-reauth-totp-code"
                    className="admin-leaves-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={reauthTotpCode}
                    onChange={(event) => setReauthTotpCode(event.target.value)}
                  />
                </div>
                <div className="admin-leaves-reauth-actions">
                  <Button type="submit" variant="primary" disabled={reauthLoading}>
                    {reauthLoading ? 'Verifying...' : 'Verify'}
                  </Button>
                  <Button type="button" variant="ghost" onClick={handleCancelReauth}>
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          ) : null}

          {!loading && !error && leaves.length === 0 ? (
            <p className="admin-leaves-empty">No leave requests</p>
          ) : null}

          {!loading && !error && leaves.length > 0 ? (
            <div className="admin-leaves-list">
              {leaves.map((leave) => {
                const id = leave._id || leave.id;
                const isPending = !leave.leaveStatus || leave.leaveStatus === 'pending';
                return (
                  <div key={id} className="admin-leaves-item">
                    <p className="admin-leaves-item-text">Student: {leave.name || leave.studentId}</p>
                    <p className="admin-leaves-item-text">Status: {leave.leaveStatus || 'pending'}</p>
                    {isPending ? (
                      <>
                        <div className="admin-leaves-reason-field">
                          <input
                            className="admin-leaves-reauth-input"
                            type="text"
                            placeholder="Reason (for reject)"
                            value={rejectionReasons[id] || ''}
                            onChange={(event) => setRejectionReasons((prev) => ({ ...prev, [id]: event.target.value }))}
                          />
                        </div>
                        <div className="admin-leaves-actions">
                          <Button variant="primary" disabled={reauthRequired} onClick={() => startDecision(leave, 'approved')}>
                            Approve
                          </Button>
                          <Button variant="ghost" disabled={reauthRequired} onClick={() => startDecision(leave, 'rejected')}>
                            Reject
                          </Button>
                        </div>
                      </>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminLeaves };
export default AdminLeaves;
