import { useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import {
  sendAdminNotification,
  listSentNotifications,
  hideNotification,
  unhideNotification,
  deleteNotification,
} from '../../services/notificationService';
import { listActiveBatches, listStudentOptions, listTeacherOptions } from '../../services/adminService';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminNotifications.css';

// NOTIF-UI – lucide-react project mein nahi hai (report kiya, install nahi kiya).
// Icons Navbar ke ICONS pattern jaise hi inline SVG (ek hi set: bell, plus, x, search).
const ICONS = {
  bell: (
    <>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
};

const Icon = ({ name, className = '' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {ICONS[name]}
  </svg>
);

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'sent', label: 'Sent' },
  { key: 'hidden', label: 'Hidden' },
];

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
};

const AdminNotifications = () => {
  // ---------- Sent list (AdminSentNotifications ka logic) ----------
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [actionId, setActionId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  // ---------- Create panel / sheet (AdminNotify ka logic) ----------
  const [panelOpen, setPanelOpen] = useState(false);
  const [targetType, setTargetType] = useState('student');
  const [studentId, setStudentId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [options, setOptions] = useState({ batches: [], students: [], teachers: [] });
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState(null);

  // ---------- Re-auth (delete ke liye, wahi flow) ----------
  const [reauthRequired, setReauthRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listSentNotifications({ limit: 100 });
      const rows = Array.isArray(response?.data) ? response.data : [];
      // Sab se naya upar
      const sorted = [...rows].sort(
        (a, b) => new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime(),
      );
      setNotifications(sorted);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadOptions = async () => {
      setOptionsLoading(true);
      setOptionsError(null);
      try {
        const [batchesRes, studentsRes, teachersRes] = await Promise.all([
          listActiveBatches(),
          listStudentOptions(),
          listTeacherOptions(),
        ]);
        if (cancelled) return;
        setOptions({
          batches: batchesRes?.data || [],
          students: studentsRes?.data || [],
          teachers: teachersRes?.data || [],
        });
      } catch (err) {
        if (cancelled) return;
        setOptionsError(err);
      } finally {
        if (!cancelled) setOptionsLoading(false);
      }
    };

    loadOptions();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!reauthRequired) return undefined;
    requestReauthOtp().catch(() => null);
    return undefined;
  }, [reauthRequired]);

  // Sheet ko Esc se band karein (mobile)
  useEffect(() => {
    if (!panelOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setPanelOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [panelOpen]);

  // ---------- List actions ----------
  const handleHide = async (notification) => {
    const id = notification.id || notification._id;
    setActionId(id);
    setError(null);
    setSuccess(null);
    try {
      await hideNotification(id);
      setSuccess('Notification hidden.');
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  const handleUnhide = async (notification) => {
    const id = notification.id || notification._id;
    setActionId(id);
    setError(null);
    setSuccess(null);
    try {
      await unhideNotification(id);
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
    setPendingAction({ type: 'delete', id: notification.id || notification._id });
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
      const response = await verifyReauthOtp({
        code: reauthEmailCode.trim(),
        totpCode: reauthTotpCode.trim(),
      });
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

  // ---------- Create (AdminNotify ka handleSubmit) ----------
  const resetForm = () => {
    setTargetType('student');
    setStudentId('');
    setBatchId('');
    setTeacherId('');
    setTitle('');
    setMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSending(true);
    setError(null);
    setSuccess(null);
    try {
      const body = {
        target: {
          type: targetType,
          studentId: targetType === 'student' ? studentId.trim() : undefined,
          batchId: targetType === 'batch' ? batchId.trim() : undefined,
          teacherId: targetType === 'teacher' ? teacherId.trim() : undefined,
        },
        title: title.trim(),
        message: message.trim(),
      };

      const response = await sendAdminNotification(body);
      const sentCount = response?.data?.sentCount;
      setSuccess(`Notification sent to ${sentCount}.`);
      resetForm();
      setPanelOpen(false);
      // List refresh – naya card foran upar
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  };

  const visibleNotifications = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return notifications.filter((notification) => {
      if (filter === 'sent' && notification.isHidden) return false;
      if (filter === 'hidden' && !notification.isHidden) return false;
      if (!needle) return true;
      const haystack = `${notification.title || ''}\n${notification.message || ''}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [notifications, filter, query]);

  const targetLabel = (notification) => notification.targetLabel || '—';

  return (
    <section className="admin-notifications">
      <div className="admin-notifications-container">
        <header className="admin-notifications-head">
          <h1 className="admin-notifications-title">
            <Icon name="bell" className="admin-notifications-title-ico" />
            Notifications
          </h1>
          <Button
            variant="primary"
            className="admin-notifications-create"
            onClick={() => setPanelOpen(true)}
          >
            <Icon name="plus" className="admin-notifications-create-ico" />
            Create
          </Button>
        </header>

        {error ? (
          <Banner type="error">
            {error?.message || 'We could not complete that action. Please try again.'}
          </Banner>
        ) : null}
        {success ? <Banner type="success">{success}</Banner> : null}
        {optionsError ? (
          <Banner type="error">
            {optionsError?.message || 'We could not load the options. Please try again.'}
          </Banner>
        ) : null}

        <div className="admin-notifications-grid">
          {/* ---------- Left: filter + sent list ---------- */}
          <div className="admin-notifications-list-col glass-card">
            <div className="admin-notifications-tools">
              <div className="admin-notifications-chips" role="group" aria-label="Filter notifications">
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`admin-notifications-chip${filter === item.key ? ' is-active' : ''}`}
                    aria-pressed={filter === item.key}
                    onClick={() => setFilter(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <label className="admin-notifications-search">
                <Icon name="search" className="admin-notifications-search-ico" />
                <input
                  type="search"
                  className="admin-notifications-search-input"
                  placeholder="Search title or message"
                  aria-label="Search notifications by title or message"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            </div>

            {reauthRequired ? (
              <div className="admin-notifications-reauth">
                <h3 className="admin-notifications-reauth-title">Re-authentication required</h3>
                <p className="admin-notifications-reauth-text">
                  Please enter the verification code sent to your email to complete this action.
                </p>
                <form className="admin-notifications-reauth-form" onSubmit={handleVerifyReauth}>
                  <div className="admin-notifications-reauth-field">
                    <label
                      className="admin-notifications-reauth-label"
                      htmlFor="admin-notifications-reauth-email-code"
                    >
                      Email code
                    </label>
                    <input
                      id="admin-notifications-reauth-email-code"
                      className="admin-notifications-reauth-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={reauthEmailCode}
                      onChange={(event) =>
                        setReauthEmailCode(event.target.value.replace(/\D/g, ''))
                      }
                      placeholder="123456"
                    />
                  </div>
                  <div className="admin-notifications-reauth-field">
                    <label
                      className="admin-notifications-reauth-label"
                      htmlFor="admin-notifications-reauth-totp-code"
                    >
                      Authenticator code
                    </label>
                    <input
                      id="admin-notifications-reauth-totp-code"
                      className="admin-notifications-reauth-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={reauthTotpCode}
                      onChange={(event) =>
                        setReauthTotpCode(event.target.value.replace(/\D/g, ''))
                      }
                      placeholder="123456"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    className="admin-notifications-reauth-verify"
                    disabled={reauthLoading}
                  >
                    {reauthLoading ? 'Verifying...' : 'Verify'}
                  </Button>
                  <button
                    type="button"
                    className="admin-notifications-reauth-cancel"
                    onClick={handleCancelReauth}
                  >
                    Cancel
                  </button>
                </form>
              </div>
            ) : null}

            {loading && notifications.length === 0 ? <Loader /> : null}

            {!loading && visibleNotifications.length === 0 ? (
              <p className="admin-notifications-empty">
                {notifications.length === 0 ? 'No sent notifications' : 'No notifications match'}
              </p>
            ) : null}

            {visibleNotifications.length > 0 ? (
              <div className="admin-notifications-list">
                {visibleNotifications.map((notification) => {
                  const id = notification.id || notification._id;
                  return (
                    <article key={id} className="admin-notifications-item">
                      <div className="admin-notifications-item-top">
                        <span className="admin-notifications-item-target">
                          {targetLabel(notification)}
                        </span>
                        <span
                          className={`admin-notifications-pill${
                            notification.isHidden ? ' is-hidden' : ''
                          }`}
                        >
                          {notification.isHidden ? 'hidden' : 'sent'}
                        </span>
                      </div>

                      {notification.title ? (
                        <p className="admin-notifications-item-title">{notification.title}</p>
                      ) : null}
                      <p className="admin-notifications-item-message">{notification.message}</p>

                      <div className="admin-notifications-item-meta">
                        <span>{formatDate(notification.createdAt)}</span>
                        <span className="admin-notifications-item-sender">
                          {notification.senderName || '—'}
                        </span>
                      </div>

                      <div className="admin-notifications-item-actions">
                        {notification.isHidden ? (
                          <Button
                            variant="primary"
                            disabled={actionId === id}
                            onClick={() => handleUnhide(notification)}
                          >
                            {actionId === id ? 'Unhiding...' : 'Unhide'}
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            disabled={actionId === id}
                            onClick={() => handleHide(notification)}
                          >
                            {actionId === id ? 'Hiding...' : 'Hide'}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          disabled={actionId === id}
                          onClick={() => handleDelete(notification)}
                        >
                          Delete
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* ---------- Right: create panel (laptop) / bottom sheet (mobile) ---------- */}
          <div className={`admin-notifications-panel${panelOpen ? ' is-open' : ''}`}>
            <button
              className="admin-notifications-panel-backdrop"
              type="button"
              aria-label="Close create panel"
              onClick={() => setPanelOpen(false)}
            />
            <div className="admin-notifications-panel-card glass-card">
              <div className="admin-notifications-panel-head">
                <h2 className="admin-notifications-panel-title">Create notification</h2>
                <button
                  className="admin-notifications-panel-close"
                  type="button"
                  aria-label="Close"
                  onClick={() => setPanelOpen(false)}
                >
                  <Icon name="x" />
                </button>
              </div>

              {optionsLoading ? <Loader /> : null}

              <form className="admin-notifications-form" onSubmit={handleSubmit}>
                <div className="admin-notifications-field">
                  <label className="admin-notifications-label" htmlFor="admin-notif-target-type">
                    Target
                  </label>
                  <select
                    id="admin-notif-target-type"
                    className="admin-notifications-input"
                    value={targetType}
                    onChange={(event) => {
                      setTargetType(event.target.value);
                      setStudentId('');
                      setBatchId('');
                      setTeacherId('');
                    }}
                    required
                  >
                    <option value="student">Student</option>
                    <option value="batch">Batch</option>
                    <option value="teacher">Teacher</option>
                    <option value="all">All</option>
                  </select>
                </div>

                {targetType === 'student' ? (
                  <div className="admin-notifications-field">
                    <label className="admin-notifications-label" htmlFor="admin-notif-student-id">
                      Student
                    </label>
                    <select
                      id="admin-notif-student-id"
                      className="admin-notifications-input"
                      value={studentId}
                      onChange={(event) => setStudentId(event.target.value)}
                      required
                    >
                      <option value="">Student chunein</option>
                      {options.students.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {targetType === 'batch' ? (
                  <div className="admin-notifications-field">
                    <label className="admin-notifications-label" htmlFor="admin-notif-batch-id">
                      Batch
                    </label>
                    <select
                      id="admin-notif-batch-id"
                      className="admin-notifications-input"
                      value={batchId}
                      onChange={(event) => setBatchId(event.target.value)}
                      required
                    >
                      <option value="">Batch chunein</option>
                      {options.batches.map((batch) => (
                        <option key={batch.id} value={batch.id}>
                          {`${batch.name} - ${batch.levelName || ''}`}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {targetType === 'teacher' ? (
                  <div className="admin-notifications-field">
                    <label className="admin-notifications-label" htmlFor="admin-notif-teacher-id">
                      Teacher
                    </label>
                    <select
                      id="admin-notif-teacher-id"
                      className="admin-notifications-input"
                      value={teacherId}
                      onChange={(event) => setTeacherId(event.target.value)}
                      required
                    >
                      <option value="">Teacher chunein</option>
                      {options.teachers.map((teacher) => (
                        <option key={teacher.id} value={teacher.id}>
                          {teacher.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div className="admin-notifications-field">
                  <label className="admin-notifications-label" htmlFor="admin-notif-title">
                    Title
                  </label>
                  <input
                    id="admin-notif-title"
                    className="admin-notifications-input"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    maxLength={100}
                  />
                </div>

                <div className="admin-notifications-field">
                  <label className="admin-notifications-label" htmlFor="admin-notif-message">
                    Message
                  </label>
                  <textarea
                    id="admin-notif-message"
                    className="admin-notifications-input"
                    rows={5}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    required
                    maxLength={1000}
                  />
                </div>

                <div className="admin-notifications-form-actions">
                  <Button type="submit" variant="primary" disabled={sending}>
                    {sending ? 'Sending...' : 'Send'}
                  </Button>
                </div>
              </form>

              {sending ? <Loader /> : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export { AdminNotifications };
export default AdminNotifications;
