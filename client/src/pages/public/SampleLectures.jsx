import { useEffect, useMemo, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { SectionChips } from '../../components/common/SectionChips';
import { useLanguageContext } from '../../context/LanguageContext';
import { getSampleLectures } from '../../services/publicService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './SampleLectures.css';

const pickLang = (v, lang) => (v && typeof v === 'object')
  ? (v[lang] ?? v.en ?? v.ur ?? v.ar ?? '')
  : (v ?? '');

const getTitle = (lecture, lang, t) => pickLang(lecture?.title, lang) || (typeof lecture?.title === 'string' ? lecture.title : '') || (t ? t('public.sample.fallbackTitle') : 'Sample lecture');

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

const normalizeLevelToken = (value) => {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return null;
  if (LEVEL_CATEGORY_SET.has(raw)) return raw;
  // match common labels like "Basic Level 1", "intermediate", "Advanced Level 7"
  if (/\bbasic\b/.test(raw) || /\bبنیادی\b/.test(raw) || /أساسي/.test(raw)) return 'basic';
  if (/\bintermediate\b/.test(raw) || /\bدرمیانی\b/.test(raw) || /متوسط/.test(raw)) return 'intermediate';
  if (/\badvanced\b/.test(raw) || /\bایڈوانسڈ\b/.test(raw) || /متقدم/.test(raw)) return 'advanced';
  const numMatch = raw.match(/\b([1-8])\b/);
  if (numMatch) return numberToCategory(numMatch[1]);
  return null;
};

const getLectureLevelKey = (lecture) => {
  // explicit fields first (future-proof / admin-provided)
  const candidates = [
    lecture?.category,
    lecture?.level,
    lecture?.levelNumber,
    lecture?.level?.category,
    lecture?.level?.number,
    lecture?.level?.name?.en,
    lecture?.level?.title?.en,
    lecture?.levelId?.category,
    lecture?.levelId?.number,
  ];
  for (const c of candidates) {
    if (c === null || c === undefined || c === '') continue;
    if (typeof c === 'number' || (typeof c === 'string' && /^-?\d+(\.\d+)?$/.test(c.trim()))) {
      const mapped = numberToCategory(c);
      if (mapped) return mapped;
      continue;
    }
    if (typeof c === 'object') {
      const en = pickLang(c, 'en');
      const mapped = normalizeLevelToken(en);
      if (mapped) return mapped;
      continue;
    }
    const mapped = normalizeLevelToken(c);
    if (mapped) return mapped;
  }

  // infer from title (en then any)
  const titleEn = pickLang(lecture?.title, 'en');
  const titleAny = titleEn || pickLang(lecture?.title, 'ur') || pickLang(lecture?.title, 'ar') || (typeof lecture?.title === 'string' ? lecture.title : '');
  const fromTitle = normalizeLevelToken(titleAny);
  if (fromTitle) return fromTitle;

  // unmapped -> Basic (no "Other" chip)
  return 'basic';
};

const getVideoUrl = (lecture) => lecture?.videoUrl || lecture?.url || lecture?.link || '';

const toEmbedUrl = (url) => {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}` : url;
    }
    if (u.hostname.includes('youtube.com')) {
      const id = u.searchParams.get('v');
      if (id) return `https://www.youtube.com/embed/${id}`;
      if (u.pathname.startsWith('/embed/')) return url;
    }
  } catch {
    return url;
  }
  return url;
};

