import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import {
  getTeachers,
  getTeachersSummary,
  createTeacher,
  listActiveBatches,
} from '../../services/adminService';
import { normalizeText, matchesQuery } from '../../utils/normalizeText';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminTeachers.css';

// ADMIN-TEACHERS – status filter chips (accountStatus ke hisaab se)
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
];

// ADMIN-TEACHERS – create form ke teaching modes (server enum: group | one_to_one)
const MODE_OPTIONS = [
  { value: 'group', label: 'Group' },
  { value: 'one_to_one', label: '1-to-1' },
];

// STEP CARDS-SEARCH – accountStatus -> PortalCard status tone
const TEACHER_STATUS_TONE = {
  active: 'ok',
  suspended: 'warn',
  deactivated: 'danger',
};

// Hardcoded day labels (0 = Sunday ... 6 = Saturday) – matches Batch.schedule.daysOfWeek
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const formatDays = (daysOfWeek = []) => {
  if (!daysOfWeek || daysOfWeek.length === 0) return '';
  return [...daysOfWeek].sort((a, b) => a - b).map((day) => DAY_LABELS[day] || '?').join(', ');
};

const formatSchedule = (schedule) => {
  if (!schedule) return '';
  const parts = [];
  const days = formatDays(schedule.daysOfWeek);
  if (days) parts.push(days);
  if (schedule.startTime && schedule.endTime) parts.push(`${schedule.startTime} – ${schedule.endTime}`);
  if (schedule.timezone) parts.push(schedule.timezone);
  return parts.join(' · ');
};

// getTeachers (status/email/phone) + getTeachersSummary (batch counts) ko NAAM se merge.
// Summary sirf active teachers deti hai; list khali/fail ho to sirf summary.
const toTeacher = (item, summaryEntry) => ({
  id: String(item._id ?? item.id ?? ''),
  name: item.name || '—',
  email: item.email || '',
  phone: item.phone || '',
  accountStatus: item.accountStatus || 'active',
  specialization: item.specialization || item.teacherProfile?.specialization || '',
  batchCount: summaryEntry?.batchCount ?? 0,
  groupCount: summaryEntry?.groupCount ?? 0,
  oneToOneCount: summaryEntry?.oneToOneCount ?? 0,
  batches: summaryEntry?.batches || [],
});

const mergeTeachers = (list, summary) => {
  if (!list || list.length === 0) {
    return (summary || []).map((entry) => toTeacher(entry, entry));
  }

  const summaryByName = new Map();
  (summary || []).forEach((entry) => {
    summaryByName.set(normalizeText(entry.name || ''), entry);
  });

  return list.map((item) => toTeacher(item, summaryByName.get(normalizeText(item.name || ''))));
};

