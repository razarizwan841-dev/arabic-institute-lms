import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useTranslate } from '../../hooks/useTranslate';
import { listBatches } from '../../services/teacherService';
import { formatTime12 } from '../../utils/formatTime';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherBatches.css';

const weekdayLabel = (index, lang) => {
  const date = new Date(Date.UTC(2023, 0, 1 + index)); // Sunday
  return new Intl.DateTimeFormat(lang || 'en', { weekday: 'short', timeZone: 'UTC' }).format(date);
};

const formatDays = (daysOfWeek, lang) => {
  if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) return '-';
  return [...daysOfWeek]
    .sort((a, b) => a - b)
    .map((day) => weekdayLabel(day, lang))
    .join(', ');
};

const TeacherBatches = () => {
  const t = useTranslate();
  const lang = t.lang;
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
          <h1 className="teacher-batches-title">{t('teacher.batches.title')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('teacher.batches.loadError')}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              {batches.length === 0 ? (
                <div className="teacher-batches-card">
                  <p className="teacher-batches-empty">{t('teacher.batches.empty')}</p>
                </div>
              ) : (
                <div className="teacher-batches-list">
                  {batches.map((batch) => {
                    const isOneToOne = batch.classMode === 'one_to_one';
                    const name = isOneToOne ? (batch.studentName || batch.name) : batch.name;
                    const days = formatDays(batch.schedule?.daysOfWeek, lang);
                    const time = batch.schedule
                      ? `${formatTime12(batch.schedule.startTime, lang)} - ${formatTime12(batch.schedule.endTime, lang)}`
                      : '-';

                    return (
                      <article key={batch._id || batch.id} className="teacher-batches-card">
                        <div className="teacher-batches-card-top">
                          <h2 className="teacher-batches-name">{name}</h2>
                          <span className={`teacher-batches-pill ${isOneToOne ? 'teacher-batches-pill--muted' : 'teacher-batches-pill--ok'}`}>
                            {isOneToOne ? t('teacher.dashboard.oneToOne') : t('teacher.dashboard.group')}
                          </span>
                        </div>
                        <p className="teacher-batches-meta">{days} | {time}</p>
                        <div className="teacher-batches-bottom">
                          <p className="teacher-batches-tz">{batch.schedule?.timezone || '-'}</p>
                          <p className="teacher-batches-students">{t('teacher.batches.studentsCount', { count: new Intl.NumberFormat(lang || 'en').format(batch.studentCount ?? 0) })}</p>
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
