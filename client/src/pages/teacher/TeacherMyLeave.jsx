import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { useTranslate } from '../../hooks/useTranslate';
import { listMyLeaves, requestMyLeave } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherMyLeave.css';
import './TeacherMyAttendance.css';

const STATUS_KEY = {
  pending: 'status.pending',
  approved: 'status.approved',
  rejected: 'status.rejected',
};

const formatDate = (value, lang) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang || 'en', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
};

const TeacherMyLeavePanel = ({ onLeaveCreated }) => {
  const t = useTranslate();
  const lang = t.lang;
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [leaves, setLeaves] = useState([]);
  const [sheetOpen, setSheetOpen] = useState(false);

  const statusLabel = (status) => {
    const key = STATUS_KEY[String(status || '').toLowerCase()] || 'status.pending';
    return t(key);
  };

  const loadLeaves = async () => {
    setLoading(true);
    try {
      const res = await listMyLeaves();
      setLeaves(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadLeaves(); }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await requestMyLeave({ date, reason });
      const created = response?.data;
      if (created) setLeaves((prev) => [created, ...prev]);
      else await loadLeaves();
      setReason('');
      setSuccess(t('teacher.leave.submitSuccess'));
      setSheetOpen(false);
      if (onLeaveCreated) onLeaveCreated();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="teacher-my-leave-panel">
      {error ? <Banner type="error">{error?.message || t('teacher.leave.loadError')}</Banner> : null}
      {success ? <Banner type="success">{success}</Banner> : null}

      <div className="teacher-my-attendance-actions">
        <Button type="button" variant="primary" onClick={() => { setError(null); setSuccess(null); setSheetOpen(true); }}>
          {t('teacher.leave.requestCta')}
        </Button>
      </div>

      {loading ? <Loader /> : null}

      {!loading && leaves.length === 0 ? (
        <p className="teacher-my-leave-empty">{t('teacher.leave.empty')}</p>
      ) : null}

      {!loading && leaves.length > 0 ? (
        <div className="teacher-my-leave-list">
          {leaves.map((leave, index) => (
            <div key={leave?._id || leave?.id || index} className="teacher-my-leave-item">
              <div className="teacher-my-leave-item-row">
                <p className="teacher-my-leave-item-text">{t('teacher.leave.dateLabel', { date: formatDate(leave?.date, lang) })}</p>
                <span className={`teacher-my-attendance-pill teacher-my-attendance-pill--${leave?.leaveStatus === 'approved' ? 'ok' : leave?.leaveStatus === 'rejected' ? 'danger' : 'warn'}`}>
                  {statusLabel(leave?.leaveStatus)}
                </span>
              </div>
              {leave?.reason || leave?.leaveReason ? <p className="teacher-my-leave-item-text">{t('teacher.leave.reasonLabel', { reason: leave?.reason || leave?.leaveReason })}</p> : null}
            </div>
          ))}
        </div>
      ) : null}

      {sheetOpen ? (
        <div className="teacher-my-leave-sheet is-open" role="dialog" aria-modal="true" aria-label={t('teacher.leave.sheetTitle')}>
          <button className="teacher-my-leave-sheet-backdrop" type="button" aria-label={t('common.close')} onClick={() => !submitting && setSheetOpen(false)} />
          <div className="teacher-my-leave-sheet-card">
            <div className="teacher-my-leave-sheet-handle" aria-hidden="true" />
            <header className="teacher-my-leave-sheet-head">
              <p className="teacher-my-leave-sheet-name">{t('teacher.leave.sheetTitle')}</p>
              <button className="teacher-my-leave-sheet-close" type="button" aria-label={t('common.close')} onClick={() => !submitting && setSheetOpen(false)} disabled={submitting}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </header>
            <form className="teacher-my-leave-sheet-form" onSubmit={handleSubmit}>
              <div className="teacher-my-leave-sheet-body">
                {error ? <Banner type="error">{error?.message || t('teacher.leave.submitError')}</Banner> : null}
                <div className="teacher-my-leave-field">
                  <label className="teacher-my-leave-label" htmlFor="teacher-my-leave-date">{t('teacher.leave.date')}</label>
                  <input id="teacher-my-leave-date" className="teacher-my-leave-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
                </div>
                <div className="teacher-my-leave-field">
                  <label className="teacher-my-leave-label" htmlFor="teacher-my-leave-reason">{t('teacher.leave.reason')}</label>
                  <textarea id="teacher-my-leave-reason" className="teacher-my-leave-input" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('teacher.leave.reasonPlaceholder')} />
                </div>
              </div>
              <div className="teacher-my-leave-sheet-footer">
                <Button type="submit" variant="primary" className="teacher-my-leave-submit" disabled={submitting}>
                  {submitting ? t('common.submitting') : t('teacher.leave.submit')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export { TeacherMyLeavePanel };
export default TeacherMyLeavePanel;
