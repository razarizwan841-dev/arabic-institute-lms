import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listSentNotifications, hideNotification, unhideNotification, deleteNotification } from '../../services/notificationService';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminSentNotifications.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
};

const AdminSentNotifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [actionId, setActionId] = useState(null);

  const [reauthRequired, setReauthRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);

  useEffect(() => {
    if (!reauthRequired) {
      return undefined;
    }
    requestReauthOtp().catch(() => null);
    return undefined;
  }, [reauthRequired]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listSentNotifications({ limit: 100 });
      setNotifications(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleHide = async (notification) => {
    setActionId(notification.id);
    setError(null);
    setSuccess(null);
    try {
      await hideNotification(notification.id);
      setSuccess('Notification hidden.');
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  const handleUnhide = async (notification) => {
    setActionId(notification.id);
    setError(null);
    setSuccess(null);
    try {
      await unhideNotification(notification.id);
      setSuccess('Notification unhidden.');
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = (notification) => {
    if (!window.confirm('Delete this notification?')) {
      return;
    }
    setSuccess(null);
    setPendingAction({ type: 'delete', id: notification.id });
    setReauthRequired(true);
  };

  const executePendingAction = async (reauthToken) => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;

    if (action.type === 'delete') {
      setActionId(action.id);
      setError(null);
      setSuccess(null);
      try {
        await deleteNotification(action.id, reauthToken);
        setSuccess('Notification deleted.');
        await load();
      } catch (err) {
        setError(err);
      } finally {
        setActionId(null);
      }
      return;
    }
  };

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
      await executePendingAction(token);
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
    <section className="admin-sent-notifications">
      <div className="admin-sent-notifications-container">
        <div className="glass-card admin-sent-notifications-card">
          <h1 className="admin-sent-notifications-title">Sent notifications</h1>

          {error ? <Banner type="error">{error?.message || 'We could not load the sent notifications. Please try again.'}</Banner> : null}
          {success ? <Banner type="success">{success}</Banner> : null}

          {reauthRequired ? (
            <div className="admin-sent-notifications-reauth">
              <h3 className="admin-sent-notifications-reauth-title">Re-authentication required</h3>
              <p className="admin-sent-notifications-reauth-text">Please enter the verification code sent to your email to complete this action.</p>
              <form className="admin-sent-notifications-reauth-form" onSubmit={handleVerifyReauth}>
                <div className="admin-sent-notifications-reauth-field">
                  <label className="admin-sent-notifications-reauth-label" htmlFor="admin-sent-notifications-reauth-email-code">Email code</label>
                  <input
                    id="admin-sent-notifications-reauth-email-code"
                    className="admin-sent-notifications-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={reauthEmailCode}
                    onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>
                <div className="admin-sent-notifications-reauth-field">
                  <label className="admin-sent-notifications-reauth-label" htmlFor="admin-sent-notifications-reauth-totp-code">Authenticator code</label>
                  <input
                    id="admin-sent-notifications-reauth-totp-code"
                    className="admin-sent-notifications-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={reauthTotpCode}
                    onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>
                <Button type="submit" variant="primary" className="admin-sent-notifications-reauth-verify" disabled={reauthLoading}>
                  {reauthLoading ? 'Verifying...' : 'Verify'}
                </Button>
                <button type="button" className="admin-sent-notifications-reauth-cancel" onClick={handleCancelReauth}>
                  Cancel
                </button>
              </form>
            </div>
          ) : null}

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load the sent notifications. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && notifications.length === 0 ? (
            <p className="admin-sent-notifications-empty">No sent notifications</p>
          ) : null}

          {!loading && !error && notifications.length > 0 ? (
            <div className="admin-sent-notifications-list">
              {notifications.map((notification) => {
                const id = notification.id || notification._id;
                return (
                  <div key={id} className="admin-sent-notifications-item">
                    <p className="admin-sent-notifications-item-text">Title: {notification.title}</p>
                    {notification.targetLabel ? (
                      <p className="admin-sent-notifications-item-text">To: {notification.targetLabel}</p>
                    ) : null}
                    <p className="admin-sent-notifications-item-text">Sender: {notification.senderName || '—'}</p>
                    <p className="admin-sent-notifications-item-text">Sender role: {notification.senderRole || '—'}</p>
                    <p className="admin-sent-notifications-item-text">Sent to {notification.recipientCount}</p>
                    <p className="admin-sent-notifications-item-text">Hidden: {notification.isHidden ? 'Yes' : 'No'}</p>
                    <p className="admin-sent-notifications-item-text">Hidden by: {notification.hiddenBy || '—'}</p>
                    <p className="admin-sent-notifications-item-text">Sent at: {formatDate(notification.createdAt)}</p>
                    <div className="admin-sent-notifications-actions">
                      {notification.isHidden ? (
                        <Button variant="primary" disabled={actionId === id} onClick={() => handleUnhide(notification)}>
                          {actionId === id ? 'Unhiding...' : 'Unhide'}
                        </Button>
                      ) : (
                        <Button variant="primary" disabled={actionId === id} onClick={() => handleHide(notification)}>
                          {actionId === id ? 'Hiding...' : 'Hide'}
                        </Button>
                      )}
                      <Button variant="ghost" disabled={actionId === id} onClick={() => handleDelete(notification)}>
                        Delete
                      </Button>
                    </div>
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

export { AdminSentNotifications };
export default AdminSentNotifications;
