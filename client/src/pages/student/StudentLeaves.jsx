import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { requestLeave, listMyLeaves } from '../../services/studentService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentLeaves.css';

const TODAY = new Date().toISOString().split('T')[0];

const StudentLeaves = () => {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [date, setDate] = useState(TODAY);
  const [reason, setReason] = useState('');

  const loadLeaves = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listMyLeaves();
      setLeaves(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaves();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await requestLeave({ date, reason });
      setReason('');
      setSuccess('Leave request submitted.');
      await loadLeaves();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const badgeClass = (status) => `student-leaves-badge student-leaves-badge-${status || 'pending'}`;

  return (
    <section className="student-leaves">
      <div className="student-leaves-container">
        <div className="glass-card student-leaves-card">
          <h1 className="student-leaves-title">Leave Requests</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your leave requests. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          <form className="student-leaves-form" onSubmit={handleSubmit}>
            <div className="student-leaves-field">
              <label className="student-leaves-label" htmlFor="student-leave-date">Date</label>
              <input
                id="student-leave-date"
                className="student-leaves-input"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </div>
            <div className="student-leaves-field">
              <label className="student-leaves-label" htmlFor="student-leave-reason">Reason</label>
              <textarea
                id="student-leave-reason"
                className="student-leaves-input"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Reason for leave"
              />
            </div>
            <Button type="submit" variant="primary" className="student-leaves-submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Request Leave'}
            </Button>
          </form>

          {!loading && !error && leaves.length === 0 ? (
            <p className="student-leaves-empty">No leave requests yet</p>
          ) : null}

          {!loading && !error && leaves.length > 0 ? (
            <div className="student-leaves-list">
              {leaves.map((leave) => (
                <div key={leave._id || leave.id} className="student-leaves-item">
                  <p className="student-leaves-item-text">Date: {new Date(leave.date).toLocaleDateString()}</p>
                  {leave.leaveReason ? <p className="student-leaves-item-text">Reason: {leave.leaveReason}</p> : null}
                  <span className={badgeClass(leave.leaveStatus)}>{leave.leaveStatus || 'pending'}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { StudentLeaves };
export default StudentLeaves;
