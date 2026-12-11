import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listReviews, approveReview, hideReview } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminReviews.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
};

const AdminReviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listReviews();
      setReviews(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAction = async (id, action) => {
    setActionId(id);
    setError(null);
    try {
      if (action === 'approve') await approveReview(id);
      else await hideReview(id);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  return (
    <section className="admin-reviews">
      <div className="admin-reviews-container">
        <div className="glass-card admin-reviews-card">
          <h1 className="admin-reviews-title">Reviews</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load reviews. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && reviews.length === 0 ? (
            <p className="admin-reviews-empty">No reviews</p>
          ) : null}

          {!loading && !error && reviews.length > 0 ? (
            <div className="admin-reviews-list">
              {reviews.map((review) => {
                const id = review.id || review._id;
                const approved = review.isApprovedForSite === true;
                return (
                  <div key={id} className="admin-reviews-item">
                    <p className="admin-reviews-item-text">Name: {review.studentName}</p>
                    <p className="admin-reviews-item-text">Rating: {review.rating}</p>
                    <p className="admin-reviews-item-text">Comment: {review.comment}</p>
                    <p className="admin-reviews-item-text">Date: {formatDate(review.createdAt)}</p>
                    <p className="admin-reviews-item-text">Status: {approved ? 'Approved' : 'Hidden'}</p>
                    <div className="admin-reviews-actions">
                      {!approved ? (
                        <Button variant="primary" disabled={actionId === id} onClick={() => handleAction(id, 'approve')}>
                          {actionId === id ? 'Approving...' : 'Approve'}
                        </Button>
                      ) : null}
                      {approved ? (
                        <Button variant="ghost" disabled={actionId === id} onClick={() => handleAction(id, 'hide')}>
                          {actionId === id ? 'Hiding...' : 'Hide'}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminReviews };
export default AdminReviews;