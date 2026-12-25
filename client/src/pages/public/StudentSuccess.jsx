import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { getReviews } from '../../services/publicService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './StudentSuccess.css';

const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  return parts.slice(0, 2).map((p) => p[0]).join('').toUpperCase();
};

const Stars = ({ rating }) => {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  return (
    <div className="student-success-stars" aria-label={`Rating ${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 24 24" className={`student-success-star${n <= value ? ' is-filled' : ''}`} fill={n <= value ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
        </svg>
      ))}
    </div>
  );
};

const StudentSuccess = () => {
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
          <p className="student-success-eyebrow">Student success</p>
          <h1 className="student-success-title">What our students say</h1>
          <p className="student-success-sub">Real feedback from students learning with us.</p>
        </div>

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{error?.message || 'We could not load reviews. Please try again.'}</Banner>
        ) : null}

        {!loading && !error && reviews.length === 0 ? (
          <div className="student-success-empty">
            <p>No reviews yet</p>
          </div>
        ) : null}

        {!loading && !error && reviews.length > 0 ? (
          <div className="student-success-grid">
            {reviews.map((review) => {
              const id = review._id || review.id;
              const name = review.studentName || 'Student';
              const level = review.level || review.courseLevel || review.courseName || '';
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
                  <Stars rating={review.rating} />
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
