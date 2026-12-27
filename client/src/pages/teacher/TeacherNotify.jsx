import { useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { useTranslate } from '../../hooks/useTranslate';
import { matchesQuery } from '../../utils/normalizeText';
import { sendTeacherNotification, listMySentNotifications, recallNotification } from '../../services/notificationService';
import { listStudents, listBatches } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherNotify.css';

const FILTERS = [
  { key: 'all', labelKey: 'teacher.notify.filterAll' },
  { key: 'sent', labelKey: 'teacher.notify.filterSent' },
  { key: 'recalled', labelKey: 'teacher.notify.filterRecalled' },
];

const formatDate = (value, lang) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat(lang || 'en', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(date);
};

const TeacherNotify = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const [panelOpen, setPanelOpen] = useState(false);
  const [targetType, setTargetType] = useState('student');
  const [studentId, setStudentId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState(null);

  const [actionId, setActionId] = useState(null);

  const loadSent = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listMySentNotifications({ limit: 100 });
      const rows = Array.isArray(response?.data) ? response.data : [];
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
    let cancelled = false;
    (async () => {
      try {
        const response = await listMySentNotifications({ limit: 100 });
        if (cancelled) return;
        const rows = Array.isArray(response?.data) ? response.data : [];
        const sorted = [...rows].sort(
          (a, b) => new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime(),
        );
        setNotifications(sorted);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadOptions = async () => {
      setOptionsLoading(true);
      setOptionsError(null);
      try {
        const [batchesRes, studentsRes] = await Promise.all([
          listBatches({ limit: 100 }),
          listStudents({ limit: 100 }),
        ]);
        if (cancelled) return;
        setBatches(Array.isArray(batchesRes?.data) ? batchesRes.data : []);
        setStudents(Array.isArray(studentsRes?.data) ? studentsRes.data : []);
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
    if (!panelOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setPanelOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [panelOpen]);

  const resetForm = () => {
    setTargetType('student');
    setStudentId('');
    setBatchId('');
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
        },
        title: title.trim(),
        message: message.trim(),
      };

      const response = await sendTeacherNotification(body);
      const sentCount = response?.data?.sentCount;
      setSuccess(t('teacher.notify.sentSuccess', { count: new Intl.NumberFormat(lang || 'en').format(sentCount ?? 0) }));
      resetForm();
      setPanelOpen(false);
      await loadSent();
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  };

  const handleRecall = async (notification) => {
    const id = notification.id || notification._id;
    if (!window.confirm(t('teacher.notify.recallConfirm'))) return;
    setActionId(id);
    setError(null);
    setSuccess(null);
    try {
      await recallNotification(id);
      setSuccess(t('teacher.notify.recalledSuccess'));
      await loadSent();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  const visibleNotifications = useMemo(() => notifications.filter((notification) => {
    const isRecalled = Boolean(notification.isHidden);
    if (filter === 'sent' && isRecalled) return false;
    if (filter === 'recalled' && !isRecalled) return false;
    return matchesQuery(
      `${notification.title || ''} ${notification.targetLabel || ''} ${notification.message || ''}`,
      query,
    );
  }), [notifications, filter, query]);

  return (
    <section className="teacher-notify">
      <div className="teacher-notify-container">
        <div className="teacher-notify-shell">
          <header className="teacher-notify-head">
            <h1 className="teacher-notify-title">{t('teacher.notify.title')}</h1>
            <Button variant="primary" className="teacher-notify-create" onClick={() => setPanelOpen(true)}>
              {t('teacher.notify.createCta')}
            </Button>
          </header>

          {error ? (
            <Banner type="error">{error?.message || t('teacher.notify.actionError')}</Banner>
          ) : null}
          {success ? <Banner type="success">{success}</Banner> : null}
          {optionsError ? (
            <Banner type="error">{optionsError?.message || t('teacher.notify.optionsError')}</Banner>
          ) : null}

          <div className="teacher-notify-card">
            <div className="teacher-notify-tools">
              <div className="teacher-notify-chips" role="group" aria-label={t('teacher.notify.filterAria')}>
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`teacher-notify-chip${filter === item.key ? ' is-active' : ''}`}
                    aria-pressed={filter === item.key}
                    onClick={() => setFilter(item.key)}
                  >
                    {t(item.labelKey)}
                  </button>
                ))}
              </div>

              <ListSearch
                id="teacher-notify-search"
                value={query}
                onChange={setQuery}
                placeholder={t('teacher.notify.searchPlaceholder')}
                ariaLabel={t('teacher.notify.searchAria')}
              />
            </div>

            {loading && notifications.length === 0 ? <Loader /> : null}

            {!loading && visibleNotifications.length === 0 ? (
              <p className="teacher-notify-empty">
                {notifications.length === 0 ? t('teacher.notify.empty') : t('teacher.notify.noMatch')}
              </p>
            ) : null}

            {visibleNotifications.length > 0 ? (
              <div className="teacher-notify-list">
                {visibleNotifications.map((notification) => {
                  const id = notification.id || notification._id;
                  const isRecalled = Boolean(notification.isHidden);
                  return (
                    <PortalCard
                      key={id}
                      title={notification.title || t('teacher.notify.title')}
                      status={isRecalled ? t('status.recalled') : t('status.sent')}
                      tone={isRecalled ? 'muted' : 'ok'}
                      chips={[
                        notification.targetLabel ? t('teacher.notify.toLabel', { target: notification.targetLabel }) : '',
                        t('teacher.notify.recipientsLabel', { count: new Intl.NumberFormat(lang || 'en').format(notification.recipientCount ?? 0) }),
                        formatDate(notification.createdAt, lang),
                      ]}
                      dimmed={isRecalled}
                      actions={!isRecalled ? (
                        <Button
                          variant="primary"
                          disabled={actionId === id}
                          onClick={() => handleRecall(notification)}
                        >
                          {actionId === id ? t('common.recalling') : t('common.recall')}
                        </Button>
                      ) : null}
                    >
                      {notification.message ? (
                        <p className="teacher-notify-message">{notification.message}</p>
                      ) : null}
                    </PortalCard>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>

        {panelOpen ? (
          <div className="teacher-notify-sheet-overlay" role="dialog" aria-modal="true" aria-label={t('teacher.notify.sheetTitle')}>
            <button
              type="button"
              className="teacher-notify-sheet-backdrop"
              aria-label={t('common.close')}
              onClick={() => setPanelOpen(false)}
            />
            <div className="teacher-notify-sheet">
              <div className="teacher-notify-sheet-head">
                <div>
                  <p className="teacher-notify-sheet-title">{t('teacher.notify.sheetTitle')}</p>
                  <p className="teacher-notify-sheet-sub">{t('teacher.notify.sheetSub')}</p>
                </div>
                <button
                  type="button"
                  className="teacher-notify-sheet-close"
                  onClick={() => setPanelOpen(false)}
                  aria-label={t('common.close')}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {optionsLoading ? <Loader /> : null}

              <form className="teacher-notify-form" onSubmit={handleSubmit}>
                <div className="teacher-notify-sheet-body">
                  <div className="teacher-notify-field">
                    <label className="teacher-notify-label" htmlFor="teacher-notify-target">{t('teacher.notify.targetLabel')}</label>
                    <select
                      id="teacher-notify-target"
                      className="teacher-notify-input"
                      value={targetType}
                      onChange={(event) => {
                        setTargetType(event.target.value);
                        setStudentId('');
                        setBatchId('');
                      }}
                      required
                    >
                      <option value="student">{t('teacher.notify.studentLabel')}</option>
                      <option value="batch">{t('teacher.notify.batchLabel')}</option>
                    </select>
                  </div>

                  {targetType === 'student' ? (
                    <div className="teacher-notify-field">
                      <label className="teacher-notify-label" htmlFor="teacher-notify-student">{t('teacher.notify.studentLabel')}</label>
                      <select
                        id="teacher-notify-student"
                        className="teacher-notify-input"
                        value={studentId}
                        onChange={(event) => setStudentId(event.target.value)}
                        required
                      >
                        <option value="">{t('teacher.notify.selectStudent')}</option>
                        {students.map((student) => (
                          <option key={student.id} value={student.id}>
                            {student.name}{student.batchName ? ` - ${student.batchName}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  {targetType === 'batch' ? (
                    <div className="teacher-notify-field">
                      <label className="teacher-notify-label" htmlFor="teacher-notify-batch">{t('teacher.notify.batchLabel')}</label>
                      <select
                        id="teacher-notify-batch"
                        className="teacher-notify-input"
                        value={batchId}
                        onChange={(event) => setBatchId(event.target.value)}
                        required
                      >
                        <option value="">{t('teacher.notify.selectBatch')}</option>
                        {batches.map((batch) => (
                          <option key={batch.id} value={batch.id}>
                            {batch.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div className="teacher-notify-field">
                    <label className="teacher-notify-label" htmlFor="teacher-notify-title">{t('teacher.notify.titleLabel')}</label>
                    <input
                      id="teacher-notify-title"
                      className="teacher-notify-input"
                      type="text"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      required
                      maxLength={100}
                    />
                  </div>

                  <div className="teacher-notify-field">
                    <label className="teacher-notify-label" htmlFor="teacher-notify-message">{t('teacher.notify.messageLabel')}</label>
                    <textarea
                      id="teacher-notify-message"
                      className="teacher-notify-input teacher-notify-input--textarea"
                      rows={5}
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      required
                      maxLength={1000}
                    />
                  </div>
                </div>

                <div className="teacher-notify-form-actions">
                  <Button type="submit" variant="primary" className="teacher-notify-submit" disabled={sending}>
                    {sending ? t('common.sending') : t('common.send')}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { TeacherNotify };
export default TeacherNotify;
