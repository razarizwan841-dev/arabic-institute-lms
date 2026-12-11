import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { getReviews } from '../../services/publicService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './StudentSuccess.css';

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
        <h1 className="student-success-title">Student Success</h1>

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{error?.message || 'We could not load reviews. Please try again.'}</Banner>
        ) : null}

        {!loading && !error && reviews.length === 0 ? (
          <div className="glass-card student-success-empty">
            <p>No reviews yet</p>
          </div>
        ) : null}

        {!loading && !error && reviews.length > 0 ? (
          <div className="student-success-grid">
            {reviews.map((review) => {
              const id = review._id || review.id;
              return (
                <div key={id} className="glass-card student-success-card">
                  <h3 className="student-success-name">{review.studentName}</h3>
                  <p className="student-success-rating">Rating: {review.rating}/5</p>
                  <p className="student-success-comment">{review.comment}</p>
                </div>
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