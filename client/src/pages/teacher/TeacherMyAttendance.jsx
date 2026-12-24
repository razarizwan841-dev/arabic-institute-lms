import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { checkInMyAttendance, getMyAttendance, listBatches } from '../../services/teacherService';
import { TeacherMyLeavePanel } from './TeacherMyLeave';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherMyAttendance.css';
import './TeacherMyLeave.css';

const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString();
};

const formatTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const calendarDateInTz = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timeZone ? { timeZone } : {})
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month') - 1, day: get('day') };
};

const utcDate = (year, month, day) => new Date(Date.UTC(year, month, day));
const todayKeyInTz = (timeZone) => {
  const { year, month, day } = calendarDateInTz(new Date(), timeZone || 'Asia/Karachi');
  return utcDate(year, month, day);
};

const isCancelledOn = (batch, today) => (batch.cancelledDates || []).some((entry) => {
  const d = new Date(entry);
  if (Number.isNaN(d.getTime())) return false;
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime() === today.getTime();
});

const hasSubstitutionOn = (batch, today) => (batch.substitutions || []).some((entry) => {
  const d = new Date(entry?.date);
  if (Number.isNaN(d.getTime())) return false;
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime() === today.getTime();
});

const computeTodayClass = (batches) => {
  const list = Array.isArray(batches) ? batches : [];
  // prefer a batch whose timezone yields a class day
  for (const batch of list) {
    const tz = batch.schedule?.timezone || 'Asia/Karachi';
    const today = todayKeyInTz(tz);
    const weekday = today.getUTCDay();
    if (isCancelledOn(batch, today)) continue;
    const scheduled = Array.isArray(batch.schedule?.daysOfWeek) && batch.schedule.daysOfWeek.includes(weekday);
    const substituted = hasSubstitutionOn(batch, today);
    if (scheduled || substituted) return { isClassDay: true, today };
  }
  // if only cancelled matches were found, still return that today
  for (const batch of list) {
    const tz = batch.schedule?.timezone || 'Asia/Karachi';
    const today = todayKeyInTz(tz);
    if (isCancelledOn(batch, today)) return { isClassDay: false, today, cancelled: true };
  }
  return { isClassDay: false, today: todayKeyInTz('Asia/Karachi') };
};

const getTodaySelfPresent = (history, today) => {
  return (history || []).find((record) => {
    if (!record) return false;
    const d = new Date(record.date);
    if (Number.isNaN(d.getTime())) return false;
    d.setUTCHours(0, 0, 0, 0);
    return d.getTime() === today.getTime() && record.status === 'present' && !record.batchId;
  }) || null;
};

