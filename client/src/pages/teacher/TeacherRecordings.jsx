import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useTranslate } from '../../hooks/useTranslate';
import { listBatches, listRecordings } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherRecordings.css';

const formatDate = (value, lang) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang || 'en', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
};

const formatSize = (bytes, lang) => {
  if (!bytes) return '—';
  const mb = bytes / (1024 * 1024);
  return `${new Intl.NumberFormat(lang || 'en', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(mb)} MB`;
};

const TeacherRecordings = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const loadBatches = async () => {
      try {
        const response = await listBatches({ limit: 100 });
        if (!cancelled) setBatches(response?.data || []);
      } catch (err) {
        if (!cancelled) setError(err);
      }
    };
    loadBatches();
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

  const statusLabel = (status) => {
    const normalized = String(status || '').toLowerCase();
    const map = {
      ready: 'status.ready',
      uploading: 'status.uploading',
      upload_failed: 'status.upload_failed',
      sent: 'status.sent',
    };
    const key = map[normalized];
    return key ? t(key) : (status || t('status.unknown'));
  };

  return (
    <section className="teacher-recordings">
      <div className="teacher-recordings-container">
        <div className="glass-card teacher-recordings-card">
          <h1 className="teacher-recordings-title">{t('teacher.recordings.title')}</h1>

          <div className="teacher-recordings-filter">
            <label className="teacher-recordings-label" htmlFor="teacher-recordings-batch">{t('teacher.recordings.batch')}</label>
            <select
              id="teacher-recordings-batch"
              className="teacher-recordings-input"
              value={batchId}
              onChange={(event) => setBatchId(event.target.value)}
            >
              <option value="">{t('teacher.recordings.allBatches')}</option>
              {batches.map((batch) => (
                <option key={batch.id || batch._id} value={batch.id || batch._id}>{batch.name}</option>
              ))}
            </select>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('teacher.recordings.loadError')}</Banner>
          ) : null}

          {!loading && !error && recordings.length === 0 ? (
            <p className="teacher-recordings-empty">{t('teacher.recordings.empty')}</p>
          ) : null}

          {!loading && !error && recordings.length > 0 ? (
            <div className="teacher-recordings-list">
              {recordings.map((recording) => {
                const id = recording.id || recording._id;
                return (
                  <div key={id} className="teacher-recordings-item">
                    <p className="teacher-recordings-item-text">{t('teacher.recordings.titleLabel', { title: recording.title })}</p>
                    <p className="teacher-recordings-item-text">{t('teacher.recordings.dateLabel', { date: formatDate(recording.classDate, lang) })}</p>
                    <p className="teacher-recordings-item-text">{t('teacher.recordings.statusLabel', { status: statusLabel(recording.status) })}</p>
                    <p className="teacher-recordings-item-text">{t('teacher.recordings.visibleLabel', { value: recording.isVisible ? t('common.yes') : t('common.no') })}</p>
                    <p className="teacher-recordings-item-text">{t('teacher.recordings.sizeLabel', { size: formatSize(recording.fileSizeBytes, lang) })}</p>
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

export { TeacherRecordings };
export default TeacherRecordings;
