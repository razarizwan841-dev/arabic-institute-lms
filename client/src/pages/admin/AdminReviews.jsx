import { useEffect, useMemo, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { matchesQuery } from '../../utils/normalizeText';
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

// STEP REVIEWS-STATUS – ab server par apna `status` field hai
// (enum: pending | approved | hidden). Tabs aur counts isi field par chalte
// hain; updatedAt/createdAt wala split hata diya (migration dekhiye:
// server/seed/migrateReviewStatus.js).
// isApprovedForSite public site ke liye waisa hi rehta hai.
// Missing/legacy status ke liye fallback 'pending'.
const REVIEW_STATUS_VALUES = ['pending', 'approved', 'hidden'];
const classifyStatus = (review) => (
  REVIEW_STATUS_VALUES.includes(review?.status) ? review.status : 'pending'
);

const STATUS_LABEL_KEY = {
  pending: 'status.pending',
  approved: 'status.approved',
  hidden: 'status.hidden',
};

// STEP CARDS-SEARCH – review status -> PortalCard status tone
const STATUS_TONES = {
  pending: 'warn',
  approved: 'ok',
  hidden: 'danger',
};

const TAB_KEYS = ['pending', 'approved', 'hidden'];

const AdminReviews = () => {
  const t = useTranslate();
  const statusLabel = (status) => t(STATUS_LABEL_KEY[status] || 'status.unknown');
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null);
  const [success, setSuccess] = useState(null);

  // STEP REVIEWS-UI – tabs + search (student naam / comment)
  const [activeTab, setActiveTab] = useState('pending');
  const [query, setQuery] = useState('');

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

  // Approve / Unhide -> approveReview (dono same existing call); Hide -> hideReview
  const handleAction = async (id, action) => {
    setActionId(id);
    setError(null);
    setSuccess(null);
    try {
      if (action === 'hide') await hideReview(id);
      else await approveReview(id);
      setSuccess(
        action === 'hide'
          ? t('admin.reviews.hiddenMsg')
          : action === 'unhide'
            ? t('admin.reviews.unhiddenMsg')
            : t('admin.reviews.approvedMsg'),
      );
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  // Tab counts (poore data par, search se pehle)
  const counts = useMemo(() => {
    const totals = { pending: 0, approved: 0, hidden: 0 };
    reviews.forEach((review) => {
      totals[classifyStatus(review)] += 1;
    });
    return totals;
  }, [reviews]);

  // Search (student naam + comment) + current tab filter
  const search = query.trim();
  const visibleReviews = useMemo(() => reviews.filter((review) => {
    if (classifyStatus(review) !== activeTab) return false;
    // STEP CARDS-SEARCH – matchesQuery (normalizeText) se unified search
    return matchesQuery(`${review.studentName || ''} ${review.comment || ''}`, query);
  }), [reviews, activeTab, query]);

  return (
    <section className="admin-reviews">
      <div className="admin-reviews-container">
        <div className="glass-card admin-reviews-card">
          <h1 className="admin-reviews-title">{t('portal.title.reviews')}</h1>

          {success ? <Banner type="success">{success}</Banner> : null}

          {/* Search (student naam / comment) */}
          <div className="admin-reviews-toolbar">
            <ListSearch
              id="admin-reviews-search"
              value={query}
              onChange={setQuery}
              placeholder={t('admin.reviews.searchPlaceholder')}
              ariaLabel={t('admin.reviews.searchAria')}
            />
          </div>

          {/* Tabs: Pending / Approved / Hidden
              STEP REVIEWS-TABS-MOBILE – mobile par ek hi row (3 equal grid
              columns), 1024px+ par normal auto-width flex row.
              STEP REVIEWS-TAB-DOT – counts tab label mein nahi; Pending par
              sirf chhota dot (jab pending > 0). Counts list ke upar summary
              ke liye `counts` se aa rahe hain. */}
          <div className="admin-reviews-tabs" role="group" aria-label={t('admin.reviews.statusAria')}>
            {TAB_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className={`admin-reviews-tab${activeTab === key ? ' admin-reviews-tab--active' : ''}`}
                aria-pressed={activeTab === key}
                onClick={() => setActiveTab(key)}
              >
                <span className="admin-reviews-tab-label">{statusLabel(key)}</span>
                {key === 'pending' && counts.pending > 0 ? (
                  <span className="admin-reviews-tab-dot" aria-hidden="true" />
                ) : null}
              </button>
            ))}
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('admin.reviews.loadError')}</Banner>
          ) : null}

          {!loading && !error && reviews.length === 0 ? (
            <p className="admin-reviews-empty">{t('admin.reviews.empty')}</p>
          ) : null}

          {!loading && !error && reviews.length > 0 && visibleReviews.length === 0 ? (
            <p className="admin-reviews-empty">
              {search
                ? t('admin.reviews.emptyMatch', { query: query.trim() })
                : t('admin.reviews.emptyStatus', { status: statusLabel(activeTab).toLowerCase() })}
            </p>
          ) : null}

          {/* STEP REVIEWS-TAB-DOT – list ke upar chhota summary (sirf > 5) */}
          {!loading && !error && counts.pending > 5 ? (
            <p className="admin-reviews-pending-summary">{t('admin.reviews.pendingSummary', { count: counts.pending })}</p>
          ) : null}

          {!loading && !error && visibleReviews.length > 0 ? (
            <div className="admin-reviews-list">
              {visibleReviews.map((review) => {
                const id = review.id || review._id;
                const status = classifyStatus(review);
                return (
                  <PortalCard
                    key={id}
                    title={review.studentName}
                    status={statusLabel(status)}
                    tone={STATUS_TONES[status]}
                    chips={[
                      t('admin.reviews.rating', { rating: review.rating ?? '-' }),
                      t('admin.reviews.date', { date: formatDate(review.createdAt) }),
                    ]}
                    actions={
                      <>
                        {/* Pending: Approve + Hide */}
                        {status === 'pending' ? (
                          <Button
                            variant="primary"
                            disabled={actionId === id}
                            onClick={() => handleAction(id, 'approve')}
                          >
                            {actionId === id ? t('admin.reviews.approving') : t('admin.reviews.approve')}
                          </Button>
                        ) : null}
                        {/* Pending / Approved: Hide */}
                        {status !== 'hidden' ? (
                          <Button
                            variant="ghost"
                            disabled={actionId === id}
                            onClick={() => handleAction(id, 'hide')}
                          >
                            {actionId === id ? t('admin.reviews.hiding') : t('admin.reviews.hide')}
                          </Button>
                        ) : null}
                        {/* Hidden: Unhide (approveReview wahi existing call) */}
                        {status === 'hidden' ? (
                          <Button
                            variant="primary"
                            disabled={actionId === id}
                            onClick={() => handleAction(id, 'unhide')}
                          >
                            {actionId === id ? t('admin.reviews.unhiding') : t('admin.reviews.unhide')}
                          </Button>
                        ) : null}
                      </>
                    }
                  >
                    <p className="admin-reviews-item-comment">{t('admin.reviews.comment', { comment: review.comment || '' })}</p>
                  </PortalCard>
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
