import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listBatches, getRoster, getAttendanceSheet, recordAttendance } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherAttendance.css';

const TODAY = new Date().toISOString().split('T')[0];

const STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'leave', label: 'Leave' }
];

const TeacherAttendance = () => {
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [date, setDate] = useState(TODAY);
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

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
    if (!batchId) {
      setRoster([]);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      setSuccess(null);
      try {
        const [rosterResponse, sheetResponse] = await Promise.all([
          getRoster(batchId),
          getAttendanceSheet(batchId, date)
        ]);
        if (cancelled) return;
        const statusMap = new Map((sheetResponse?.data || []).map((row) => [String(row.studentId), row.status]));
        setRoster((rosterResponse?.data || []).map((student) => ({
          id: student.id,
          name: student.name,
          status: statusMap.get(String(student.id)) || 'absent'
        })));
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [batchId, date]);

  const handleStatusChange = (studentId, status) => {
    setRoster((prev) => prev.map((student) => (
      student.id === studentId ? { ...student, status } : student
    )));
  };

  const handleSave = async () => {
    if (!batchId || roster.length === 0) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await recordAttendance(batchId, {
        date,
        records: roster.map((student) => ({ studentId: student.id, status: student.status }))
      });
      setSuccess('Attendance saved successfully.');
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="teacher-attendance">
      <div className="teacher-attendance-container">
        <div className="glass-card teacher-attendance-card">
          <h1 className="teacher-attendance-title">Attendance</h1>

          <div className="teacher-attendance-controls">
            <div className="teacher-attendance-field">
              <label className="teacher-attendance-label" htmlFor="teacher-attendance-batch">Batch</label>
              <select
                id="teacher-attendance-batch"
                className="teacher-attendance-input"
                value={batchId}
                onChange={(event) => setBatchId(event.target.value)}
              >
                <option value="">Select a batch</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>{batch.name}</option>
                ))}
              </select>
            </div>
            <div className="teacher-attendance-field">
              <label className="teacher-attendance-label" htmlFor="teacher-attendance-date">Date</label>
              <input
                id="teacher-attendance-date"
                className="teacher-attendance-input"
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

          {!loading && !error && success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          {!loading && !error && batchId && roster.length === 0 ? (
            <p className="teacher-attendance-empty">No students in this batch</p>
          ) : null}

          {!loading && !error && roster.length > 0 ? (
            <>
              <div className="teacher-attendance-list">
                {roster.map((student) => (
                  <div key={student.id} className="teacher-attendance-row">
                    <span className="teacher-attendance-name">{student.name}</span>
                    <div className="teacher-attendance-toggles">
                      {STATUSES.map((status) => (
                        <button
                          key={status.value}
                          type="button"
                          className={`teacher-attendance-toggle${student.status === status.value ? ' is-active' : ''}`}
                          onClick={() => handleStatusChange(student.id, status.value)}
                        >
                          {status.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <Button variant="primary" className="teacher-attendance-save" disabled={saving} onClick={handleSave}>
                {saving ? 'Saving...' : 'Save Attendance'}
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherAttendance };
export default TeacherAttendance;
