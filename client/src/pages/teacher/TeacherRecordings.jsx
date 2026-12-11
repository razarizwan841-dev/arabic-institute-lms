import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { listBatches, listRecordings } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherRecordings.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
};

const formatSize = (bytes) => {
  if (!bytes) return '—';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
};

const TeacherRecordings = () => {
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

  return (
    <section className="teacher-recordings">
      <div className="teacher-recordings-container">
        <div className="glass-card teacher-recordings-card">
          <h1 className="teacher-recordings-title">Recordings</h1>

          <div className="teacher-recordings-filter">
            <label className="teacher-recordings-label" htmlFor="teacher-recordings-batch">Batch</label>
            <select
              id="teacher-recordings-batch"
              className="teacher-recordings-input"
              value={batchId}
              onChange={(event) => setBatchId(event.target.value)}
            >
              <option value="">All batches</option>
              {batches.map((batch) => (
                <option key={batch.id || batch._id} value={batch.id || batch._id}>{batch.name}</option>
              ))}
            </select>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load recordings. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && recordings.length === 0 ? (
            <p className="teacher-recordings-empty">No recordings yet</p>
          ) : null}

          {!loading && !error && recordings.length > 0 ? (
            <div className="teacher-recordings-list">
              {recordings.map((recording) => {
                const id = recording.id || recording._id;
                return (
                  <div key={id} className="teacher-recordings-item">
                    <p className="teacher-recordings-item-text">Title: {recording.title}</p>
                    <p className="teacher-recordings-item-text">Date: {formatDate(recording.classDate)}</p>
                    <p className="teacher-recordings-item-text">Status: {recording.status}</p>
                    <p className="teacher-recordings-item-text">Visible: {String(recording.isVisible)}</p>
                    <p className="teacher-recordings-item-text">Size: {formatSize(recording.fileSizeBytes)}</p>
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