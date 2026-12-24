import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { listBatches } from '../../services/teacherService';
import { formatTime12 } from '../../utils/formatTime';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherBatches.css';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const formatDays = (daysOfWeek) => {
  if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) return '-';
  return [...daysOfWeek]
    .sort((a, b) => a - b)
    .map((day) => DAY_LABELS[day] || '?')
    .join(', ');
};

const TeacherBatches = () => {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await listBatches({ limit: 100 });
        if (!cancelled) {
          setBatches(Array.isArray(response?.data) ? response.data : []);
        }
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="teacher-batches">
      <div className="teacher-batches-container">
        <div className="teacher-batches-shell">
          <h1 className="teacher-batches-title">My Batches</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your batches. Please try again.'}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              {batches.length === 0 ? (
                <div className="teacher-batches-card">
                  <p className="teacher-batches-empty">No batches assigned yet</p>
                </div>
              ) : (
                <div className="teacher-batches-list">
                  {batches.map((batch) => {
                    const isOneToOne = batch.classMode === 'one_to_one';
                    const name = isOneToOne ? (batch.studentName || batch.name) : batch.name;
                    const days = formatDays(batch.schedule?.daysOfWeek);
                    const time = batch.schedule
                      ? `${formatTime12(batch.schedule.startTime)} - ${formatTime12(batch.schedule.endTime)}`
                      : '-';

                    return (
                      <article key={batch._id || batch.id} className="teacher-batches-card">
                        <div className="teacher-batches-card-top">
                          <h2 className="teacher-batches-name">{name}</h2>
                          <span className={`teacher-batches-pill ${isOneToOne ? 'teacher-batches-pill--muted' : 'teacher-batches-pill--ok'}`}>
                            {isOneToOne ? '1-to-1' : 'Group'}
                          </span>
                        </div>
                        <p className="teacher-batches-meta">{days} | {time}</p>
                        <div className="teacher-batches-bottom">
                          <p className="teacher-batches-tz">{batch.schedule?.timezone || '-'}</p>
                          <p className="teacher-batches-students">Students: {batch.studentCount ?? 0}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherBatches };
export default TeacherBatches;
