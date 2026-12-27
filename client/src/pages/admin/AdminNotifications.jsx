import { useEffect, useMemo, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { matchesQuery } from '../../utils/normalizeText';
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
// Icons Navbar ke ICONS pattern jaise hi inline SVG (ek hi set: bell, plus, x;
// search ab shared ListSearch component ka apna icon hai).
const ICONS = {
  bell: (
    <>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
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

const FILTER_KEYS = [
  { key: 'all', labelKey: 'common.all' },
  { key: 'sent', labelKey: 'admin.notifications.filterSent' },
  { key: 'hidden', labelKey: 'admin.notifications.filterHidden' },
];

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
};

const AdminNotifications = () => {
  const { t, lang } = useTranslate();
  const filters = FILTER_KEYS.map((f) => ({ ...f, label: t(f.labelKey) }));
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
      setSuccess(t('admin.notifications.hiddenSuccess'));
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
      setSuccess(t('admin.notifications.unhiddenSuccess'));
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = (notification) => {
    if (!window.confirm(t('admin.notifications.deleteConfirm'))) {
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
        setSuccess(t('admin.notifications.deletedSuccess'));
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
      setError({ message: t('admin.common.bothCodesSixDigits') });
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
      setSuccess(t('admin.notifications.sentSuccess', { count: sentCount ?? 0 }));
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

  const visibleNotifications = useMemo(() => notifications.filter((notification) => {
    if (filter === 'sent' && notification.isHidden) return false;
    if (filter === 'hidden' && !notification.isHidden) return false;
    // STEP CARDS-SEARCH – matchesQuery (normalizeText): title + message + sender + target
    return matchesQuery(
      `${notification.title || ''} ${notification.message || ''} ${notification.senderName || ''} ${notification.targetLabel || ''}`,
      query,
    );
  }), [notifications, filter, query]);

  const targetLabel = (notification) => notification.targetLabel || '—';

  return (
    <section className="admin-notifications">
      <div className="admin-notifications-container">
        <header className="admin-notifications-head">
          <h1 className="admin-notifications-title">
            <Icon name="bell" className="admin-notifications-title-ico" />
            {t('admin.notifications.title')}
          </h1>
          <Button
            variant="primary"
            className="admin-notifications-create"
            onClick={() => setPanelOpen(true)}
          >
            {t('common.create')}
            <Icon name="plus" className="admin-notifications-create-ico" />
          </Button>
        </header>

        {error ? (
          <Banner type="error">
            {error?.message || t('admin.notifications.errorGeneric')}
          </Banner>
        ) : null}
        {success ? <Banner type="success">{success}</Banner> : null}
        {optionsError ? (
          <Banner type="error">
            {optionsError?.message || t('admin.notifications.optionsLoadError')}
          </Banner>
        ) : null}

        <div className="admin-notifications-grid">
          {/* ---------- Left: filter + sent list ---------- */}
          <div className="admin-notifications-list-col glass-card">
            <div className="admin-notifications-tools">
              <div className="admin-notifications-chips" role="group" aria-label={t('admin.notifications.filterAria')}>
                {filters.map((item) => (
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

              <ListSearch
                id="admin-notifications-search"
                value={query}
                onChange={setQuery}
                placeholder={t('admin.notifications.searchPlaceholder')}
                ariaLabel={t('admin.notifications.searchAria')}
              />
            </div>

            {reauthRequired ? (
              <div className="admin-notifications-reauth">
                <h3 className="admin-notifications-reauth-title">{t('admin.common.reauthRequired')}</h3>
                <p className="admin-notifications-reauth-text">
                  {t('admin.notifications.reauthText')}
                </p>
                <form className="admin-notifications-reauth-form" onSubmit={handleVerifyReauth}>
                  <div className="admin-notifications-reauth-field">
                    <label
                      className="admin-notifications-reauth-label"
                      htmlFor="admin-notifications-reauth-email-code"
                    >
                      {t('admin.notifications.emailCode')}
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
                      {t('admin.notifications.authCode')}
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
                    {reauthLoading ? t('admin.notifications.verifying') : t('admin.notifications.verify')}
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
                {notifications.length === 0 ? t('admin.notifications.empty') : t('admin.notifications.noMatch')}
              </p>
            ) : null}

            {visibleNotifications.length > 0 ? (
              <div className="admin-notifications-list">
                {visibleNotifications.map((notification) => {
                  const id = notification.id || notification._id;
                  return (
                    <PortalCard
                      key={id}
                      title={notification.title || targetLabel(notification)}
                      status={notification.isHidden ? t('status.hidden') : t('status.sent')}
                      tone={notification.isHidden ? 'muted' : 'ok'}
                      chips={[
                        notification.title ? targetLabel(notification) : '',
                        formatDate(notification.createdAt, lang),
                        notification.senderName || '',
                      ]}
                      dimmed={notification.isHidden}
                      actions={(
                        <>
                          {notification.isHidden ? (
                            <Button
                              variant="primary"
                              disabled={actionId === id}
                              onClick={() => handleUnhide(notification)}
                            >
                              {actionId === id ? t('admin.notifications.unhiding') : t('admin.notifications.unhide')}
                            </Button>
                          ) : (
                            <Button
                              variant="primary"
                              disabled={actionId === id}
                              onClick={() => handleHide(notification)}
                            >
                              {actionId === id ? t('admin.notifications.hiding') : t('admin.notifications.hide')}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            disabled={actionId === id}
                            onClick={() => handleDelete(notification)}
                          >
                            {t('common.delete')}
                          </Button>
                        </>
                      )}
                    >
                      <p className="admin-notifications-item-message">{notification.message}</p>
                    </PortalCard>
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
              aria-label={t('admin.notifications.closeCreatePanel')}
              onClick={() => setPanelOpen(false)}
            />
            <div className="admin-notifications-panel-card glass-card">
              <div className="admin-notifications-panel-head">
                <h2 className="admin-notifications-panel-title">{t('admin.notifications.createTitle')}</h2>
                <button
                  className="admin-notifications-panel-close"
                  type="button"
                  aria-label={t('portal.common.close')}
                  onClick={() => setPanelOpen(false)}
                >
                  <Icon name="x" />
                </button>
              </div>

              {optionsLoading ? <Loader /> : null}

              <form className="admin-notifications-form" onSubmit={handleSubmit}>
                <div className="admin-notifications-field">
                  <label className="admin-notifications-label" htmlFor="admin-notif-target-type">
                    {t('admin.notifications.target')}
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
                    <option value="student">{t('admin.notifications.audienceStudent')}</option>
                    <option value="batch">{t('admin.notifications.audienceBatch')}</option>
                    <option value="teacher">{t('admin.notifications.audienceTeacher')}</option>
                    <option value="all">{t('admin.notifications.audienceAll')}</option>
                  </select>
                </div>

                {targetType === 'student' ? (
                  <div className="admin-notifications-field">
                    <label className="admin-notifications-label" htmlFor="admin-notif-student-id">
                      {t('admin.notifications.student')}
                    </label>
                    <select
                      id="admin-notif-student-id"
                      className="admin-notifications-input"
                      value={studentId}
                      onChange={(event) => setStudentId(event.target.value)}
                      required
                    >
                      <option value="">{t('admin.notify.selectStudent')}</option>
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
                      {t('admin.notifications.batch')}
                    </label>
                    <select
                      id="admin-notif-batch-id"
                      className="admin-notifications-input"
                      value={batchId}
                      onChange={(event) => setBatchId(event.target.value)}
                      required
                    >
                      <option value="">{t('admin.notify.selectBatch')}</option>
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
                      {t('admin.notifications.teacher')}
                    </label>
                    <select
                      id="admin-notif-teacher-id"
                      className="admin-notifications-input"
                      value={teacherId}
                      onChange={(event) => setTeacherId(event.target.value)}
                      required
                    >
                      <option value="">{t('admin.notify.selectTeacher')}</option>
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
                    {t('admin.notifications.titleLabel')}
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
                    {t('admin.notifications.messageLabel')}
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
                    {sending ? t('admin.notifications.sending') : t('admin.notifications.send')}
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
