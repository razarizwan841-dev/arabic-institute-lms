import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useTranslate } from '../../hooks/useTranslate';
import { listClasses, listRecordings } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './AdminRecordings.css';

// REVIEW: Portal i18n strings - verify Urdu/Arabic with native review.
const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString();
};

const STATUS_KEY = {
  active: 'status.active',
  pending: 'status.pending',
  approved: 'status.approved',
  rejected: 'status.rejected',
  hidden: 'status.hidden',
  visible: 'status.visible',
  processing: 'admin.recordings.statusProcessing',
};

const AdminRecordings = () => {
  const t = useTranslate();
  const [classes, setClasses] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const statusLabel = (status) => {
    const key = STATUS_KEY[String(status || '').toLowerCase()];
    return key ? t(key) : (status || t('status.unknown'));
  };

  useEffect(() => {
    let cancelled = false;
    const loadClasses = async () => {
      try {
        const response = await listClasses();
        if (!cancelled) setClasses(response?.data || []);
      } catch (err) {
        if (!cancelled) setError(err);
      }
    };
    loadClasses();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await listRecordings(batchId ? { batchId } : {});
        if (!cancelled) setRecordings(response?.data || []);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [batchId]);

  return (
    <section className="admin-recordings">
      <div className="admin-recordings-container">
        <div className="glass-card admin-recordings-card">
          <h1 className="admin-recordings-title">{t('portal.title.recordings')}</h1>

          <div className="admin-recordings-filter">
            <label className="admin-recordings-label" htmlFor="admin-recordings-batch">{t('admin.attendance.batch')}</label>
            <select
              id="admin-recordings-batch"
              className="admin-recordings-input"
              value={batchId}
              onChange={(event) => setBatchId(event.target.value)}
            >
              <option value="">{t('admin.recordings.allBatches')}</option>
              {classes.map((batch) => (
                <option key={batch.id || batch._id} value={batch.id || batch._id}>{batch.name}</option>
              ))}
            </select>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('admin.recordings.loadError')}</Banner>
          ) : null}

          {!loading && !error && recordings.length === 0 ? (
            <p className="admin-recordings-empty">{t('admin.recordings.empty')}</p>
          ) : null}

          {!loading && !error && recordings.length > 0 ? (
            <div className="admin-recordings-list">
              {recordings.map((recording) => {
                const id = recording.id || recording._id;
                return (
                  <div key={id} className="admin-recordings-item">
                    <p className="admin-recordings-item-text">{t('admin.recordings.titleLabel', { title: recording.title || '-' })}</p>
                    <p className="admin-recordings-item-text">{t('admin.recordings.dateLabel', { date: formatDate(recording.classDate) })}</p>
                    <p className="admin-recordings-item-text">{t('admin.recordings.statusLabel', { status: statusLabel(recording.status) })}</p>
                    <p className="admin-recordings-item-text">{t('admin.recordings.visibleLabel', { value: recording.isVisible ? t('common.yes') : t('common.no') })}</p>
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

export { AdminRecordings };
export default AdminRecordings;
