import { useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
// PortalCard removed: batches use custom .admin-batch-card
import { matchesQuery } from '../../utils/normalizeText';
import { formatTime12 } from '../../utils/formatTime';
import { StudentPicker } from '../../components/common/StudentPicker';
import { useTranslate } from '../../hooks/useTranslate';
import { weekdayLabel } from '../../utils/weekdayLabel';
import {
  listActiveBatches,
  listTeacherOptions,
  listStudentOptions,
  listLevels,
  createBatch,
} from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import { BatchEditSheet } from './BatchEditSheet';
import './AdminBatches.css';

// REVIEW: admin batches portal strings use t() keys; verify Urdu/Arabic with a native speaker.

// Hardcoded day labels (0 = Sunday ... 6 = Saturday) â€“ matches Batch.schedule.daysOfWeek

const getLocale = (lang) => (lang === 'ur' ? 'ur-PK' : lang === 'ar' ? 'ar-SA' : 'en-US');

const TIMEZONES = ['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'UTC'];

const statusLabel = (status, t) => {
  if (!status) return t('portal.common.unknown');
  const key = 'portal.common.' + status;
  const translated = t(key);
  return translated === key ? String(status).charAt(0).toUpperCase() + String(status).slice(1) : translated;
};

const TicketIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z" />
    <path d="M9 8h.01M9 12h.01M9 16h.01" />
  </svg>
);

const BookIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
  </svg>
);

const PeopleIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 3" />
  </svg>
);

const toMinutes = (value) => {
  if (!value || !value.includes(':')) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
};