const TeacherMyAttendance = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(location.hash === '#leave' ? 'leave' : 'attendance');
  const [data, setData] = useState(null);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkedInAt, setCheckedInAt] = useState(null);

  useEffect(() => {
    if (location.hash === '#leave') setActiveTab('leave');
  }, [location.hash]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [attendanceRes, batchesRes] = await Promise.all([getMyAttendance(), listBatches({ limit: 100 })]);
      setData(attendanceRes?.data || null);
      setBatches(Array.isArray(batchesRes?.data) ? batchesRes.data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const totals = data?.totals || { present: 0, absent: 0, leave: 0 };
  const history = useMemo(() => data?.history || [], [data]);
  const todayInfo = useMemo(() => computeTodayClass(batches), [batches]);
  const todayPresent = useMemo(() => getTodaySelfPresent(history, todayInfo.today), [history, todayInfo.today]);

  const handleCheckIn = async () => {
    setCheckingIn(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await checkInMyAttendance();
      const rec = res?.data;
      if (rec?.checkedInAt) setCheckedInAt(rec.checkedInAt);
      setActionSuccess('Attendance marked present.');
      await load();
    } catch (err) {
      setActionError(err);
    } finally {
      setCheckingIn(false);
    }
  };

  const checkedTime = checkedInAt || todayPresent?.checkedInAt || null;

  return (
    <section className="teacher-my-attendance">
      <div className="teacher-my-attendance-container">
        <div className="glass-card teacher-my-attendance-card">
          <h1 className="teacher-my-attendance-title">Attendance</h1>

          <div className="teacher-my-attendance-tabs" role="group" aria-label="Attendance tabs">
            <button type="button" className={`teacher-my-attendance-tab${activeTab === 'attendance' ? ' teacher-my-attendance-tab--active' : ''}`} aria-pressed={activeTab === 'attendance'} onClick={() => setActiveTab('attendance')}>Attendance</button>
            <button type="button" className={`teacher-my-attendance-tab${activeTab === 'leave' ? ' teacher-my-attendance-tab--active' : ''}`} aria-pressed={activeTab === 'leave'} onClick={() => setActiveTab('leave')}>My Leave</button>
          </div>

          {activeTab === 'attendance' ? (
            <>
              {loading ? <Loader /> : null}
              {!loading && error ? <Banner type="error">{error?.message || 'We could not load your attendance. Please try again.'}</Banner> : null}
              {!loading && !error ? (
                <>
                  <div className="teacher-my-attendance-today">
                    <div className="teacher-my-attendance-today-top">
                      <div>
                        <p className="teacher-my-attendance-today-label">Aaj</p>
                        <p className="teacher-my-attendance-today-date">{formatDate(todayInfo.today)}</p>
                      </div>
                      <div className="teacher-my-attendance-today-action">
                        {todayPresent ? (
                          <span className="teacher-my-attendance-pill teacher-my-attendance-pill--ok">Present{checkedTime ? ` · ${formatTime(checkedTime)}` : ''}</span>
                        ) : todayInfo.isClassDay ? (
                          <Button type="button" variant="primary" onClick={handleCheckIn} disabled={checkingIn}>
                            {checkingIn ? 'Marking...' : 'Mark present'}
                          </Button>
                        ) : (
                          <span className="teacher-my-attendance-today-note">Aaj koi class nahi</span>
                        )}
                      </div>
                    </div>
                    {actionError ? <p className="teacher-my-attendance-inline-error">{actionError?.message || 'Could not mark attendance.'}</p> : null}
                    {actionSuccess ? <p className="teacher-my-attendance-inline-success">{actionSuccess}</p> : null}
                  </div>

                  <div className="teacher-my-attendance-totals">
                    <div className="teacher-my-attendance-total">
                      <span className="teacher-my-attendance-total-label">Present</span>
                      <span className="teacher-my-attendance-total-value">{totals.present}</span>
                    </div>
                    <div className="teacher-my-attendance-total">
                      <span className="teacher-my-attendance-total-label">Absent</span>
                      <span className="teacher-my-attendance-total-value">{totals.absent}</span>
                    </div>
                    <div className="teacher-my-attendance-total">
                      <span className="teacher-my-attendance-total-label">Leave</span>
                      <span className="teacher-my-attendance-total-value">{totals.leave}</span>
                    </div>
                  </div>

                  {history.length === 0 ? (
                    <p className="teacher-my-attendance-empty">No attendance records yet</p>
                  ) : (
                    <div className="teacher-my-attendance-list">
                      {history.map((record, index) => (
                        <div key={`${record.batchId || 'self'}-${record.date}-${index}`} className="teacher-my-attendance-item">
                          <p className="teacher-my-attendance-item-text">Date: {formatDate(record.date)}</p>
                          <p className="teacher-my-attendance-item-text">Batch: {record.batchName || '-'}</p>
                          <p className="teacher-my-attendance-item-text">Status: {record.status}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : null}
            </>
          ) : (
            <TeacherMyLeavePanel onLeaveCreated={load} />
          )}
        </div>
      </div>
    </section>
  );
};

export { TeacherMyAttendance };
export default TeacherMyAttendance;
