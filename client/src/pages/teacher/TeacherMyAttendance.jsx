import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { getMyAttendance } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherMyAttendance.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
};

const TeacherMyAttendance = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getMyAttendance();
      setData(response?.data || null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const totals = data?.totals || { present: 0, absent: 0, leave: 0 };
  const history = data?.history || [];

  return (
    <section className="teacher-my-attendance">
      <div className="teacher-my-attendance-container">
        <div className="glass-card teacher-my-attendance-card">
          <h1 className="teacher-my-attendance-title">My Attendance</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your attendance. Please try again.'}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="teacher-my-attendance-totals">
                <div className="teacher-my-attendance-total">
                  <span className="teacher-my-attendance-total-label">Present</span>
                  <span className="teacher-my-attendance-total-value">{totals.present}</span>
                </div>
                <div className="teacher-my-attendance-total">
                  <span className="teacher-my-attendance-total-label">Absent</span>
                  <span className="teacher-my-attendance-total-value">{totals.absent}</span>
                </div>
                <div className="teacher-my-attendance-total">
                  <span className="teacher-my-attendance-total-label">Leave</span>
                  <span className="teacher-my-attendance-total-value">{totals.leave}</span>
                </div>
              </div>

              {history.length === 0 ? (
                <p className="teacher-my-attendance-empty">No attendance records yet</p>
              ) : (
                <div className="teacher-my-attendance-list">
                  {history.map((record, index) => (
                    <div key={`${record.batchId}-${record.date}-${index}`} className="teacher-my-attendance-item">
                      <p className="teacher-my-attendance-item-text">Date: {formatDate(record.date)}</p>
                      <p className="teacher-my-attendance-item-text">Batch: {record.batchName || '—'}</p>
                      <p className="teacher-my-attendance-item-text">Status: {record.status}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherMyAttendance };
export default TeacherMyAttendance;