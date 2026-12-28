import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { useTranslate } from '../../hooks/useTranslate';
import { requestLeave, listMyLeaves } from '../../services/studentService';
import { formatDate } from '../../utils/formatDate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentLeaves.css';

const TODAY = new Date().toISOString().split('T')[0];

const STATUS_KEY = {
  pending: 'status.pending',
  approved: 'status.approved',
  rejected: 'status.rejected',
};

const getStatusKey = (status) => STATUS_KEY[String(status || '').toLowerCase()] || 'status.pending';

const StudentLeaves = () => {
  const t = useTranslate();
  const lang = t.lang;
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
      setSuccess(t('student.leaves.submitSuccess'));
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
          <h1 className="student-leaves-title">{t('student.leaves.title')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('student.leaves.loadError')}</Banner>
          ) : null}

          {!loading && !error && success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          <form className="student-leaves-form" onSubmit={handleSubmit}>
            <div className="student-leaves-field">
              <label className="student-leaves-label" htmlFor="student-leave-date">{t('student.leaves.date')}</label>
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
              <label className="student-leaves-label" htmlFor="student-leave-reason">{t('student.leaves.reason')}</label>
              <textarea
                id="student-leave-reason"
                className="student-leaves-input"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t('student.leaves.reasonPlaceholder')}
              />
            </div>
            <Button type="submit" variant="primary" className="student-leaves-submit" disabled={submitting}>
              {submitting ? t('common.submitting') : t('student.leaves.submit')}
            </Button>
          </form>

          {!loading && !error && leaves.length === 0 ? (
            <p className="student-leaves-empty">{t('student.leaves.empty')}</p>
          ) : null}

          {!loading && !error && leaves.length > 0 ? (
            <div className="student-leaves-list">
              {leaves.map((leave) => {
                const status = String(leave.leaveStatus || 'pending').toLowerCase();
                return (
                  <div key={leave._id || leave.id} className="student-leaves-item">
                    <p className="student-leaves-item-text">{t('student.leaves.itemDate')}: {formatDate(leave.date, lang) || '-'}</p>
                    {leave.leaveReason ? <p className="student-leaves-item-text">{t('student.leaves.itemReason')}: {leave.leaveReason}</p> : null}
                    <span className={badgeClass(status)}>{t(getStatusKey(status))}</span>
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

export { StudentLeaves };
export default StudentLeaves;
