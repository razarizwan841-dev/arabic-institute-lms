import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { matchesQuery } from '../../utils/normalizeText';
import { getStudents, updateStudent, toggleStudentLock } from '../../services/adminService';
import { useTranslate } from '../../hooks/useTranslate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminStudents.css';

// STEP CARDS-SEARCH – accountStatus -> PortalCard status tone
const STUDENT_STATUS_TONE = {
  active: 'ok',
  pending: 'info',
  suspended: 'warn',
  deactivated: 'danger',
};

const AdminStudents = () => {
  const translate = useTranslate();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [levelDrafts, setLevelDrafts] = useState({});
  const [levelSavingId, setLevelSavingId] = useState(null);
  const [lockLoadingId, setLockLoadingId] = useState(null);

  // STEP CARDS-SEARCH – search (naam / email / requested level)
  const [query, setQuery] = useState('');

  // STUD-FIX2 – loadStudents ab component scope mein (handleConfirmLevel / handleToggleLock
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

  // STEP CARDS-SEARCH – search filter (client-side, matchesQuery/normalizeText)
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
          <h1 className="admin-students-title">{translate('term.students')}</h1>

          {!loading && students.length > 0 ? (
            <ListSearch
              id="admin-students-search"
              value={query}
              onChange={setQuery}
              placeholder="Search by name or email"
              ariaLabel="Search students by name or email"
            />
          ) : null}

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load students. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && students.length === 0 ? (
            <p className="admin-students-empty">No students found</p>
          ) : null}

          {!loading && !error && students.length > 0 && visibleStudents.length === 0 ? (
            <p className="admin-students-empty">
              {`No students match "${query.trim()}"`}
            </p>
          ) : null}

          {!loading && !error && visibleStudents.length > 0 ? (
            <div className="admin-students-list">
              {visibleStudents.map((student) => (
                <PortalCard
                  key={student._id}
                  title={student?.name || '—'}
                  status={student?.accountStatus}
                  tone={STUDENT_STATUS_TONE[student?.accountStatus] || 'muted'}
                  chips={[
                    student?.email,
                    `Requested Level: ${student?.requestedLevel}`,
                    `Locked: ${student?.isLocked ? 'Yes' : 'No'}`,
                  ]}
                  actions={(
                    <>
                      <div className="admin-students-level">
                        <label className="admin-students-level-label" htmlFor={`admin-student-level-${student._id}`}>
                          Confirm Level
                        </label>
                        <select
                          id={`admin-student-level-${student._id}`}
                          className="admin-students-level-select"
                          value={levelDrafts[student._id] ?? student.requestedLevel}
                          onChange={(event) => setLevelDrafts({ ...levelDrafts, [student._id]: event.target.value })}
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((level) => (
                            <option key={level} value={level}>
                              {level}
                            </option>
                          ))}
                        </select>
                        <Button
                          variant="primary"
                          className="admin-students-level-save"
                          disabled={levelSavingId === student._id}
                          onClick={() => handleConfirmLevel(student)}
                        >
                          {levelSavingId === student._id ? 'Saving...' : 'Save'}
                        </Button>
                      </div>
                      <Button
                        variant="primary"
                        className="admin-students-lock-btn"
                        disabled={lockLoadingId === student._id}
                        onClick={() => handleToggleLock(student)}
                      >
                        {lockLoadingId === student._id ? 'Updating...' : student.isLocked ? 'Unlock' : 'Lock'}
                      </Button>
                    </>
                  )}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminStudents };
