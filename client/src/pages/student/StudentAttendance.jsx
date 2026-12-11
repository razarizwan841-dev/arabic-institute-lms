import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { getMyAttendance } from '../../services/studentService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentAttendance.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
};

const StudentAttendance = () => {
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
    <section className="student-attendance">
      <div className="student-attendance-container">
        <div className="glass-card student-attendance-card">
          <h1 className="student-attendance-title">Attendance</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your attendance. Please try again.'}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="student-attendance-totals">
                <div className="student-attendance-total">
                  <span className="student-attendance-total-label">Present</span>
                  <span className="student-attendance-total-value">{totals.present}</span>
                </div>
                <div className="student-attendance-total">
                  <span className="student-attendance-total-label">Absent</span>
                  <span className="student-attendance-total-value">{totals.absent}</span>
                </div>
                <div className="student-attendance-total">
                  <span className="student-attendance-total-label">Leave</span>
                  <span className="student-attendance-total-value">{totals.leave}</span>
                </div>
              </div>

              {history.length === 0 ? (
                <p className="student-attendance-empty">No attendance records yet</p>
              ) : (
                <div className="student-attendance-list">
                  {history.map((record, index) => (
                    <div key={`${record.batchId}-${record.date}-${index}`} className="student-attendance-item">
                      <p className="student-attendance-item-text">Date: {formatDate(record.date)}</p>
                      <p className="student-attendance-item-text">Batch: {record.batchName || '—'}</p>
                      <p className="student-attendance-item-text">Status: {record.status}</p>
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

export { StudentAttendance };
export default StudentAttendance;
