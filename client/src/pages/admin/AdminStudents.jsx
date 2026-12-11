import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { getStudents, updateStudent, toggleStudentLock } from '../../services/adminService';
import { useTranslate } from '../../hooks/useTranslate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminStudents.css';

const AdminStudents = () => {
  const translate = useTranslate();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [levelDrafts, setLevelDrafts] = useState({});
  const [levelSavingId, setLevelSavingId] = useState(null);
  const [lockLoadingId, setLockLoadingId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadStudents = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getStudents();
        if (!cancelled) {
          setStudents(response?.data || []);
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

    loadStudents();

    return () => {
      cancelled = true;
    };
  }, []);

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

  return (
    <section className="admin-students">
      <div className="admin-students-container">
        <div className="glass-card admin-students-card">
          <h1 className="admin-students-title">{translate('term.students')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load students. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && students.length === 0 ? (
            <p className="admin-students-empty">No students found</p>
          ) : null}

          {!loading && !error && students.length > 0 ? (
            <div className="admin-students-list">
              {students.map((student) => (
                <div key={student._id} className="admin-students-item">
                  <div className="admin-students-item-header">
                    <h3 className="admin-students-item-name">{student?.name || '—'}</h3>
                    <span className={`admin-students-status admin-students-status-${student?.accountStatus || 'unknown'}`}>
                      {student?.accountStatus}
                    </span>
                  </div>
                  <p className="admin-students-item-text">Email: {student?.email}</p>
                  <p className="admin-students-item-text">Requested Level: {student?.requestedLevel}</p>
                  <p className="admin-students-item-text">Is Locked: {student?.isLocked ? 'Yes' : 'No'}</p>

                  <div className="admin-students-actions">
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
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminStudents };
