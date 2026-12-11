import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { listClasses, listRecordings } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './AdminRecordings.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
};

const AdminRecordings = () => {
  const [classes, setClasses] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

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
          <h1 className="admin-recordings-title">Recordings</h1>

          <div className="admin-recordings-filter">
            <label className="admin-recordings-label" htmlFor="admin-recordings-batch">Batch</label>
            <select
              id="admin-recordings-batch"
              className="admin-recordings-input"
              value={batchId}
              onChange={(event) => setBatchId(event.target.value)}
            >
              <option value="">All batches</option>
              {classes.map((batch) => (
                <option key={batch.id || batch._id} value={batch.id || batch._id}>{batch.name}</option>
              ))}
            </select>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load recordings. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && recordings.length === 0 ? (
            <p className="admin-recordings-empty">No recordings yet</p>
          ) : null}

          {!loading && !error && recordings.length > 0 ? (
            <div className="admin-recordings-list">
              {recordings.map((recording) => {
                const id = recording.id || recording._id;
                return (
                  <div key={id} className="admin-recordings-item">
                    <p className="admin-recordings-item-text">Title: {recording.title}</p>
                    <p className="admin-recordings-item-text">Date: {formatDate(recording.classDate)}</p>
                    <p className="admin-recordings-item-text">Status: {recording.status}</p>
                    <p className="admin-recordings-item-text">Visible: {String(recording.isVisible)}</p>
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