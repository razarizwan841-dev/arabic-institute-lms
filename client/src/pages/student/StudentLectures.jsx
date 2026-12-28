import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { useTranslate } from '../../hooks/useTranslate';
import { listMyLectures, streamLectureUrl } from '../../services/studentService';
import { formatDate } from '../../utils/formatDate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentLectures.css';

const StudentLectures = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeId, setActiveId] = useState(null);

  const formatDuration = (value) => {
    if (value === null || value === undefined || value === '') return '-';
    const minutes = Math.round(Number(value));
    if (!Number.isFinite(minutes)) return '-';
    const formatted = new Intl.NumberFormat(lang || 'en').format(minutes);
    return t('student.lectures.min', { count: formatted });
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listMyLectures();
      setLectures(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const activeLecture = lectures.find((lecture) => (lecture.id || lecture._id) === activeId);

  return (
    <section className="student-lectures">
      <div className="student-lectures-container">
        <div className="glass-card student-lectures-card">
          <h1 className="student-lectures-title">{t('student.lectures.title')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('student.lectures.loadError')}</Banner>
          ) : null}

          {!loading && !error && lectures.length === 0 ? (
            <p className="student-lectures-empty">{t('student.lectures.empty')}</p>
          ) : null}

          {!loading && !error && lectures.length > 0 ? (
            <>
              <div className="student-lectures-list">
                {lectures.map((lecture) => {
                  const id = lecture.id || lecture._id;
                  return (
                    <div key={id} className="student-lectures-item">
                      <div className="student-lectures-item-info">
                        <p className="student-lectures-item-title">{lecture.title}</p>
                        <p className="student-lectures-item-text">{t('student.lectures.date')}: {formatDate(lecture.classDate, lang) || '-'}</p>
                        <p className="student-lectures-item-text">{t('student.lectures.duration')}: {formatDuration(lecture.durationMinutes)}</p>
                      </div>
                      <Button variant="primary" onClick={() => setActiveId(id)}>
                        {t('student.lectures.watch')}
                      </Button>
                    </div>
                  );
                })}
              </div>

              {activeLecture ? (
                <div className="student-lectures-player">
                  <h2 className="student-lectures-player-title">{activeLecture.title}</h2>
                  <video
                    className="student-lectures-video"
                    controls
                    preload="metadata"
                    src={streamLectureUrl(activeId)}
                  />
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { StudentLectures };
export default StudentLectures;
