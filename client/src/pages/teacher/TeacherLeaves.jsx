import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listLeaves, updateLeaveDecision } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherLeaves.css';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' }
];

const TeacherLeaves = () => {
  const [leaves, setLeaves] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null);
  const [feedbackMap, setFeedbackMap] = useState({});

  const loadLeaves = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listLeaves(statusFilter === 'all' ? undefined : statusFilter);
      setLeaves(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaves();
  }, [statusFilter]);

  const handleDecision = async (leave, decision) => {
    setActionId(leave._id || leave.id);
    setError(null);
    try {
      await updateLeaveDecision(leave._id || leave.id, {
        decision: decision === 'approved' ? 'Approved' : 'Rejected',
        reason: feedbackMap[leave._id || leave.id] || undefined
      });
      await loadLeaves();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  return (
    <section className="teacher-leaves">
      <div className="teacher-leaves-container">
        <div className="glass-card teacher-leaves-card">
          <h1 className="teacher-leaves-title">Leave Requests</h1>

          <div className="teacher-leaves-filter">
            <label className="teacher-leaves-label" htmlFor="teacher-leaves-status">Status</label>
            <select
              id="teacher-leaves-status"
              className="teacher-leaves-input"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load leave requests. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && leaves.length === 0 ? (
            <p className="teacher-leaves-empty">No leave requests</p>
          ) : null}

          {!loading && !error && leaves.length > 0 ? (
            <div className="teacher-leaves-list">
              {leaves.map((leave) => {
                const id = leave._id || leave.id;
                const isPending = leave.leaveStatus === 'pending';
                return (
                  <div key={id} className="teacher-leaves-item">
                    <p className="teacher-leaves-item-text">Student: {leave.userId}</p>
                    <p className="teacher-leaves-item-text">Date: {new Date(leave.date).toLocaleDateString()}</p>
                    <p className="teacher-leaves-item-text">Reason: {leave.leaveReason || '—'}</p>
                    <p className="teacher-leaves-item-text">Status: {leave.leaveStatus || 'pending'}</p>
                    {isPending ? (
                      <>
                        <div className="teacher-leaves-feedback">
                          <input
                            className="teacher-leaves-input"
                            type="text"
                            placeholder="Feedback (optional)"
                            value={feedbackMap[id] || ''}
                            onChange={(event) => setFeedbackMap((prev) => ({ ...prev, [id]: event.target.value }))}
                          />
                        </div>
                        <div className="teacher-leaves-actions">
                          <Button variant="primary" disabled={actionId === id} onClick={() => handleDecision(leave, 'approved')}>
                            {actionId === id ? 'Approving...' : 'Approve'}
                          </Button>
                          <Button variant="ghost" disabled={actionId === id} onClick={() => handleDecision(leave, 'rejected')}>
                            Reject
                          </Button>
                        </div>
                      </>
                    ) : null}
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

export { TeacherLeaves };
export default TeacherLeaves;
