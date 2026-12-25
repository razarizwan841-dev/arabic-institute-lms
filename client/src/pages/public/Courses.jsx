import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { getPublicCourses, getUpcomingBatch } from '../../services/publicService';
import { useTranslate } from '../../hooks/useTranslate';
import { useLanguageContext } from '../../context/LanguageContext';
import { formatMoney } from '../../utils/formatMoney';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './Courses.css';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'group', label: 'Group' },
  { key: 'one-to-one', label: '1-to-1' },
];

const normalizeMode = (course) => {
  const raw = String(course?.mode || course?.type || course?.category || '').toLowerCase();
  if (raw.includes('one') || raw.includes('1') || raw.includes('individual')) return 'one-to-one';
  if (raw.includes('group')) return 'group';
  return 'all';
};

const pickLang = (v, lang) => {
  const out = (v && typeof v === 'object')
    ? (v[lang] ?? v.en ?? v.ur ?? v.ar ?? '')
    : (v ?? '');
  return (typeof out === 'string' || typeof out === 'number') ? out : '';
};

const getCourseName = (course, lang) => pickLang(course?.title, lang) || pickLang(course?.name, lang) || 'Course';
const getCourseDesc = (course, lang) => pickLang(course?.description, lang) || (typeof course?.description === 'string' ? course.description : '');
const getDuration = (course, lang) => pickLang(course?.duration, lang) || pickLang(course?.durationLabel, lang) || course?.durationWeeks || '';
const getLevelNumber = (course) => {
  const v = course?.levelNumber ?? course?.level ?? course?.selectedLevel ?? null;
  return (typeof v === 'string' || typeof v === 'number') ? v : null;
};

const Courses = () => {
  const translate = useTranslate();
  const { lang } = useLanguageContext() || {};
  const activeLang = lang || 'en';
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [upcomingBatch, setUpcomingBatch] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadCourses = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getPublicCourses();
        if (!cancelled) {
          setCourses(response?.data || []);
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

    loadCourses();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadUpcoming = async () => {
      try {
        const response = await getUpcomingBatch();
        if (!cancelled) setUpcomingBatch(response?.data || null);
      } catch {
        if (!cancelled) setUpcomingBatch(null);
      }
    };
    loadUpcoming();
    return () => { cancelled = true; };
  }, []);

  const filteredCourses = useMemo(() => {
    if (filter === 'all') return courses;
    return courses.filter((course) => normalizeMode(course) === filter);
  }, [courses, filter]);

  return (
    <section className="courses">
      <div className="courses-container">
        <div className="courses-hero">
          <p className="courses-eyebrow">Our programs</p>
          <h1 className="courses-title">{translate('menu.courses')}</h1>
          <p className="courses-sub">Choose a level that fits you and start learning with guided classes.</p>
        </div>

        <div className="courses-filters" aria-label="Course filters">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`courses-filter-chip${filter === item.key ? ' is-active' : ''}`}
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{error?.message || 'We could not load courses. Please try again.'}</Banner>
        ) : null}

        {!loading && !error && courses.length === 0 ? (
          <div className="courses-empty">
            <p>No courses available yet</p>
          </div>
        ) : null}

        {!loading && !error && courses.length > 0 && filteredCourses.length === 0 ? (
          <div className="courses-empty">
            <p>No courses found for this filter.</p>
          </div>
        ) : null}

        {!loading && !error && filteredCourses.length > 0 ? (
          <div className="courses-grid">
            {filteredCourses.map((course) => {
              const categoryKey = `category.${course.category}`;
              const translatedCategory = translate(categoryKey);
              const categoryLabel =
                translatedCategory && translatedCategory !== categoryKey
                  ? translatedCategory
                  : course.category
                    ? String(course.category).charAt(0).toUpperCase() + String(course.category).slice(1)
                    : '';
              const mode = normalizeMode(course);
              const levelNumber = getLevelNumber(course);
              const duration = getDuration(course);
              const name = getCourseName(course);
              const desc = getCourseDesc(course);

              return (
                <article key={course._id || name} className="courses-card">
                  <div className="courses-card-top">
                    <div className="courses-card-badges">
                      {levelNumber ? <span className="courses-badge">Level {levelNumber}</span> : null}
                      {categoryLabel ? <span className="courses-badge courses-badge--muted">{categoryLabel}</span> : null}
                    </div>
                    {course.fee ? <p className="courses-price">{formatMoney(course.fee, activeLang)}</p> : null}
                  </div>

                  <h2 className="courses-card-title">{name}</h2>
                  {desc ? <p className="courses-card-description">{desc}</p> : null}

                  <div className="courses-meta-row">
                    {duration ? <span className="courses-meta-pill">Duration: {duration}</span> : null}
                    <span className={`courses-mode-chip${mode === 'one-to-one' ? ' is-active' : ''}`}>1-to-1</span>
                    <span className={`courses-mode-chip${mode === 'group' ? ' is-active' : ''}`}>Group</span>
                  </div>

                  <div className="courses-card-actions">
                    <Button variant="primary" className="courses-apply-btn" onClick={() => navigate('/admission')}>
                      Apply
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}

        <div className="courses-batches">
          <div className="courses-section-head">
            <h2 className="courses-section-title">Upcoming batches</h2>
            <p className="courses-section-sub">New batches you can join.</p>
          </div>
          {upcomingBatch ? (
            <div className="courses-batch-list">
              <article className="courses-batch-card">
                <h3 className="courses-batch-name">{pickLang(upcomingBatch.title, activeLang) || pickLang(upcomingBatch.name, activeLang) || 'Upcoming batch'}</h3>
                <p className="courses-batch-meta">
                  {pickLang(upcomingBatch.days, activeLang) || pickLang(upcomingBatch.schedule, activeLang) || pickLang(upcomingBatch.dayTime, activeLang) || (typeof upcomingBatch.schedule === 'string' ? upcomingBatch.schedule : '') || 'Schedule will be announced'}
                  {(pickLang(upcomingBatch.time, activeLang) || pickLang(upcomingBatch.timing, activeLang)) ? ` • ${pickLang(upcomingBatch.time, activeLang) || pickLang(upcomingBatch.timing, activeLang)}` : ''}
                </p>
                <p className="courses-batch-meta">
                  Seats: {(() => { const v = upcomingBatch.seats ?? upcomingBatch.availableSeats ?? upcomingBatch.capacity; return (typeof v === 'string' || typeof v === 'number') ? v : 'Limited'; })()}
                </p>
              </article>
            </div>
          ) : (
            <div className="courses-empty courses-empty--inline">
              <p>No upcoming batches announced yet.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export { Courses };
