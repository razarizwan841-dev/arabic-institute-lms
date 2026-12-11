import { useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { requestMyLeave } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherMyLeave.css';

const TODAY = new Date().toISOString().split('T')[0];

const TeacherMyLeave = () => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [date, setDate] = useState(TODAY);
  const [reason, setReason] = useState('');
  const [leaves, setLeaves] = useState([]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await requestMyLeave({ date, reason });
      setLeaves((prev) => [response?.data, ...prev].filter(Boolean));
      setReason('');
      setSuccess('Leave request submitted.');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="teacher-my-leave">
      <div className="teacher-my-leave-container">
        <div className="glass-card teacher-my-leave-card">
          <h1 className="teacher-my-leave-title">My Leave</h1>

          {submitting ? <Loader /> : null}

          {!submitting && error ? (
            <Banner type="error">{error?.message || 'We could not submit your leave request. Please try again.'}</Banner>
          ) : null}

          {!submitting && success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          <form className="teacher-my-leave-form" onSubmit={handleSubmit}>
            <div className="teacher-my-leave-field">
              <label className="teacher-my-leave-label" htmlFor="teacher-my-leave-date">Date</label>
              <input
                id="teacher-my-leave-date"
                className="teacher-my-leave-input"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </div>
            <div className="teacher-my-leave-field">
              <label className="teacher-my-leave-label" htmlFor="teacher-my-leave-reason">Reason</label>
              <textarea
                id="teacher-my-leave-reason"
                className="teacher-my-leave-input"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Reason for leave"
              />
            </div>
            <Button type="submit" variant="primary" className="teacher-my-leave-submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Request Leave'}
            </Button>
          </form>

          {leaves.length === 0 ? (
            <p className="teacher-my-leave-empty">No leave requests yet</p>
          ) : (
            <div className="teacher-my-leave-list">
              {leaves.map((leave, index) => (
                <div key={leave?._id || leave?.id || index} className="teacher-my-leave-item">
                  <p className="teacher-my-leave-item-text">Date: {leave?.date ? new Date(leave.date).toLocaleDateString() : '—'}</p>
                  {leave?.leaveReason ? <p className="teacher-my-leave-item-text">Reason: {leave.leaveReason}</p> : null}
                  <span className="teacher-my-leave-badge">{leave?.leaveStatus || 'pending'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export { TeacherMyLeave };
export default TeacherMyLeave;