import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { getPublicCourses, getUpcomingBatches } from '../../services/publicService';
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

const formatStartDate = (value, lang) => {
  try {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(lang === 'ur' ? 'ur-PK' : lang === 'ar' ? 'ar' : 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric',
    }).format(d);
  } catch {
    return '';
  }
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
  const [upcomingBatches, setUpcomingBatches] = useState([]);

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
        const response = await getUpcomingBatches();
        if (!cancelled) setUpcomingBatches(Array.isArray(response?.data) ? response.data : []);
      } catch {
        if (!cancelled) setUpcomingBatches([]);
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

        {upcomingBatches.length > 0 ? (
          <div className="courses-batches">
            <div className="courses-section-head">
              <h2 className="courses-section-title">Upcoming batches</h2>
              <p className="courses-section-sub">New batches you can join.</p>
            </div>
            <div className="courses-batch-list courses-batch-list--scroll">
              {upcomingBatches.map((batch) => {
                const title = pickLang(batch.title, activeLang) || pickLang(batch.name, activeLang) || 'Upcoming batch';
                const date = formatStartDate(batch.startDate, activeLang);
                const seatsRaw = batch.seats ?? batch.availableSeats ?? batch.capacity;
                const seats = (typeof seatsRaw === 'string' || typeof seatsRaw === 'number') ? seatsRaw : '';
                return (
                  <article key={batch._id || title} className="courses-batch-card">
                    <h3 className="courses-batch-name">{title}</h3>
                    {date ? <p className="courses-batch-meta">Starts: {date}</p> : null}
                    <p className="courses-batch-meta">Seats: {seats || 'Limited'}</p>
                    <div className="courses-card-actions">
                      <Button variant="primary" className="courses-apply-btn" onClick={() => navigate('/admission')}>
                        Apply
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { Courses };
