import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { matchesQuery } from '../../utils/normalizeText';
import {
  listReviews,
  approveReview,
  hideReview,
  deleteReview,
  getReviewVideoUsage,
  presignReviewVideo,
  confirmReviewVideo,
} from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminReviews.css';

const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString();
};

const REVIEW_STATUS_VALUES = ['pending', 'approved', 'hidden'];
const classifyStatus = (review) => (
  REVIEW_STATUS_VALUES.includes(review?.status) ? review.status : 'pending'
);

const STATUS_LABEL_KEY = {
  pending: 'status.pending',
  approved: 'status.approved',
  hidden: 'status.hidden',
};

const STATUS_TONES = {
  pending: 'warn',
  approved: 'ok',
  hidden: 'danger',
};

const TAB_KEYS = ['pending', 'approved', 'hidden'];
const MAX_VIDEO_MB = 30;
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

const formatMb = (bytes) => `${(Number(bytes || 0) / (1024 * 1024)).toFixed(1)} MB`;
const formatGb = (bytes) => `${(Number(bytes || 0) / (1024 * 1024 * 1024)).toFixed(2)} GB`;

const uploadToSignedUrl = (url, file, onProgress) => new Promise((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.open('PUT', url);
  xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
  xhr.upload.onprogress = (evt) => {
    if (!evt.lengthComputable) return;
    const pct = Math.round((evt.loaded / evt.total) * 100);
    onProgress(pct);
  };
  xhr.onload = () => {
    if (xhr.status >= 200 && xhr.status < 300) resolve();
    else reject(new Error('Upload failed'));
  };
  xhr.onerror = () => reject(new Error('Upload failed'));
  xhr.send(file);
});