const SampleLectures = () => {
  const t = useTranslate();
  const { lang } = useLanguageContext() || {};
  const activeLang = lang || 'en';
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeLecture, setActiveLecture] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadLectures = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getSampleLectures();
        if (!cancelled) {
          setLectures(response?.data || []);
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

    loadLectures();

    return () => {
      cancelled = true;
    };
  }, []);

  const levelGroups = useMemo(() => {
    const buckets = new Map();
    LEVEL_ORDER.forEach((k) => {
      buckets.set(k, { key: k, id: `sample-level-${k}`, label: t(`public.courses.category.${k}`), lectures: [] });
    });

    lectures.forEach((lecture) => {
      const key = getLectureLevelKey(lecture);
      const bucket = buckets.get(key) || buckets.get('basic');
      bucket.lectures.push(lecture);
    });

    return LEVEL_ORDER.map((k) => buckets.get(k)).filter((g) => g.lectures.length > 0);
  }, [lectures, t]);

  const chips = useMemo(() => levelGroups.map((g) => ({ id: g.id, label: g.label })), [levelGroups]);

  return (
    <section className="sample-lectures">
      <div className="sample-lectures-container">
        <div className="sample-lectures-head">
          <p className="sample-lectures-eyebrow">{t('public.sample.eyebrow')}</p>
          <h1 className="sample-lectures-title">{t('public.sample.title')}</h1>
          <p className="sample-lectures-sub">{t('public.sample.subtitle')}</p>
        </div>
      </div>

      <SectionChips
        items={chips}
        ariaLabel={t('public.sample.levelsAria')}
        className="sample-lectures-section-chips"
        getOffset={() => {
          const isDesktop = window.innerWidth >= 1024;
          const headerH = isDesktop ? 112 : 60;
          const chipsH = isDesktop ? 0 : 56;
          return headerH + chipsH + 12;
        }}
      />

      <div className="sample-lectures-container">

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{t('public.sample.loadError')}</Banner>
        ) : null}

        {!loading && !error && lectures.length === 0 ? (
          <div className="sample-lectures-empty">
            <p>{t('public.sample.empty')}</p>
          </div>
        ) : null}

        {!loading && !error && levelGroups.length > 0 ? (
          <div className="sample-lectures-groups">
            {levelGroups.map((group) => (
              <section key={group.key} id={group.id} className="sample-lectures-level-section" aria-label={group.label || t('public.sample.title')}>
                <div className="sample-lectures-grid">
                  {group.label ? <h2 className="sample-lectures-level-heading">{group.label}</h2> : null}
                  {group.lectures.map((lecture) => {
                    const title = getTitle(lecture, activeLang, t);
                    const level = group.label;
                    const thumb = lecture?.thumbnail || lecture?.thumbnailUrl || lecture?.image || '';
                    const isActive = activeLecture?._id === lecture._id || (activeLecture && activeLecture === lecture);
                    return (
                      <article key={lecture._id || title} className={`sample-lectures-card${isActive ? ' is-active' : ''}`}>
                        <button type="button" className="sample-lectures-media" onClick={() => setActiveLecture(lecture)} aria-label={t('public.sample.play', { title })}>
                          {thumb ? (
                            <img className="sample-lectures-thumb" src={thumb} alt="" loading="lazy" />
                          ) : (
                            <div className="sample-lectures-thumb sample-lectures-thumb--placeholder" aria-hidden="true">
                              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                            </div>
                          )}
                          <span className="sample-lectures-play" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                          </span>
                        </button>
                        <div className="sample-lectures-card-body">
                          {level ? <span className="sample-lectures-level">{level}</span> : null}
                          <h2 className="sample-lectures-card-title">{title}</h2>
                          {pickLang(lecture?.description, activeLang) ? <p className="sample-lectures-card-description">{pickLang(lecture?.description, activeLang)}</p> : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : null}

        {activeLecture ? (
          <div className="sample-lectures-player" role="dialog" aria-modal="true" aria-label={t('public.sample.playerAria')}>
            <div className="sample-lectures-player-head">
              <div>
                <p className="sample-lectures-player-label">{t('public.sample.nowPlaying')}</p>
                <h2 className="sample-lectures-player-title">{getTitle(activeLecture, activeLang, t)}</h2>
              </div>
              <button type="button" className="sample-lectures-close" onClick={() => setActiveLecture(null)} aria-label={t('public.sample.closePlayer')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <div className="sample-lectures-player-frame">
              {getVideoUrl(activeLecture) ? (
                <iframe
                  className="sample-lectures-iframe"
                  src={toEmbedUrl(getVideoUrl(activeLecture))}
                  title={getTitle(activeLecture, activeLang, t)}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="sample-lectures-player-empty">{t('public.sample.videoUnavailable')}</div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { SampleLectures };
