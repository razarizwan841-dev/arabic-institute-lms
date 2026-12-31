import { useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { SectionChips } from '../../components/common/SectionChips';
import { useTranslate } from '../../hooks/useTranslate';
import { getReviews } from '../../services/publicService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './StudentSuccess.css';

const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  return parts.slice(0, 2).map((p) => p[0]).join('').toUpperCase();
};

const Stars = ({ rating, label }) => {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  return (
    <div className="student-success-stars" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 24 24" className={`student-success-star${n <= value ? ' is-filled' : ''}`} fill={n <= value ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
        </svg>
      ))}
    </div>
  );
};

const StudentSuccess = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getReviews();
        if (!cancelled) setReviews(response?.data || []);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const textReviews = useMemo(() => reviews.filter((r) => r?.type !== 'video'), [reviews]);
  const videoReviews = useMemo(() => reviews.filter((r) => r?.type === 'video' && (r?.playbackUrl || r?.videoUrl)), [reviews]);

  const chips = useMemo(() => {
    // Reviews chip removed; Videos chip only when video data exists.
    // Only one section (reviews only) => no chips bar.
    if (videoReviews.length === 0) return [];
    return [{ id: 'videos', label: t('public.success.videos') }];
  }, [t, videoReviews.length]);

  return (
    <section className="student-success">
      <div className="student-success-container">
        <div className="student-success-head">
          <p className="student-success-eyebrow">{t('public.success.eyebrow')}</p>
          <h1 className="student-success-title">{t('public.success.title')}</h1>
          <p className="student-success-sub">{t('public.success.subtitle')}</p>
        </div>
      </div>

      <SectionChips
        items={chips}
        ariaLabel={t('public.success.title')}
        className="student-success-section-chips"
        getOffset={() => {
          const isDesktop = window.innerWidth >= 1024;
          const headerH = isDesktop ? 112 : 60;
          const chipsH = isDesktop ? 0 : 56;
          return headerH + chipsH + 12;
        }}
      />

      <div className="student-success-container">
        <div id="reviews" className="student-success-anchor-section">
          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{t('public.success.loadError')}</Banner>
          ) : null}

          {!loading && !error && textReviews.length === 0 ? (
            <div className="student-success-empty">
              <p>{t('public.success.empty')}</p>
            </div>
          ) : null}

          {!loading && !error && textReviews.length > 0 ? (
            <div className="student-success-grid">
              {textReviews.map((review) => {
                const id = review._id || review.id;
                const name = review.studentName || t('public.success.studentFallback');
                const level = review.level || review.courseLevel || review.courseName || review.levelLabel || '';
                const ratingValue = Math.max(0, Math.min(5, Number(review.rating) || 0));
                return (
                  <article key={id} className="student-success-card">
                    <div className="student-success-card-top">
                      <div className="student-success-avatar" aria-hidden="true">
                        <span>{getInitials(name)}</span>
                      </div>
                      <div className="student-success-meta">
                        <h2 className="student-success-name">{name}</h2>
                        {level ? <p className="student-success-level">{level}</p> : null}
                      </div>
                    </div>
                    <Stars rating={review.rating} label={t('public.success.ratingLabel', { value: new Intl.NumberFormat(lang || 'en').format(ratingValue) })} />
                    <p className="student-success-comment">{review.comment}</p>
                  </article>
                );
              })}
            </div>
          ) : null}
        </div>

        {videoReviews.length > 0 ? (
          <div id="videos" className="student-success-anchor-section student-success-videos">
            <div className="student-success-section-head">
              <h2 className="student-success-section-title">{t('public.success.videosTitle')}</h2>
              <p className="student-success-section-sub">{t('public.success.videosSubtitle')}</p>
            </div>
            <div className="student-success-videos-grid">
              {videoReviews.map((video) => {
                const name = video.studentName || t('public.success.studentFallback');
                const caption = video.caption || video.comment || '';
                const level = video.levelLabel || '';
                const src = video.playbackUrl || video.videoUrl || '';
                return (
                  <article key={video._id || video.id || name + caption} className="student-success-video-card">
                    <div className="student-success-video-media">
                      {src ? (
                        <video
                          className="student-success-video-el"
                          controls
                          preload="none"
                          playsInline
                          src={src}
                        />
                      ) : (
                        <div className="student-success-video-thumb student-success-video-thumb--placeholder" aria-hidden="true">
                          <span className="student-success-video-play-icon" aria-hidden="true">▶</span>
                        </div>
                      )}
                    </div>
                    <div className="student-success-video-body">
                      <h3 className="student-success-video-name">{name}</h3>
                      {level ? <p className="student-success-video-level">{level}</p> : null}
                      {caption ? <p className="student-success-video-caption">{caption}</p> : null}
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

export { StudentSuccess };
export default StudentSuccess;