const AdminReviews = () => {
  const t = useTranslate();
  const statusLabel = (status) => t(STATUS_LABEL_KEY[status] || 'status.unknown');
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null);
  const [success, setSuccess] = useState(null);

  const [activeTab, setActiveTab] = useState('pending');
  const [query, setQuery] = useState('');

  // Video add sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [usage, setUsage] = useState(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [videoName, setVideoName] = useState('');
  const [videoLevel, setVideoLevel] = useState('');
  const [videoCaption, setVideoCaption] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [videoError, setVideoError] = useState(null);
  const fileRef = useRef(null);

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

  const loadUsage = async () => {
    setUsageLoading(true);
    try {
      const res = await getReviewVideoUsage();
      setUsage(res?.data || null);
    } catch {
      setUsage(null);
    } finally {
      setUsageLoading(false);
    }
  };

  const resetVideoForm = () => {
    setVideoName('');
    setVideoLevel('');
    setVideoCaption('');
    setVideoFile(null);
    setUploadProgress(0);
    setVideoError(null);
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoPreviewUrl('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const openSheet = async () => {
    resetVideoForm();
    setSheetOpen(true);
    await loadUsage();
  };

  const closeSheet = () => {
    if (uploading) return;
    setSheetOpen(false);
    resetVideoForm();
  };

  const handleAction = async (id, action) => {
    setActionId(id);
    setError(null);
    setSuccess(null);
    try {
      if (action === 'hide') await hideReview(id);
      else if (action === 'delete') await deleteReview(id);
      else await approveReview(id);
      setSuccess(
        action === 'hide'
          ? t('admin.reviews.hiddenMsg')
          : action === 'unhide'
            ? t('admin.reviews.unhiddenMsg')
            : action === 'delete'
              ? t('admin.reviews.deletedMsg')
              : t('admin.reviews.approvedMsg'),
      );
      await load();
      if (sheetOpen) await loadUsage();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id) => {
    const ok = window.confirm(t('admin.reviews.deleteConfirm'));
    if (!ok) return;
    await handleAction(id, 'delete');
  };

  const handleVideoFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setVideoError(null);
    if (videoPreviewUrl) {
      URL.revokeObjectURL(videoPreviewUrl);
      setVideoPreviewUrl('');
    }
    setVideoFile(file);
    if (file) {
      setVideoPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleVideoSubmit = async (e) => {
    e.preventDefault();
    setVideoError(null);

    const name = videoName.trim();
    if (!name) { setVideoError({ message: t('admin.reviews.videoNameRequired') }); return; }
    if (!videoFile) { setVideoError({ message: t('admin.reviews.videoFileRequired') }); return; }
    if (!ALLOWED_VIDEO_TYPES.includes(videoFile.type)) {
      setVideoError({ message: t('admin.reviews.videoTypeError') });
      return;
    }
    const maxBytes = MAX_VIDEO_MB * 1024 * 1024;
    if (videoFile.size > maxBytes) {
      setVideoError({ message: t('admin.reviews.videoTooLarge', { max: MAX_VIDEO_MB }) });
      return;
    }
    if (usage?.blocked) {
      setVideoError({ message: t('admin.reviews.videoQuotaBlocked') });
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const presignRes = await presignReviewVideo({
        contentType: videoFile.type,
        sizeBytes: videoFile.size,
        fileName: videoFile.name,
      });
      const presign = presignRes?.data;
      if (!presign?.url || !presign?.uploadKey) throw new Error('Presign failed');

      await uploadToSignedUrl(presign.url, videoFile, setUploadProgress);

      await confirmReviewVideo({
        uploadKey: presign.uploadKey,
        studentName: name,
        caption: videoCaption.trim(),
        levelLabel: videoLevel.trim(),
        contentType: videoFile.type,
        sizeBytes: videoFile.size,
      });

      setSuccess(t('admin.reviews.videoAdded'));
      setSheetOpen(false);
      resetVideoForm();
      await load();
      await loadUsage();
    } catch (err) {
      const code = err?.code || err?.data?.error?.code;
      if (code === 'VIDEO_LIMIT_REACHED') {
        setVideoError({ message: t('admin.reviews.videoQuotaBlocked') });
      } else if (err?.status === 413 || code === 'FILE_TOO_LARGE') {
        setVideoError({ message: t('admin.reviews.videoTooLarge', { max: MAX_VIDEO_MB }) });
      } else {
        setVideoError(err);
      }
    } finally {
      setUploading(false);
    }
  };

  const counts = useMemo(() => {
    const totals = { pending: 0, approved: 0, hidden: 0 };
    reviews.forEach((review) => {
      totals[classifyStatus(review)] += 1;
    });
    return totals;
  }, [reviews]);

  const search = query.trim();
  const visibleReviews = useMemo(() => reviews.filter((review) => {
    if (classifyStatus(review) !== activeTab) return false;
    return matchesQuery(`${review.studentName || ''} ${review.comment || ''} ${review.caption || ''} ${review.levelLabel || ''}`, query);
  }), [reviews, activeTab, query]);

  const usagePercent = usage ? Math.min(100, Math.max(usage.count / Math.max(usage.maxCount || 1, 1), usage.bytes / Math.max(usage.maxBytes || 1, 1)) * 100) : 0;

  return (
    <section className="admin-reviews">
      <div className="admin-reviews-container">
        <div className="glass-card admin-reviews-card">
          <div className="admin-reviews-head">
            <h1 className="admin-reviews-title">{t('portal.title.reviews')}</h1>
            <Button variant="primary" type="button" onClick={openSheet}>{t('admin.reviews.addVideo')}</Button>
          </div>

          {success ? <Banner type="success">{success}</Banner> : null}

          <div className="admin-reviews-toolbar">
            <ListSearch
              id="admin-reviews-search"
              value={query}
              onChange={setQuery}
              placeholder={t('admin.reviews.searchPlaceholder')}
              ariaLabel={t('admin.reviews.searchAria')}
            />
          </div>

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

          {!loading && !error && counts.pending > 5 ? (
            <p className="admin-reviews-pending-summary">{t('admin.reviews.pendingSummary', { count: counts.pending })}</p>
          ) : null}

          {!loading && !error && visibleReviews.length > 0 ? (
            <div className="admin-reviews-list">
              {visibleReviews.map((review) => {
                const id = review.id || review._id;
                const status = classifyStatus(review);
                const isVideo = review.type === 'video';
                return (
                  <PortalCard
                    key={id}
                    title={review.studentName}
                    status={statusLabel(status)}
                    tone={STATUS_TONES[status]}
                    chips={[
                      isVideo ? t('admin.reviews.videoBadge') : t('admin.reviews.textBadge'),
                      ...(review.levelLabel ? [review.levelLabel] : []),
                      ...(!isVideo ? [t('admin.reviews.rating', { rating: review.rating ?? '-' })] : []),
                      t('admin.reviews.date', { date: formatDate(review.createdAt) }),
                    ]}
                    actions={
                      <>
                        {status === 'pending' ? (
                          <Button variant="primary" disabled={actionId === id} onClick={() => handleAction(id, 'approve')}>
                            {actionId === id ? t('admin.reviews.approving') : t('admin.reviews.approve')}
                          </Button>
                        ) : null}
                        {status !== 'hidden' ? (
                          <Button variant="ghost" disabled={actionId === id} onClick={() => handleAction(id, 'hide')}>
                            {actionId === id ? t('admin.reviews.hiding') : t('admin.reviews.hide')}
                          </Button>
                        ) : null}
                        {status === 'hidden' ? (
                          <Button variant="primary" disabled={actionId === id} onClick={() => handleAction(id, 'unhide')}>
                            {actionId === id ? t('admin.reviews.unhiding') : t('admin.reviews.unhide')}
                          </Button>
                        ) : null}
                        <Button variant="ghost" disabled={actionId === id} onClick={() => handleDelete(id)}>
                          {t('admin.reviews.delete')}
                        </Button>
                      </>
                    }
                  >
                    <p className="admin-reviews-item-comment">
                      {isVideo ? (review.caption || review.comment || '') : t('admin.reviews.comment', { comment: review.comment || '' })}
                    </p>
                  </PortalCard>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {sheetOpen ? (
        <div className="admin-reviews-sheet-overlay" role="dialog" aria-modal="true" aria-label={t('admin.reviews.addVideo')}>
          <button type="button" className="admin-reviews-sheet-backdrop" aria-label={t('common.close')} onClick={closeSheet} />
          <div className="admin-reviews-sheet">
            <div className="admin-reviews-sheet-handle" aria-hidden="true" />
            <div className="admin-reviews-sheet-head">
              <div>
                <p className="admin-reviews-sheet-title">{t('admin.reviews.addVideo')}</p>
                <p className="admin-reviews-sheet-sub">{t('admin.reviews.addVideoSub')}</p>
              </div>
              <button type="button" className="admin-reviews-sheet-close" onClick={closeSheet} aria-label={t('common.close')} disabled={uploading}>×</button>
            </div>

            {usageLoading ? <Loader /> : null}
            {usage ? (
              <div className="admin-reviews-usage">
                <div className="admin-reviews-usage-row">
                  <span>{t('admin.reviews.usageVideos', { count: usage.count, max: usage.maxCount })}</span>
                  <span>{t('admin.reviews.usageBytes', { used: formatMb(usage.bytes), max: formatGb(usage.maxBytes) })}</span>
                </div>
                <div className="admin-reviews-usage-track" aria-hidden="true">
                  <div className={`admin-reviews-usage-bar${usage.blocked ? ' is-blocked' : usage.warn ? ' is-warn' : ''}`} style={{ width: `${Math.min(100, usagePercent)}%` }} />
                </div>
                {usage.warn && !usage.blocked ? <p className="admin-reviews-usage-note is-warn">{t('admin.reviews.videoQuotaWarn')}</p> : null}
                {usage.blocked ? <p className="admin-reviews-usage-note is-blocked">{t('admin.reviews.videoQuotaBlocked')}</p> : null}
              </div>
            ) : null}

            {videoError ? <Banner type="error">{videoError?.message || t('admin.reviews.videoUploadError')}</Banner> : null}

            <form className="admin-reviews-video-form" onSubmit={handleVideoSubmit}>
              <label className="admin-reviews-field">
                <span className="admin-reviews-label">{t('admin.reviews.videoStudentName')}</span>
                <input className="admin-reviews-input" value={videoName} onChange={(e) => setVideoName(e.target.value)} required disabled={uploading} />
              </label>
              <label className="admin-reviews-field">
                <span className="admin-reviews-label">{t('admin.reviews.videoLevel')}</span>
                <input className="admin-reviews-input" value={videoLevel} onChange={(e) => setVideoLevel(e.target.value)} disabled={uploading} />
              </label>
              <label className="admin-reviews-field">
                <span className="admin-reviews-label">{t('admin.reviews.videoCaption')}</span>
                <textarea className="admin-reviews-input admin-reviews-textarea" value={videoCaption} onChange={(e) => setVideoCaption(e.target.value)} rows={3} disabled={uploading} />
              </label>
              <label className="admin-reviews-field">
                <span className="admin-reviews-label">{t('admin.reviews.videoFile')}</span>
                <input ref={fileRef} className="admin-reviews-input" type="file" accept="video/mp4,video/webm,video/quicktime" onChange={handleVideoFileChange} disabled={uploading} />
              </label>

              {videoPreviewUrl ? (
                <div className="admin-reviews-video-preview">
                  <video src={videoPreviewUrl} controls preload="metadata" playsInline className="admin-reviews-video-preview-el" />
                </div>
              ) : null}

              {uploading ? (
                <div className="admin-reviews-upload-progress">
                  <div className="admin-reviews-usage-track" aria-hidden="true">
                    <div className="admin-reviews-usage-bar" style={{ width: `${uploadProgress}%` }} />
                  </div>
                  <p className="admin-reviews-upload-progress-text">{t('admin.reviews.uploading', { progress: uploadProgress })}</p>
                </div>
              ) : null}

              <div className="admin-reviews-sheet-actions">
                <Button type="button" variant="ghost" onClick={closeSheet} disabled={uploading}>{t('common.cancel')}</Button>
                <Button type="submit" variant="primary" disabled={uploading || usage?.blocked}>
                  {uploading ? t('admin.reviews.uploadingShort') : t('admin.reviews.uploadVideo')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
};

export { AdminReviews };
export default AdminReviews;
