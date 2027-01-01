import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { SectionChips } from '../../components/common/SectionChips';
import { getPublicCourses, getUpcomingBatches } from '../../services/publicService';
import { useTranslate } from '../../hooks/useTranslate';
import { useLanguageContext } from '../../context/LanguageContext';
import { formatMoney } from '../../utils/formatMoney';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './Courses.css';

const FILTERS = [
  { key: 'all', labelKey: 'public.courses.filter.all' },
  { key: 'group', labelKey: 'public.courses.filter.group' },
  { key: 'one-to-one', labelKey: 'public.courses.filter.oneToOne' },
];

const normalizeMode = (course) => {
  const raw = String(course?.mode || course?.type || course?.category || '').toLowerCase();
  if (raw.includes('one') || raw.includes('1') || raw.includes('individual')) return 'one-to-one';
  if (raw.includes('group')) return 'group';
  return 'all';
};

const pickLang = (v, lang) => {
  if (v && typeof v === 'object') {
    const pick = (x) => (typeof x === 'string' ? x.trim() : (typeof x === 'number' ? x : ''));
    const primary = pick(v[lang]);
    if (primary !== '') return primary;
    const en = pick(v.en);
    if (en !== '') return en;
    const ur = pick(v.ur);
    if (ur !== '') return ur;
    const ar = pick(v.ar);
    if (ar !== '') return ar;
    return '';
  }
  return (typeof v === 'string' || typeof v === 'number') ? v : '';
};

const getCourseName = (course, lang) => pickLang(course?.title, lang) || pickLang(course?.name, lang) || 'Course';
const getCourseDesc = (course, lang) => pickLang(course?.description, lang) || (typeof course?.description === 'string' ? course.description : '');
const getDuration = (course, lang) => pickLang(course?.duration, lang) || pickLang(course?.durationLabel, lang) || course?.durationWeeks || '';

const LEVEL_ORDER = ['basic', 'intermediate', 'advanced'];
const LEVEL_CATEGORY_SET = new Set(LEVEL_ORDER);

const numberToCategory = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num)) return null;
  if (num >= 1 && num <= 3) return 'basic';
  if (num >= 4 && num <= 6) return 'intermediate';
  if (num >= 7) return 'advanced';
  return null;
};

const getLevelKey = (course) => {
  const cat = String(course?.category || '').trim().toLowerCase();
  if (LEVEL_CATEGORY_SET.has(cat)) return cat;
  const num = course?.number ?? course?.levelNumber ?? course?.level?.number ?? course?.level?.levelNumber ?? course?.selectedLevel;
  const mapped = numberToCategory(num);
  if (mapped) return mapped;
  return 'other';
};

const LOCALE_MAP = { en: 'en-US', ur: 'ur-PK', ar: 'ar-SA' };

const formatStartDate = (value, lang) => {
  try {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'en-US', { dateStyle: 'medium' }).format(d);
  } catch {
    return '';
  }
};

const formatSeats = (value, lang, t) => {
  if (value === null || value === undefined || value === '') return t('public.seats.limited');
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Intl.NumberFormat(LOCALE_MAP[lang] || 'en-US').format(value);
  }
  const str = String(value).trim();
  if (!str) return t('public.seats.limited');
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    const n = Number(str);
    if (Number.isFinite(n)) return new Intl.NumberFormat(LOCALE_MAP[lang] || 'en-US').format(n);
  }
  const lower = str.toLowerCase();
  if (lower === 'limited' || lower === 'unlimited' || lower === 'full') return t('public.seats.limited');
  return str;
};

