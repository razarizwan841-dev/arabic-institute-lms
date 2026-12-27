import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { matchesQuery } from '../../utils/normalizeText';
import { getStudents, updateStudent, toggleStudentLock } from '../../services/adminService';
import { useTranslate } from '../../hooks/useTranslate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminStudents.css';

const MailIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 6h16v12H4z" />
    <path d="m22 7-9.4 6.5a1 1 0 0 1-1.2 0L2 7" />
  </svg>
);

const BookIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
  </svg>
);

const LockIcon = ({ locked }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    {locked ? <path d="M8 11V7a4 4 0 1 1 8 0v4" /> : <path d="M8 11V7a4 4 0 0 1 7.7-1.5" />}
  </svg>
);

// REVIEW: admin students portal strings use t() keys; verify Urdu/Arabic with a native speaker.
const statusLabel = (status, t) => {
  if (!status) return t('portal.common.unknown');
  const key = `portal.common.${status}`;
  const translated = t(key);
  return translated === key ? String(status).charAt(0).toUpperCase() + String(status).slice(1) : translated;
};

const AdminStudents = () => {
  const t = useTranslate();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [levelDrafts, setLevelDrafts] = useState({});
  const [levelSavingId, setLevelSavingId] = useState(null);
  const [lockLoadingId, setLockLoadingId] = useState(null);

  // STEP CARDS-SEARCH — search (naam / email / requested level)
  const [query, setQuery] = useState('');

  // STUD-FIX2 — loadStudents ab component scope mein (handleConfirmLevel / handleToggleLock
  // isay call karte hain). isCancelled mount-par wale caller se aata hai; doosre callers
  // (Save / Lock) default guard ke saath foran state set karte hain.
  const loadStudents = useCallback(async (isCancelled = () => false) => {
    setLoading(true);
    setError(null);
    try {
      const response = await getStudents();
      if (!isCancelled()) {
        setStudents(response?.data || []);
      }
    } catch (err) {
      if (!isCancelled()) {
        setError(err);
      }
    } finally {
      if (!isCancelled()) {
        setLoading(false);
      }
    }
  }, []);

  // Mount par ek hi baar; unmount ke baad state set na ho (cancelled flag)
  useEffect(() => {
    let cancelled = false;

    loadStudents(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [loadStudents]);

  const handleConfirmLevel = async (student) => {
    const value = levelDrafts[student._id] ?? student.requestedLevel;
    setLevelSavingId(student._id);
    setError(null);
    try {
      await updateStudent(student._id, { confirmedLevel: Number(value) });
      await loadStudents();
    } catch (err) {
      setError(err);
    } finally {
      setLevelSavingId(null);
    }
  };

  const handleToggleLock = async (student) => {
    setLockLoadingId(student._id);
    setError(null);
    try {
      await toggleStudentLock(student._id, { isLocked: !student.isLocked });
      await loadStudents();
    } catch (err) {
      setError(err);
    } finally {
      setLockLoadingId(null);
    }
  };

  // STEP CARDS-SEARCH — search filter (client-side, matchesQuery/normalizeText)
  const visibleStudents = useMemo(() => students.filter((student) => (
    matchesQuery(
      `${student?.name || ''} ${student?.email || ''} ${student?.requestedLevel || ''}`,
      query,
    )
  )), [students, query]);

  return (
    <section className="admin-students">
      <div className="admin-students-container">
        <div className="glass-card admin-students-card">
          <h1 className="admin-students-title">{t('term.students')}</h1>

          {!loading && students.length > 0 ? (
            <ListSearch
              id="admin-students-search"
              value={query}
              onChange={setQuery}
              placeholder={t('admin.students.searchPlaceholder')}
              ariaLabel={t('admin.students.searchAria')}
            />
          ) : null}

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('admin.students.loadError')}</Banner>
          ) : null}

          {!loading && !error && students.length === 0 ? (
            <p className="admin-students-empty">{t('admin.students.empty')}</p>
          ) : null}

          {!loading && !error && students.length > 0 && visibleStudents.length === 0 ? (
            <p className="admin-students-empty">
              {t('admin.students.noMatch', { query: query.trim() })}
            </p>
          ) : null}

          {!loading && !error && visibleStudents.length > 0 ? (
            <div className="admin-students-list">
              {visibleStudents.map((student) => {
                const name = student?.name || '-';
                const initial = (name.trim().charAt(0) || '?').toUpperCase();
                const status = student?.accountStatus || 'unknown';
                const levelValue = levelDrafts[student._id] ?? student.requestedLevel;
                return (
                  <article key={student._id} className="admin-student-card">
                    <div className="admin-student-card-head">
                      <div className="admin-student-card-identity">
                        <span className="admin-student-card-avatar" aria-hidden="true">{initial}</span>
                        <p className="admin-student-card-name" title={name}>{name}</p>
                      </div>
                      <span className={`admin-student-card-pill is-${status}`}>
                        {statusLabel(status, t)}
                      </span>
                    </div>

                    <div className="admin-student-card-chips">
                      <span className="admin-student-card-chip" title={student?.email || ''}>
                        <span className="admin-student-card-chip-icon"><MailIcon /></span>
                        <span className="admin-student-card-chip-text">{student?.email || '-'}</span>
                      </span>
                      <span className="admin-student-card-chip">
                        <span className="admin-student-card-chip-icon"><BookIcon /></span>
                        <span className="admin-student-card-chip-text">{t('admin.students.requestedLevel', { level: student?.requestedLevel ?? '-' })}</span>
                      </span>
                      <span className="admin-student-card-chip">
                        <span className="admin-student-card-chip-icon"><LockIcon locked={Boolean(student?.isLocked)} /></span>
                        <span className="admin-student-card-chip-text">{t('admin.students.locked', { value: student?.isLocked ? t('portal.common.yes') : t('portal.common.no') })}</span>
                      </span>
                    </div>

                    <div className="admin-student-card-divider" />

                    <div className="admin-student-card-level-row">
                      <label className="admin-student-card-level-label" htmlFor={`admin-student-level-${student._id}`}>
                        {t('admin.students.confirmLevel')}
                      </label>
                      <select
                        id={`admin-student-level-${student._id}`}
                        className="admin-student-card-select"
                        value={levelValue}
                        onChange={(event) => setLevelDrafts({ ...levelDrafts, [student._id]: event.target.value })}
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((level) => (
                          <option key={level} value={level}>
                            {level}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="admin-student-card-divider" />

                    <div className="admin-student-card-footer">
                      <Button
                        variant="secondary"
                        className={`admin-student-card-btn admin-student-card-btn-lock${student?.isLocked ? ' is-unlock' : ''}`}
                        disabled={lockLoadingId === student._id}
                        onClick={() => handleToggleLock(student)}
                      >
                        {lockLoadingId === student._id ? t('portal.common.updating') : student.isLocked ? t('admin.students.unlock') : t('admin.students.lock')}
                      </Button>
                      <Button
                        variant="primary"
                        className="admin-student-card-btn admin-student-card-btn-save"
                        disabled={levelSavingId === student._id}
                        onClick={() => handleConfirmLevel(student)}
                      >
                        {levelSavingId === student._id ? t('portal.common.saving') : t('portal.common.save')}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminStudents };
