import { useEffect, useMemo, useState } from 'react';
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

const getTitle = (lecture, lang) => pickLang(lecture?.title, lang) || (typeof lecture?.title === 'string' ? lecture.title : '') || 'Sample lecture';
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
          <p className="sample-lectures-eyebrow">Sample lectures</p>
          <h1 className="sample-lectures-title">Watch sample lectures</h1>
          <p className="sample-lectures-sub">Get a feel for our teaching style before you join.</p>
        </div>

        {levels.length > 0 ? (
          <div className="sample-lectures-filters" aria-label="Level filters">
            <button type="button" className={`sample-lectures-chip${filter === 'all' ? ' is-active' : ''}`} onClick={() => setFilter('all')}>All</button>
            {levels.map((level) => (
              <button key={level} type="button" className={`sample-lectures-chip${filter === level ? ' is-active' : ''}`} onClick={() => setFilter(level)}>
                {level}
              </button>
            ))}
          </div>
        ) : null}

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{error?.message || 'We could not load sample lectures. Please try again.'}</Banner>
        ) : null}

        {!loading && !error && lectures.length === 0 ? (
          <div className="sample-lectures-empty">
            <p>No sample lectures available yet</p>
          </div>
        ) : null}

        {!loading && !error && filtered.length > 0 ? (
          <div className="sample-lectures-grid">
            {filtered.map((lecture) => {
              const title = getTitle(lecture, activeLang);
              const level = getLevel(lecture);
              const thumb = lecture?.thumbnail || lecture?.thumbnailUrl || lecture?.image || '';
              const isActive = activeLecture?._id === lecture._id || (activeLecture && activeLecture === lecture);
              return (
                <article key={lecture._id || title} className={`sample-lectures-card${isActive ? ' is-active' : ''}`}>
                  <button type="button" className="sample-lectures-media" onClick={() => setActiveLecture(lecture)} aria-label={`Play ${title}`}>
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
          <div className="sample-lectures-player" role="dialog" aria-modal="true" aria-label="Lecture player">
            <div className="sample-lectures-player-head">
              <div>
                <p className="sample-lectures-player-label">Now playing</p>
                <h2 className="sample-lectures-player-title">{getTitle(activeLecture, activeLang)}</h2>
              </div>
              <button type="button" className="sample-lectures-close" onClick={() => setActiveLecture(null)} aria-label="Close player">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <div className="sample-lectures-player-frame">
              {getVideoUrl(activeLecture) ? (
                <iframe
                  className="sample-lectures-iframe"
                  src={toEmbedUrl(getVideoUrl(activeLecture))}
                  title={getTitle(activeLecture, activeLang)}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="sample-lectures-player-empty">Video link not available.</div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { SampleLectures };