const Courses = () => {
  const translate = useTranslate();
  const t = translate;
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

  const levelGroups = useMemo(() => {
    const buckets = new Map();
    LEVEL_ORDER.forEach((k) => {
      buckets.set(k, { key: k, label: t(`public.courses.category.${k}`), courses: [], isOther: false });
    });
    const other = { key: 'other', label: t('public.courses.levelOther'), courses: [], isOther: true };

    filteredCourses.forEach((course) => {
      const key = getLevelKey(course);
      if (buckets.has(key)) buckets.get(key).courses.push(course);
      else other.courses.push(course);
    });

    const result = LEVEL_ORDER.map((k) => buckets.get(k)).filter((g) => g.courses.length > 0);
    if (other.courses.length > 0) result.push(other);
    return result;
  }, [filteredCourses, t]);

  const sectionChips = useMemo(() => {
    const items = [];
    levelGroups.forEach((group) => {
      if (!group.isOther) items.push({ id: `course-level-${group.key}`, label: group.label });
    });
    if (upcomingBatches.length > 0) {
      items.push({ id: 'upcoming-batches', label: t('public.courses.upcomingChip') });
    }
    return items;
  }, [levelGroups, upcomingBatches.length, t]);

  return (
    <section className="courses">
      <div className="courses-container">
        <div className="courses-hero">
          <p className="courses-eyebrow">{t('public.courses.eyebrow')}</p>
          <h1 className="courses-title">{translate('menu.courses')}</h1>
          <p className="courses-sub">{t('public.courses.subtitle')}</p>
        </div>
      </div>

      <SectionChips
        items={sectionChips}
        ariaLabel={t('public.courses.levelsAria')}
        className="courses-section-chips"
        getOffset={() => {
          const isDesktop = window.innerWidth >= 1024;
          const headerH = isDesktop ? 112 : 60;
          const chipsH = isDesktop ? 0 : 56;
          return headerH + chipsH + 12;
        }}
      />

      <div className="courses-container">
        <div className="courses-filters" aria-label={t('public.courses.modeFilterAria')}>
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`courses-filter-chip${filter === item.key ? ' is-active' : ''}`}
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
            >
              {t(item.labelKey)}
            </button>
          ))}
        </div>

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{t('public.courses.loadError')}</Banner>
        ) : null}

        {!loading && !error && courses.length === 0 ? (
          <div className="courses-empty">
            <p>{t('public.courses.noCourses')}</p>
          </div>
        ) : null}

        {!loading && !error && courses.length > 0 && filteredCourses.length === 0 ? (
          <div className="courses-empty">
            <p>{t('public.courses.noFilter')}</p>
          </div>
        ) : null}

        {!loading && !error && filteredCourses.length > 0 ? (
          <div className="courses-level-groups">
            {levelGroups.map((group) => (
              <section
                key={group.key}
                id={`course-level-${group.key}`}
                className="courses-level-section"
                aria-label={group.label}
              >
                <h2 className="courses-level-heading">{group.label}</h2>
                <div className="courses-grid">
                  {group.courses.map((course) => {
                    const categoryKey = `category.${course.category}`;
                    const translatedCategory = translate(categoryKey);
                    const categoryLabel =
                      translatedCategory && translatedCategory !== categoryKey
                        ? translatedCategory
                        : course.category
                          ? String(course.category).charAt(0).toUpperCase() + String(course.category).slice(1)
                          : '';
                    const mode = normalizeMode(course);
                    const levelNumber = course?.number ?? course?.levelNumber ?? null;
                    const duration = getDuration(course, activeLang);
                    const name = getCourseName(course, activeLang);
                    const desc = getCourseDesc(course, activeLang);

                    return (
                      <article key={course._id || name} className="courses-card">
                        <div className="courses-card-top">
                          <div className="courses-card-badges">
                            {levelNumber ? <span className="courses-badge">{t('public.courses.level', { level: new Intl.NumberFormat(activeLang || 'en').format(levelNumber) })}</span> : null}
                            {categoryLabel ? <span className="courses-badge courses-badge--muted">{categoryLabel}</span> : null}
                          </div>
                          {course.fee ? <p className="courses-price">{formatMoney(course.fee, activeLang)}</p> : null}
                        </div>

                        <h2 className="courses-card-title">{name}</h2>
                        {desc ? <p className="courses-card-description">{desc}</p> : null}

                        <div className="courses-meta-row">
                          {duration ? <span className="courses-meta-pill">{t('public.courses.duration', { duration })}</span> : null}
                          <span className={`courses-mode-chip${mode === 'one-to-one' ? ' is-active' : ''}`}>{t('public.courses.filter.oneToOne')}</span>
                          <span className={`courses-mode-chip${mode === 'group' ? ' is-active' : ''}`}>{t('public.courses.filter.group')}</span>
                        </div>

                        <div className="courses-card-actions">
                          <Button variant="primary" className="courses-apply-btn" onClick={() => navigate('/admission')}>{t('public.courses.apply')}</Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : null}

        {upcomingBatches.length > 0 ? (
          <div className="courses-batches" id="upcoming-batches">
            <div className="courses-section-head">
              <h2 className="courses-section-title">{t('public.courses.upcomingTitle')}</h2>
              <p className="courses-section-sub" dir="auto" style={{ unicodeBidi: 'plaintext' }}>{t('public.courses.upcomingSubtitle')}</p>
            </div>
            <div className="courses-batch-list courses-batch-list--scroll">
              {upcomingBatches.map((batch) => {
                const title = pickLang(batch.title, activeLang) || pickLang(batch.name, activeLang) || t('public.courses.upcomingBatch');
                const date = formatStartDate(batch.startDate, activeLang);
                const seatsRaw = batch.seats ?? batch.availableSeats ?? batch.capacity;
                const seats = formatSeats(seatsRaw, activeLang, t);
                return (
                  <article key={batch._id || title} className="courses-batch-card">
                    <h3 className="courses-batch-name" dir="auto" style={{ unicodeBidi: 'plaintext' }}>{title}</h3>
                    {date ? <p className="courses-batch-meta" dir="auto" style={{ unicodeBidi: 'plaintext' }}>{t('public.upcoming.starts', { date })}</p> : null}
                    <p className="courses-batch-meta" dir="auto" style={{ unicodeBidi: 'plaintext' }}>{t('public.upcoming.seats', { seats })}</p>
                    <div className="courses-card-actions">
                      <Button variant="primary" className="courses-apply-btn" onClick={() => navigate('/admission')}>{t('public.courses.apply')}</Button>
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