const formatDateOnly = (value, lang = 'en') => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(getLocale(lang), { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
};

const formatDays = (daysOfWeek = [], lang = 'en', style = 'short') => {
  if (daysOfWeek.length === 0) return '-';
  return [...daysOfWeek]
    .sort((a, b) => a - b)
    .map((day) => weekdayLabel(day, lang, style) || '?')
    .join(', ');
};

const AdminBatches = () => {
  const { t, lang } = useTranslate();
  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [studentOptions, setStudentOptions] = useState([]);
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // STEP BATCHES-CREATE-SHEET â€“ create form ab sheet (mobile) / side panel (laptop) mein
  const [createOpen, setCreateOpen] = useState(false);

  // STEP BATCH-EDIT-SHEET â€“ edit sheet (card tap / Edit button), purane /admin/batches/:id/edit ki jagah
  const [editingId, setEditingId] = useState(null);
  const [editWarnings, setEditWarnings] = useState([]);

  // STEP CARDS-SEARCH â€“ search (name / level / mode / status)
  const [query, setQuery] = useState('');

  // BCRUD-C1 â€“ create batch form (list page par create + summary; edit /admin/batches/:id/edit par)
  const [createName, setCreateName] = useState('');
  const [createLevelId, setCreateLevelId] = useState('');
  const [createTeacherId, setCreateTeacherId] = useState('');
  const [createStudents, setCreateStudents] = useState([]);
  const [createClassMode, setCreateClassMode] = useState('group');
  const [createDays, setCreateDays] = useState([]);
  const [createStartTime, setCreateStartTime] = useState('18:00');
  const [createEndTime, setCreateEndTime] = useState('19:00');
  const [createTimezone, setCreateTimezone] = useState('Asia/Karachi');
  const [creating, setCreating] = useState(false);
  // BCRUD-C1 â€“ overlap warnings from the create call (STUDENT_OVERLAP / OVERLAP)
  const [createWarnings, setCreateWarnings] = useState([]);
  const [createErrors, setCreateErrors] = useState({});

  // pinId: create ke baad naya batch list ke UPAR (client-side reorder, koi server change nahi)
  // silent: edit sheet ke mutations ke baad refresh bina list flash ke
  const loadData = async (pinId, { silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [batchesRes, teachersRes, studentsRes, levelsRes] = await Promise.all([
        listActiveBatches(),
        listTeacherOptions(),
        listStudentOptions(),
        listLevels(),
      ]);
      let data = batchesRes?.data || [];
      if (pinId) {
        const index = data.findIndex((batch) => String(batch.id || batch._id) === String(pinId));
        if (index > 0) {
          const [pinned] = data.splice(index, 1);
          data = [pinned, ...data];
        }
      }
      setBatches(data);
      setTeachers(teachersRes?.data || []);
      setStudentOptions(studentsRes?.data || []);
      setLevels(levelsRes?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // STEP CARDS-SEARCH â€“ search filter (client-side, matchesQuery/normalizeText)
  const visibleBatches = useMemo(() => batches.filter((batch) => matchesQuery(
    `${batch.name || ''} ${batch.levelName || ''} ${batch.classMode || ''} ${batch.status || ''}`,
    query,
  )), [batches, query]);

  // BCRUD-C1 â€“ toggle a day in the create form's schedule
  const toggleCreateDay = (day) => {
    setCreateDays((prev) => (prev.includes(day) ? prev.filter((value) => value !== day) : [...prev, day]));
    setCreateErrors((prev) => ({ ...prev, daysOfWeek: undefined }));
  };

  const resetCreateForm = () => {
    setCreateName('');
    setCreateLevelId('');
    setCreateTeacherId('');
    setCreateStudents([]);
    setCreateClassMode('group');
    setCreateDays([]);
    setCreateStartTime('18:00');
    setCreateEndTime('19:00');
    setCreateTimezone('Asia/Karachi');
    setCreateErrors({});
  };

  const openCreate = () => {
    resetCreateForm();
    setCreateWarnings([]);
    setEditWarnings([]);
    setSuccess(null);
    setError(null);
    setEditingId(null);
    setCreateOpen(true);
  };

  const closeCreate = () => {
    setCreateOpen(false);
    resetCreateForm();
  };

  // STEP BATCH-EDIT-SHEET â€“ card tap / Edit button par edit sheet
  const openEdit = (batchId) => {
    setCreateOpen(false);
    setEditWarnings([]);
    setSuccess(null);
    setError(null);
    setEditingId(batchId);
  };

  const closeEdit = () => setEditingId(null);

  // Edit sheet se save hua â†’ success + overlap warnings list par, list refresh
  const handleEditSaved = async ({ warnings = [] } = {}) => {
    setEditWarnings(warnings);
    setSuccess(t('admin.batches.saveSuccess'));
    await loadData();
  };

  // Cancel class / substitution ke baad list bina flash ke refresh
  const handleEditChanged = async () => {
    await loadData(null, { silent: true });
  };

  // Koi bhi sheet khuli ho to list-level banners peeche chhup jate hain
  const anyPanelOpen = createOpen || Boolean(editingId);

  // Esc se sheet/panel band
  useEffect(() => {
    if (!createOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeCreate();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createOpen]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setCreateWarnings([]);

    // Client-side validation (server also validates; this gives instant feedback)
    const errors = {};
    if (!createLevelId) errors.levelId = t('admin.batches.errLevelRequired');
    if (!createTeacherId) errors.teacherId = t('admin.batches.errTeacherRequired');
    if (createClassMode !== 'one_to_one' && !createName.trim()) {
      errors.name = t('admin.batches.errNameRequired');
    }
    if (createClassMode === 'one_to_one' && createStudents.length !== 1) {
      errors.students = t('admin.batches.errOneStudent');
    }
    // BATCH-MIN2 â€“ group batch mein kam az kam 2 students
    if (createClassMode !== 'one_to_one' && createStudents.length < 2) {
      errors.students = t('admin.batches.errMinTwoStudents');
    }
    if (createDays.length === 0) errors.daysOfWeek = t('admin.batches.errDaysRequired');
    const start = toMinutes(createStartTime);
    const end = toMinutes(createEndTime);
    if (start === null || end === null) {
      errors.startTime = t('admin.batches.errTimeRequired');
    } else if (end <= start) {
      errors.endTime = t('admin.batches.errEndAfterStart');
    }
    setCreateErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setCreating(true);
    try {
      const res = await createBatch({
        name: createName.trim(),
        levelId: createLevelId,
        teacherId: createTeacherId,
        students: createStudents,
        classMode: createClassMode,
        schedule: {
          daysOfWeek: [...createDays].sort((a, b) => a - b),
          startTime: createStartTime,
          endTime: createEndTime,
          timezone: createTimezone,
        },
      });
      setCreateWarnings(Array.isArray(res?.warnings) ? res.warnings : []);
      setSuccess(t('admin.batches.createSuccess'));
      resetCreateForm();
      setCreateOpen(false);
      // Create ke baad list upar: naya id top par pin (search/filter state nahi chhti)
      await loadData(res?.data?.id || res?.data?._id || null);
    } catch (err) {
      const details = {};
      (err?.details || []).forEach((detail) => {
        if (detail?.field) details[detail.field] = detail.message;
      });
      setCreateErrors(details);
      setError(err);
    } finally {
      setCreating(false);
    }
  };

  const renderWarnings = () =>
    createWarnings.length > 0 ? (
      <Banner type="warning">
        <ul className="admin-batches-warnings">
          {createWarnings.map((warning, index) => (
            <li key={`${warning.code}-${warning.batchId}-${index}`}>
              {warning.message}
            </li>
          ))}
        </ul>
      </Banner>
    ) : null;

  return (
    <section className="admin-batches">
      <div className="admin-batches-container">
        <header className="admin-batches-head">
          <h1 className="admin-batches-title">{t('admin.batches.title')}</h1>
          <Button variant="primary" className="admin-batches-create" onClick={openCreate}>
            {t('admin.batches.createCta')}
          </Button>
        </header>

        {/* List-level banners (sheet band hone par yahan dikhte hain) */}
        {!anyPanelOpen && error ? (
          <Banner type="error">{error?.message || t('portal.common.errorGeneric')}</Banner>
        ) : null}

        {!anyPanelOpen && success ? <Banner type="success">{success}</Banner> : null}

        {!anyPanelOpen ? renderWarnings() : null}

        {/* Edit sheet ke overlap warnings (save ke baad sheet band ho chuki hoti hai) */}
        {!anyPanelOpen && editWarnings.length > 0 ? (
          <Banner type="warning">
            <ul className="admin-batches-warnings">
              {editWarnings.map((warning, index) => (
                <li key={`${warning.code}-${warning.batchId}-${index}`}>
                  {warning.message}
                </li>
              ))}
            </ul>
          </Banner>
        ) : null}

        <div
          className={`admin-batches-grid${anyPanelOpen ? ' is-panel-open' : ''}`}
        >
          {/* ---------- Left: batch list (search + PortalCard) ---------- */}
          <div className="admin-batches-list-col glass-card">
            {loading ? <Loader /> : null}

            {!loading && batches.length > 0 ? (
              <ListSearch
                id="admin-batches-search"
                value={query}
                onChange={setQuery}
                placeholder={t('admin.batches.searchPlaceholder')}
                ariaLabel={t('admin.batches.searchAria')}
              />
            ) : null}

            {!loading && batches.length === 0 ? (
              <p className="admin-batches-empty">{t('admin.batches.empty')}</p>
            ) : null}

            {!loading && batches.length > 0 && visibleBatches.length === 0 ? (
              <p className="admin-batches-empty">
                {t('admin.batches.noMatch', { query: query.trim() })}
              </p>
            ) : null}

            {!loading && visibleBatches.length > 0 ? (
              <div className="admin-batches-list">
                {visibleBatches.map((batch) => {
                  const days = formatDays(batch.schedule?.daysOfWeek, lang);
                  const timeRange = batch.schedule
                    ? `${formatTime12(batch.schedule.startTime)} - ${formatTime12(batch.schedule.endTime)}`
                    : '?';
                  const timezone = batch.schedule?.timezone || '?';
                  const status = batch.status || 'unknown';
                  return (
                    <article
                      key={batch.id}
                      className="admin-batch-card"
                      role="button"
                      tabIndex={0}
                      aria-label={t('admin.batches.editAria', { name: batch.name || t('admin.batchEdit.title') })}
                      onClick={() => openEdit(batch.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          openEdit(batch.id);
                        }
                      }}
                    >
                      <div className="admin-batch-card-head">
                        <div className="admin-batch-card-title-wrap">
                          <span className="admin-batch-card-title-icon" aria-hidden="true"><TicketIcon /></span>
                          <p className="admin-batch-card-name" title={batch.name || ''}>{batch.name || '?'}</p>
                        </div>
                        <span className={`admin-batch-card-pill is-${status}`}>
                          <span className="admin-batch-card-pill-dot" aria-hidden="true" />
                          {statusLabel(status, t)}
                        </span>
                      </div>

                      <div className="admin-batch-card-chips">
                        <span className="admin-batch-card-chip is-level">
                          <span className="admin-batch-card-chip-icon" aria-hidden="true"><BookIcon /></span>
                          <span className="admin-batch-card-chip-text">{t('admin.batches.levelLabel', { level: batch.levelName || '-' })}</span>
                        </span>
                        <span className="admin-batch-card-chip">
                          <span className="admin-batch-card-chip-icon" aria-hidden="true"><PeopleIcon /></span>
                          <span className="admin-batch-card-chip-text">{batch.classMode === 'one_to_one' ? t('admin.batches.modeOneToOne') : t('admin.batches.modeGroup')}</span>
                        </span>
                      </div>

                      <div className="admin-batch-card-schedule">
                        <p className="admin-batch-card-schedule-line">
                          <span className="admin-batch-card-schedule-icon" aria-hidden="true"><CalendarIcon /></span>
                          <span className="admin-batch-card-schedule-text">{days} ? {timeRange}</span>
                        </p>
                        <p className="admin-batch-card-schedule-tz">
                          <span className="admin-batch-card-schedule-tz-icon" aria-hidden="true"><ClockIcon /></span>
                          <span>{timezone}</span>
                        </p>
                      </div>

                      {(batch.cancelledDates || []).length > 0 ? (
                        <div className="admin-batch-card-cancelled">
                          <p className="admin-batch-card-cancelled-label">{t('admin.batches.cancelledSessions')}</p>
                          <div className="admin-batch-card-cancelled-chips">
                            {batch.cancelledDates.map((date) => (
                              <span key={date} className="admin-batch-card-cancelled-chip">
                                {formatDateOnly(date, lang)}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      <div className="admin-batch-card-divider" />

                      <div className="admin-batch-card-footer">
                        <Button
                          variant="primary"
                          className="admin-batch-card-edit-btn"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEdit(batch.id);
                          }}
                        >
                          {t('admin.batches.editBatch')}
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* ---------- Right: create sheet (mobile) / side panel (laptop) ---------- */}
          <div className={`admin-batches-create-panel${createOpen ? ' is-open' : ''}`}>
            <button
              className="admin-batches-create-backdrop"
              type="button"
              aria-label={t('admin.batches.createFormCloseAria')}
              onClick={closeCreate}
            />
            <div className="admin-batches-create-card glass-card">
              <div className="admin-batches-create-head">
                <h2 className="admin-batches-create-title">{t('admin.batches.createTitle')}</h2>
                <button
                  className="admin-batches-create-close"
                  type="button"
                  aria-label={t('portal.common.close')}
                  onClick={closeCreate}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {/* Sheet ke andar error/warning banner (list ke peeche chhup na jaye) */}
              {error ? (
                <Banner type="error">{error?.message || t('portal.common.errorGeneric')}</Banner>
              ) : null}

              {renderWarnings()}

              <form className="admin-batches-form" onSubmit={handleCreate}>
                <div className="admin-batches-field-row">
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-name">{t('admin.batches.nameLabel')}</label>
                    <input
                      id="create-name"
                      className="admin-batches-input"
                      type="text"
                      value={createName}
                      onChange={(event) => {
                        setCreateName(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      placeholder={createClassMode === 'one_to_one' ? t('admin.batches.namePlaceholderOneToOne') : t('admin.batches.namePlaceholderGroup')}
                    />
                    {createErrors.name ? (
                      <p className="admin-batches-field-error">{createErrors.name}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-level">{t('admin.batches.levelField')}</label>
                    <select
                      id="create-level"
                      className="admin-batches-input"
                      value={createLevelId}
                      onChange={(event) => {
                        setCreateLevelId(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, levelId: undefined }));
                      }}
                    >
                      <option value="">{t('admin.batches.selectLevel')}</option>
                      {levels.map((level) => (
                        <option key={level.id} value={level.id}>
                          {`Level ${level.number} - ${level.name}`}
                        </option>
                      ))}
                    </select>
                    {createErrors.levelId ? (
                      <p className="admin-batches-field-error">{createErrors.levelId}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-teacher">{t('admin.batches.teacherField')}</label>
                    <select
                      id="create-teacher"
                      className="admin-batches-input"
                      value={createTeacherId}
                      onChange={(event) => {
                        setCreateTeacherId(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, teacherId: undefined }));
                      }}
                    >
                      <option value="">{t('admin.batches.selectTeacher')}</option>
                      {teachers.map((teacher) => (
                        <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                      ))}
                    </select>
                    {createErrors.teacherId ? (
                      <p className="admin-batches-field-error">{createErrors.teacherId}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-class-mode">{t('admin.batches.classModeField')}</label>
                    <select
                      id="create-class-mode"
                      className="admin-batches-input"
                      value={createClassMode}
                      onChange={(event) => {
                        const value = event.target.value;
                        setCreateClassMode(value);
                        // one_to_one par single select â€“ pehle selected student ko hi rakho
                        if (value === 'one_to_one') {
                          setCreateStudents((prev) => prev.slice(0, 1));
                        }
                        setCreateErrors((prev) => ({ ...prev, students: undefined }));
                      }}
                    >
                      <option value="group">{t('admin.batches.modeGroup')}</option>
                      <option value="one_to_one">{t('admin.batches.modeOneToOne')}</option>
                    </select>
                  </div>
                </div>

                <fieldset className="admin-batches-fieldset">
                  <legend className="admin-batches-label">{t('admin.batches.studentsField')}</legend>
                  {/* UX-S2-CREATE-PICKER â€“ searchable picker (1-to-1 single / group multi);
                      wahi createStudents state + create validation */}
                  <StudentPicker
                    id="create-students"
                    mode={createClassMode === 'one_to_one' ? 'single' : 'multi'}
                    options={studentOptions}
                    selected={createStudents}
                    invalid={Boolean(createErrors.students)}
                    onChange={(ids) => {
                      setCreateStudents(ids);
                      setCreateErrors((prev) => ({ ...prev, students: undefined }));
                    }}
                  />
                  {createErrors.students ? (
                    <p className="admin-batches-field-error">{createErrors.students}</p>
                  ) : null}
                </fieldset>

                <fieldset className="admin-batches-fieldset">
                  <legend className="admin-batches-label">{t('admin.batches.daysField')}</legend>
                  <div className="admin-batches-days">
                    {[0, 1, 2, 3, 4, 5, 6].map((index) => (
                      <label key={index} className="admin-batches-day">
                        <input
                          type="checkbox"
                          checked={createDays.includes(index)}
                          onChange={() => toggleCreateDay(index)}
                        />
                        {weekdayLabel(index, lang, 'short')}
                      </label>
                    ))}
                  </div>
                  {createErrors.daysOfWeek ? (
                    <p className="admin-batches-field-error">{createErrors.daysOfWeek}</p>
                  ) : null}
                </fieldset>

                <div className="admin-batches-field-row">
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-start-time">{t('admin.batches.startTime')}</label>
                    <input
                      id="create-start-time"
                      className="admin-batches-input"
                      type="time"
                      value={createStartTime}
                      onChange={(event) => {
                        setCreateStartTime(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, startTime: undefined, endTime: undefined }));
                      }}
                      required
                    />
                    {createErrors.startTime ? (
                      <p className="admin-batches-field-error">{createErrors.startTime}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-end-time">{t('admin.batches.endTime')}</label>
                    <input
                      id="create-end-time"
                      className="admin-batches-input"
                      type="time"
                      value={createEndTime}
                      onChange={(event) => {
                        setCreateEndTime(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, endTime: undefined }));
                      }}
                      required
                    />
                    {createErrors.endTime ? (
                      <p className="admin-batches-field-error">{createErrors.endTime}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-timezone">{t('admin.batches.timezone')}</label>
                    <select
                      id="create-timezone"
                      className="admin-batches-input"
                      value={createTimezone}
                      onChange={(event) => setCreateTimezone(event.target.value)}
                    >
                      {TIMEZONES.map((zone) => (
                        <option key={zone} value={zone}>{zone}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="admin-batches-actions">
                  <Button type="submit" variant="primary" disabled={creating}>
                    {creating ? t('admin.batches.creating') : t('admin.batches.createBatch')}
                  </Button>
                  <Button type="button" variant="ghost" onClick={closeCreate}>
                    {t('portal.common.cancel')}
                  </Button>
                </div>
              </form>
            </div>
          </div>

          {/* STEP BATCH-EDIT-SHEET â€“ edit sheet (mobile: neeche se, laptop: right side panel) */}
          {editingId ? (
            <BatchEditSheet
              batchId={editingId}
              onClose={closeEdit}
              onSaved={handleEditSaved}
              onChanged={handleEditChanged}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminBatches };
export default AdminBatches;