const AdminTeachers = () => {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // ADMIN-TEACHERS – search + status filter
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  // ADMIN-TEACHERS – detail panel (mobile sheet / laptop side panel) + create panel
  const [selectedId, setSelectedId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [batchDetails, setBatchDetails] = useState(null); // null = abhi fetch nahi hua

  // Create form (purane state names + specialization/teaching modes)
  const [teacherName, setTeacherName] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherEmailError, setTeacherEmailError] = useState('');
  const [teacherEmailSuggestion, setTeacherEmailSuggestion] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherSpecialization, setTeacherSpecialization] = useState('');
  const [teachingModes, setTeachingModes] = useState([]);
  const [submitLoading, setSubmitLoading] = useState(false);

  const loadTeachers = useCallback(async (isCancelled = () => false) => {
    setLoading(true);
    setError(null);

    // Do existing calls; ek fail ho to doosre ke saath bhi data dikhao (merge fallback)
    const [listResult, summaryResult] = await Promise.allSettled([
      getTeachers(),
      getTeachersSummary(),
    ]);

    if (listResult.status === 'rejected' && summaryResult.status === 'rejected') {
      if (!isCancelled()) {
        setTeachers([]);
        setError(listResult.reason);
        setLoading(false);
      }
      return;
    }

    const list = listResult.status === 'fulfilled' ? listResult.value?.data || [] : [];
    const summary = summaryResult.status === 'fulfilled' ? summaryResult.value?.data || [] : [];

    if (!isCancelled()) {
      setTeachers(mergeTeachers(list, summary));
      const failed =
        listResult.status === 'rejected'
          ? listResult
          : summaryResult.status === 'rejected'
            ? summaryResult
            : null;
      setError(failed ? failed.reason : null);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    loadTeachers(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [loadTeachers]);

  // Detail ke batches: level + schedule existing /admin/batches call se (lazy, ek hi baar)
  useEffect(() => {
    if (!selectedId || batchDetails !== null) return undefined;

    let cancelled = false;
    listActiveBatches()
      .then((response) => {
        if (cancelled) return;
        const map = {};
        (response?.data || []).forEach((batch) => {
          map[batch.id] = { levelName: batch.levelName, schedule: batch.schedule };
        });
        setBatchDetails(map);
      })
      .catch(() => {
        if (!cancelled) setBatchDetails({}); // fail → level/schedule "—" dikhega, page nahi tootega
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, batchDetails]);

  const closePanel = useCallback(() => {
    setCreateOpen(false);
    setSelectedId(null);
  }, []);

  const panelOpen = createOpen || Boolean(selectedId);

  // Esc se panel/sheet band
  useEffect(() => {
    if (!panelOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [panelOpen, closePanel]);

  const openCreate = () => {
    setSelectedId(null);
    setSuccess(null);
    setError(null);
    setCreateOpen(true);
  };

  const openDetail = (teacherId) => {
    setCreateOpen(false);
    setSelectedId(teacherId);
  };

  // ---------- Filters (normalizeText, case-insensitive) ----------

  const counts = useMemo(
    () => ({
      all: teachers.length,
      active: teachers.filter((teacher) => teacher.accountStatus === 'active').length,
      inactive: teachers.filter((teacher) => teacher.accountStatus !== 'active').length,
    }),
    [teachers]
  );

  const visibleTeachers = useMemo(() => {
    return teachers.filter((teacher) => {
      const statusMatch =
        filter === 'all' ||
        (filter === 'active'
          ? teacher.accountStatus === 'active'
          : teacher.accountStatus !== 'active');
      if (!statusMatch) return false;
      // STEP CARDS-SEARCH – matchesQuery (normalizeText) se unified search
      return matchesQuery(teacher.name, query);
    });
  }, [teachers, filter, query]);

  const selectedTeacher = useMemo(
    () => teachers.find((teacher) => teacher.id === selectedId) || null,
    [teachers, selectedId]
  );

  // ---------- Create teacher (validation wahi, EMAIL-S2 suggestion) ----------

  const handleAcceptEmailSuggestion = () => {
    setTeacherEmail(teacherEmailSuggestion);
    setTeacherEmailError('');
    setTeacherEmailSuggestion('');
  };

  const toggleTeachingMode = (value) => {
    setTeachingModes((prev) =>
      prev.includes(value) ? prev.filter((mode) => mode !== value) : [...prev, value]
    );
  };

  const handleCreateTeacher = async (event) => {
    event.preventDefault();
    if (!teacherName.trim() || !teacherEmail.trim()) {
      setError({ message: 'Teacher name and email are required' });
      return;
    }
    const invalidEmail = emailValidationError(teacherEmail);
    if (invalidEmail) {
      setTeacherEmailError(invalidEmail);
      setTeacherEmailSuggestion(emailTypoSuggestion(teacherEmail) || '');
      return;
    }
    setTeacherEmailError('');
    setTeacherEmailSuggestion('');
    setSubmitLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await createTeacher({
        name: teacherName.trim(),
        email: teacherEmail.trim(),
        phone: teacherPhone.trim(),
        specialization: teacherSpecialization.trim(),
        teachingModes,
      });
      setTeacherName('');
      setTeacherEmail('');
      setTeacherEmailError('');
      setTeacherEmailSuggestion('');
      setTeacherPhone('');
      setTeacherSpecialization('');
      setTeachingModes([]);
      setSuccess(`Teacher "${teacherName.trim()}" created`);
      setCreateOpen(false);
      setSelectedId(null);
      // Naya teacher upar dikhe: filter/search reset karke list reload
      setFilter('all');
      setQuery('');
      await loadTeachers();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitLoading(false);
    }
  };

  // ---------- Detail (profile + batches) ----------

  const renderBatch = (batch) => {
    const detail = batchDetails?.[batch.id];
    const scheduleText = formatSchedule(detail?.schedule);
    return (
      <li key={batch.id} className="admin-teachers-batch">
        <span className="admin-teachers-batch-name">{batch.name}</span>
        <span className="admin-teachers-batch-meta">
          <span className="admin-teachers-batch-level">{detail?.levelName || '—'}</span>
          <span className="admin-teachers-batch-schedule">{scheduleText || '—'}</span>
        </span>
      </li>
    );
  };

  const renderDetail = () => {
    if (!selectedTeacher) {
      return (
        <p className="admin-teachers-hint">
          Details dekhne ke liye list se koi teacher chunein.
        </p>
      );
    }

    const groupBatches = selectedTeacher.batches.filter((batch) => batch.classMode === 'group');
    const oneToOneBatches = selectedTeacher.batches.filter(
      (batch) => batch.classMode !== 'group'
    );

    return (
      <div className="admin-teachers-detail">
        <div className="admin-teachers-profile">
          <p className="admin-teachers-profile-name">{selectedTeacher.name}</p>
          <p className="admin-teachers-profile-text">
            Specialization: {selectedTeacher.specialization || '—'}
          </p>
          <p className="admin-teachers-profile-text">
            Status:{' '}
            <span
              className={`admin-teachers-status admin-teachers-status-${selectedTeacher.accountStatus}`}
            >
              {selectedTeacher.accountStatus}
            </span>
          </p>
          {/* Email/phone sirf is detail mein (list card par kabhi nahi) */}
          <p className="admin-teachers-profile-text">Email: {selectedTeacher.email || '—'}</p>
          <p className="admin-teachers-profile-text">Phone: {selectedTeacher.phone || '—'}</p>
        </div>

        <h3 className="admin-teachers-section-title">Batches</h3>

        {batchDetails === null ? <Loader /> : null}

        {batchDetails !== null && selectedTeacher.batches.length === 0 ? (
          <p className="admin-teachers-empty">Is teacher ka koi batch nahi</p>
        ) : null}

        {groupBatches.length > 0 ? (
          <div className="admin-teachers-batch-group">
            <p className="admin-teachers-section-sub">Group ({groupBatches.length})</p>
            <ul className="admin-teachers-batches">{groupBatches.map(renderBatch)}</ul>
          </div>
        ) : null}

        {oneToOneBatches.length > 0 ? (
          <div className="admin-teachers-batch-group">
            <p className="admin-teachers-section-sub">1-to-1 ({oneToOneBatches.length})</p>
            <ul className="admin-teachers-batches">{oneToOneBatches.map(renderBatch)}</ul>
          </div>
        ) : null}
      </div>
    );
  };

  const renderCreateForm = () => (
    <form className="admin-teachers-form" onSubmit={handleCreateTeacher} noValidate>
      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-name">
          Name
        </label>
        <input
          id="admin-teacher-name"
          className="admin-teachers-input"
          type="text"
          value={teacherName}
          onChange={(event) => setTeacherName(event.target.value)}
          placeholder="Teacher name"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-email">
          Email
        </label>
        <input
          id="admin-teacher-email"
          className="admin-teachers-input"
          type="email"
          value={teacherEmail}
          onChange={(event) => {
            setTeacherEmail(event.target.value);
            setTeacherEmailError('');
            setTeacherEmailSuggestion('');
          }}
          placeholder="teacher@example.com"
          autoComplete="email"
          aria-invalid={Boolean(teacherEmailError)}
        />
        <EmailFieldError
          error={teacherEmailError}
          suggestion={teacherEmailSuggestion}
          onAccept={handleAcceptEmailSuggestion}
          className="admin-teachers-form-error"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-phone">
          Phone
        </label>
        <input
          id="admin-teacher-phone"
          className="admin-teachers-input"
          type="text"
          value={teacherPhone}
          onChange={(event) => setTeacherPhone(event.target.value)}
          placeholder="Phone number"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-specialization">
          Specialization
        </label>
        <input
          id="admin-teacher-specialization"
          className="admin-teachers-input"
          type="text"
          value={teacherSpecialization}
          onChange={(event) => setTeacherSpecialization(event.target.value)}
          placeholder="e.g. Quran, Grammar"
        />
      </div>

      <div className="admin-teachers-field">
        <span className="admin-teachers-label" id="admin-teacher-modes-label">
          Teaching modes
        </span>
        <div className="admin-teachers-modes" role="group" aria-labelledby="admin-teacher-modes-label">
          {MODE_OPTIONS.map((mode) => {
            const isOn = teachingModes.includes(mode.value);
            return (
              <label
                key={mode.value}
                className={`admin-teachers-mode${isOn ? ' is-on' : ''}`}
              >
                <input
                  className="admin-teachers-mode-input"
                  type="checkbox"
                  checked={isOn}
                  onChange={() => toggleTeachingMode(mode.value)}
                />
                {mode.label}
              </label>
            );
          })}
        </div>
      </div>

      <Button
        type="submit"
        variant="primary"
        className="admin-teachers-submit"
        disabled={submitLoading}
      >
        {submitLoading ? 'Creating...' : 'Create Teacher'}
      </Button>
    </form>
  );

  const panelTitle = createOpen
    ? 'Create teacher'
    : selectedTeacher
      ? selectedTeacher.name
      : 'Teacher details';

  return (
    <section className="admin-teachers">
      <div className="admin-teachers-container">
        <header className="admin-teachers-head">
          <h1 className="admin-teachers-title">Teachers</h1>
          <Button variant="primary" className="admin-teachers-create" onClick={openCreate}>
            + Create
          </Button>
        </header>

        {error ? (
          <Banner type="error">
            {error?.message || 'We could not load teachers. Please try again.'}
          </Banner>
        ) : null}
        {success ? <Banner type="success">{success}</Banner> : null}

        <div className="admin-teachers-grid">
          {/* ---------- Left: search + filters + cards ---------- */}
          <div className="admin-teachers-list-col glass-card">
            <div className="admin-teachers-tools">
              <div className="admin-teachers-chips" role="group" aria-label="Filter teachers">
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`admin-teachers-chip${filter === item.key ? ' is-active' : ''}`}
                    aria-pressed={filter === item.key}
                    onClick={() => setFilter(item.key)}
                  >
                    {item.label} ({counts[item.key]})
                  </button>
                ))}
              </div>

              <ListSearch
                id="admin-teachers-search"
                value={query}
                onChange={setQuery}
                placeholder="Search by name"
                ariaLabel="Search teachers by name"
              />
            </div>

            {loading ? <Loader /> : null}

            {!loading && visibleTeachers.length === 0 ? (
              <p className="admin-teachers-empty">
                {teachers.length === 0 ? 'No teachers found' : 'No teachers match this filter'}
              </p>
            ) : null}

            {!loading && visibleTeachers.length > 0 ? (
              <div className="admin-teachers-list">
                {visibleTeachers.map((teacher) => (
                  <PortalCard
                    key={teacher.id}
                    title={teacher.name}
                    status={teacher.accountStatus}
                    tone={TEACHER_STATUS_TONE[teacher.accountStatus] || 'muted'}
                    chips={[
                      `Batches: ${teacher.batchCount}`,
                      `Group: ${teacher.groupCount}`,
                      `1-to-1: ${teacher.oneToOneCount}`,
                    ]}
                    onClick={() => openDetail(teacher.id)}
                    selected={selectedId === teacher.id}
                    aria-label={`Open ${teacher.name}`}
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* ---------- Right: detail/create panel (laptop) / sheet (mobile) ---------- */}
          <div className={`admin-teachers-panel${panelOpen ? ' is-open' : ''}`}>
            <button
              className="admin-teachers-panel-backdrop"
              type="button"
              aria-label="Close panel"
              onClick={closePanel}
            />
            <div className="admin-teachers-panel-card glass-card">
              <div className="admin-teachers-panel-head">
                <h2 className="admin-teachers-panel-title">{panelTitle}</h2>
                <button
                  className="admin-teachers-panel-close"
                  type="button"
                  aria-label="Close"
                  onClick={closePanel}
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

              {createOpen ? renderCreateForm() : renderDetail()}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export { AdminTeachers };
