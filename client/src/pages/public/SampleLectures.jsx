import { useEffect, useMemo, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useLanguageContext } from '../../context/LanguageContext';
import { getSampleLectures } from '../../services/publicService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './SampleLectures.css';

const pickLang = (v, lang) => (v && typeof v === 'object')
  ? (v[lang] ?? v.en ?? v.ur ?? v.ar ?? '')
  : (v ?? '');

const getTitle = (lecture, lang, t) => pickLang(lecture?.title, lang) || (typeof lecture?.title === 'string' ? lecture.title : '') || (t ? t('public.sample.fallbackTitle') : 'Sample lecture');
const getLevel = (lecture) => lecture?.level || lecture?.levelNumber || lecture?.category || '';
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
  const [filter, setFilter] = useState('all');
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

  const levels = useMemo(() => {
    const set = new Set();
    lectures.forEach((l) => {
      const level = getLevel(l);
      if (level) set.add(String(level));
    });
    return Array.from(set);
  }, [lectures]);

  const filtered = useMemo(() => {
    if (filter === 'all') return lectures;
    return lectures.filter((l) => String(getLevel(l)) === filter);
  }, [lectures, filter]);

  return (
    <section className="sample-lectures">
      <div className="sample-lectures-container">
        <div className="sample-lectures-head">
          <p className="sample-lectures-eyebrow">{t('public.sample.eyebrow')}</p>
          <h1 className="sample-lectures-title">{t('public.sample.title')}</h1>
          <p className="sample-lectures-sub">{t('public.sample.subtitle')}</p>
        </div>

        {levels.length > 0 ? (
          <div className="sample-lectures-filters" aria-label={t('public.sample.filterAria')}>
            <button type="button" className={`sample-lectures-chip${filter === 'all' ? ' is-active' : ''}`} onClick={() => setFilter('all')} >{t('public.sample.all')}</button>
            {levels.map((level) => (
              <button key={level} type="button" className={`sample-lectures-chip${filter === level ? ' is-active' : ''}`} onClick={() => setFilter(level)}>
                {level}
              </button>
            ))}
          </div>
        ) : null}

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{t('public.sample.loadError')}</Banner>
        ) : null}

        {!loading && !error && lectures.length === 0 ? (
          <div className="sample-lectures-empty">
            <p>{t('public.sample.empty')}</p>
          </div>
        ) : null}

        {!loading && !error && filtered.length > 0 ? (
          <div className="sample-lectures-grid">
            {filtered.map((lecture) => {
              const title = getTitle(lecture, activeLang, t);
              const level = getLevel(lecture);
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
