import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { getBatchAttendance, listClasses } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminAttendance.css';

const TODAY = new Date().toISOString().split('T')[0];

const AdminAttendance = () => {
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [date, setDate] = useState(TODAY);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const loadBatches = async () => {
      try {
        const response = await listClasses();
        if (!cancelled) setBatches(response?.data || []);
      } catch (err) {
        if (!cancelled) setError(err);
      }
    };
    loadBatches();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!batchId) {
      setRows([]);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getBatchAttendance(batchId, date);
        if (!cancelled) setRows(response?.data || []);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [batchId, date]);

  return (
    <section className="admin-attendance">
      <div className="admin-attendance-container">
        <div className="glass-card admin-attendance-card">
          <h1 className="admin-attendance-title">Attendance</h1>

          <div className="admin-attendance-controls">
            <div className="admin-attendance-field">
              <label className="admin-attendance-label" htmlFor="admin-attendance-batch">Batch</label>
              <select
                id="admin-attendance-batch"
                className="admin-attendance-input"
                value={batchId}
                onChange={(event) => setBatchId(event.target.value)}
              >
                <option value="">Select a batch</option>
                {batches.map((batch) => (
                  <option key={batch.id || batch._id} value={batch.id || batch._id}>{batch.name}</option>
                ))}
              </select>
            </div>
            <div className="admin-attendance-field">
              <label className="admin-attendance-label" htmlFor="admin-attendance-date">Date</label>
              <input
                id="admin-attendance-date"
                className="admin-attendance-input"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load attendance. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && batchId && rows.length === 0 ? (
            <p className="admin-attendance-empty">No attendance records</p>
          ) : null}

          {!loading && !error && rows.length > 0 ? (
            <div className="admin-attendance-list">
              {rows.map((row) => (
                <div key={row.studentId} className="admin-attendance-row">
                  <span className="admin-attendance-name">{row.name}</span>
                  <span className="admin-attendance-status">{row.status}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminAttendance };
export default AdminAttendance;
