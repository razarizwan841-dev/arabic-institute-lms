import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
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

  return (
    <section className="student-success">
      <div className="student-success-container">
        <div className="student-success-head">
          <p className="student-success-eyebrow">{t('public.success.eyebrow')}</p>
          <h1 className="student-success-title">{t('public.success.title')}</h1>
          <p className="student-success-sub">{t('public.success.subtitle')}</p>
        </div>

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{t('public.success.loadError')}</Banner>
        ) : null}

        {!loading && !error && reviews.length === 0 ? (
          <div className="student-success-empty">
            <p>{t('public.success.empty')}</p>
          </div>
        ) : null}

        {!loading && !error && reviews.length > 0 ? (
          <div className="student-success-grid">
            {reviews.map((review) => {
              const id = review._id || review.id;
              const name = review.studentName || t('public.success.studentFallback');
              const level = review.level || review.courseLevel || review.courseName || '';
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
    </section>
  );
};

export { StudentSuccess };
export default StudentSuccess;
