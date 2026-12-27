import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useAuth } from '../../hooks/useAuth';
import { useTranslate } from '../../hooks/useTranslate';
import { getMyAttendance, getSalary, getSalaryProfile, listBatches } from '../../services/teacherService';
import { WeekStrip } from '../../components/schedule/WeekStrip';
import { formatMoney } from '../../utils/formatMoney';
import { formatTime12 } from '../../utils/formatTime';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherDashboard.css';

const weekdayLabel = (index, lang) => {
  // 2023-01-01 is a Sunday (UTC)
  const date = new Date(Date.UTC(2023, 0, 1 + index));
  return new Intl.DateTimeFormat(lang || 'en', { weekday: 'short', timeZone: 'UTC' }).format(date);
};

const calendarDateInTz = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month') - 1, day: get('day') };
};

const utcDate = (year, month, day) => new Date(Date.UTC(year, month, day));

const formatScheduleLine = (schedule, lang) => {
  if (!schedule) return '-';
  const days = Array.isArray(schedule.daysOfWeek)
    ? schedule.daysOfWeek.map((d) => weekdayLabel(d, lang)).filter(Boolean).join(', ')
    : '';
  const time = `${formatTime12(schedule.startTime, lang)} - ${formatTime12(schedule.endTime, lang)}`;
  return days ? `${days} · ${time}` : time;
};

const buildWeekClassCards = (batches = [], lang = 'en') => {
  const list = Array.isArray(batches) ? batches : [];
  const tz = list.find((batch) => batch.schedule?.timezone)?.schedule?.timezone;
  const now = new Date();
  const { year, month, day } = calendarDateInTz(now, tz);
  const today = utcDate(year, month, day);
  const todayIdx = today.getUTCDay();
  const weekStart = utcDate(year, month, day - todayIdx);

  const cancelled = new Set();
  for (const batch of list) {
    for (const entry of batch.cancelledDates || []) {
      const value = typeof entry === 'string' ? entry : new Date(entry).toISOString();
      cancelled.add(value.slice(0, 10));
    }
  }

  const cards = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const date = new Date(weekStart.getTime() + offset * 86400000);
    const iso = date.toISOString().slice(0, 10);
    const weekday = new Intl.DateTimeFormat(lang || 'en', { weekday: 'short', timeZone: 'UTC' }).format(date);
    const monthShort = new Intl.DateTimeFormat(lang || 'en', { month: 'short', timeZone: 'UTC' }).format(date);
    const dayNum = new Intl.NumberFormat(lang || 'en', { useGrouping: false }).format(date.getUTCDate());
    const dayLabel = `${weekday} ${dayNum} ${monthShort}`;
    const isToday = offset === todayIdx;
    const isFuture = offset > todayIdx;
    const isCancelled = cancelled.has(iso);
    const dayBatches = list.filter((batch) => (batch.schedule?.daysOfWeek || []).includes(offset));
    for (const batch of dayBatches) {
      const isOneToOne = batch.classMode === 'one_to_one';
      const batchName = isOneToOne ? (batch.studentName || batch.name) : batch.name;
      const time = batch.schedule
        ? `${formatTime12(batch.schedule.startTime, lang)} - ${formatTime12(batch.schedule.endTime, lang)}`
        : '-';
      cards.push({ key: `${iso}-${batch._id || batch.id || batchName}`, dayLabel, batchName, time, isToday, isFuture, isCancelled, isOneToOne });
    }
  }
  return { cards, todayIdx, weekStart };
};

const STATUS_KEY = {
  paid: 'status.paid',
  approved: 'status.approved',
  unpaid: 'status.unpaid',
};

const getStatusKey = (status) => STATUS_KEY[String(status || '').toLowerCase()] || 'status.unpaid';
const getSalaryStatusTone = (status) => (status === 'paid' || status === 'approved' ? 'ok' : 'warn');

const TeacherDashboard = () => {
  const { user } = useAuth() || {};
  const t = useTranslate();
  const lang = t.lang;
  const [salaryRecords, setSalaryRecords] = useState([]);
  const [salaryProfile, setSalaryProfile] = useState(null);
  const [batches, setBatches] = useState([]);
  const [attendanceTotals, setAttendanceTotals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [salaryResponse, salaryProfileResponse, batchesResponse, attendanceResponse] = await Promise.all([
          getSalary(),
          getSalaryProfile(),
          listBatches({ limit: 100 }),
          getMyAttendance(),
        ]);
        if (!cancelled) {
          setSalaryRecords(Array.isArray(salaryResponse?.data) ? salaryResponse.data : []);
          setSalaryProfile(salaryProfileResponse?.data || null);
          setBatches(Array.isArray(batchesResponse?.data) ? batchesResponse.data : []);
          setAttendanceTotals(attendanceResponse?.data?.totals || null);
        }
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadData();
    return () => { cancelled = true; };
  }, []);

  const displayName = user?.name?.trim() || t('common.teacher');
  const latestRecord = salaryRecords[0] || null;
  const latestSalary = latestRecord
    ? Number(latestRecord.netAmount ?? latestRecord.baseAmount ?? 0)
    : (salaryProfile?.monthlySalary != null ? Number(salaryProfile.monthlySalary) : null);
  const totalStudents = batches.reduce((sum, batch) => sum + (Number(batch.studentCount) || 0), 0);
  const { cards: weekCards } = buildWeekClassCards(batches, lang);
  const todayCards = weekCards.filter((card) => card.isToday);
  const classCards = weekCards; // only days with classes (builder pushes only class days)
  const batchModes = new Set(batches.map((batch) => (batch.classMode === 'one_to_one' ? 'one_to_one' : 'group')));
  const showModeColors = batchModes.has('one_to_one') && batchModes.has('group');
  const modeLabel = showModeColors
    ? t('teacher.dashboard.modeBoth')
    : (batchModes.has('one_to_one') ? t('teacher.dashboard.modeOneToOne') : t('teacher.dashboard.modeGroup'));

  return (
    <section className="teacher-dashboard">
      <div className="teacher-dashboard-container">
        <div className="teacher-dashboard-shell">
          <div className="teacher-dashboard-head">
            <h1 className="teacher-dashboard-title">{t('teacher.dashboard.greeting', { name: displayName })}</h1>
            {batches.length > 0 ? <span className="teacher-dashboard-mode-pill">{modeLabel}</span> : null}
          </div>

          {loading ? <Loader /> : null}
          {!loading && error ? <Banner type="error">{error?.message || t('teacher.dashboard.loadError')}</Banner> : null}

          {!loading && !error ? (
            <>
              <div className="teacher-dashboard-stats">
                <Link to="/teacher/my-attendance" className="teacher-dashboard-stat teacher-dashboard-stat--link" aria-label={t('teacher.dashboard.openMyAttendance')}>
                  <p className="teacher-dashboard-label">{t('teacher.dashboard.myAttendance')}</p>
                  <p className="teacher-dashboard-stat-value">{new Intl.NumberFormat(lang || 'en').format(attendanceTotals?.present ?? 0)}</p>
                  <p className="teacher-dashboard-stat-hint">{t('teacher.dashboard.present')}</p>
                </Link>
                <Link to="/teacher/salary" className="teacher-dashboard-stat teacher-dashboard-stat--link" aria-label={t('teacher.dashboard.openSalary')}>
                  <p className="teacher-dashboard-label">{t('teacher.dashboard.salary')}</p>
                  <p className="teacher-dashboard-stat-value">{latestSalary !== null ? formatMoney(latestSalary, lang) : '-'}</p>
                  {latestRecord?.status ? <span className={`teacher-dashboard-pill teacher-dashboard-pill--${getSalaryStatusTone(latestRecord.status)}`}>{t(getStatusKey(latestRecord.status))}</span> : null}
                </Link>
                <Link to="/teacher/students" className="teacher-dashboard-stat teacher-dashboard-stat--link" aria-label={t('teacher.dashboard.openStudents')}>
                  <p className="teacher-dashboard-label">{t('teacher.dashboard.students')}</p>
                  <p className="teacher-dashboard-stat-value">{new Intl.NumberFormat(lang || 'en').format(totalStudents)}</p>
                  <p className="teacher-dashboard-stat-hint">{t('teacher.dashboard.acrossBatches')}</p>
                </Link>
                <Link to="/teacher/batches" className="teacher-dashboard-stat teacher-dashboard-stat--link" aria-label={t('teacher.dashboard.openBatches')}>
                  <p className="teacher-dashboard-label">{t('teacher.dashboard.batches')}</p>
                  <p className="teacher-dashboard-stat-value">{new Intl.NumberFormat(lang || 'en').format(batches.length)}</p>
                  <p className="teacher-dashboard-stat-hint">{t('teacher.dashboard.total')}</p>
                </Link>
              </div>

              <div className="teacher-dashboard-card teacher-dashboard-today-card">
                <div className="teacher-dashboard-card-head">
                  <h2 className="teacher-dashboard-card-title">{t('teacher.dashboard.today')}</h2>
                </div>
                {todayCards.length === 0 ? (
                  <p className="teacher-dashboard-empty">{t('teacher.dashboard.noClassToday')}</p>
                ) : (
                  <div className="teacher-dashboard-today-list">
                    {todayCards.map((card) => (
                      <div key={card.key} className={`teacher-dashboard-today-row${card.isCancelled ? ' is-cancelled' : ''}`}>
                        <div className="teacher-dashboard-today-main">
                          <p className="teacher-dashboard-today-name">{card.batchName}</p>
                          <p className="teacher-dashboard-today-time">
                            {card.time}
                            {card.isCancelled ? <span className="teacher-dashboard-tag teacher-dashboard-tag--cancelled">{t('teacher.dashboard.cancelled')}</span> : null}
                          </p>
                        </div>
                        <span className={`teacher-dashboard-pill ${card.isOneToOne ? 'teacher-dashboard-pill--muted' : 'teacher-dashboard-pill--ok'}`}>
                          {card.isOneToOne ? t('teacher.dashboard.oneToOne') : t('teacher.dashboard.group')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="teacher-dashboard-card">
                <div className="teacher-dashboard-card-head">
                  <h2 className="teacher-dashboard-card-title">{t('teacher.dashboard.mySchedule')}</h2>
                </div>
                <WeekStrip batches={batches} lang={lang} />
                {showModeColors ? (
                  <div className="teacher-dashboard-legend" aria-label={t('teacher.dashboard.scheduleLegend')}>
                    <span className="teacher-dashboard-legend-item"><span className="teacher-dashboard-legend-dot teacher-dashboard-legend-dot--one" />{t('teacher.dashboard.oneToOne')}</span>
                    <span className="teacher-dashboard-legend-item"><span className="teacher-dashboard-legend-dot teacher-dashboard-legend-dot--group" />{t('teacher.dashboard.group')}</span>
                  </div>
                ) : null}
                {classCards.length === 0 ? (
                  <p className="teacher-dashboard-empty">{t('teacher.dashboard.noClassesThisWeek')}</p>
                ) : null}
              </div>

              <div className="teacher-dashboard-card">
                <div className="teacher-dashboard-card-head">
                  <h2 className="teacher-dashboard-card-title">{t('teacher.dashboard.myBatches')}</h2>
                  <span className="teacher-dashboard-count">{new Intl.NumberFormat(lang || 'en').format(batches.length)}</span>
                </div>
                {batches.length === 0 ? (
                  <p className="teacher-dashboard-empty">{t('teacher.dashboard.noBatchesYet')}</p>
                ) : (
                  <div className="teacher-dashboard-batch-list">
                    {batches.map((batch) => {
                      const isOneToOne = batch.classMode === 'one_to_one';
                      const name = isOneToOne ? (batch.studentName || batch.name) : batch.name;
                      return (
                        <div key={batch._id || batch.id || name} className="teacher-dashboard-batch-card">
                          <div className="teacher-dashboard-batch-top">
                            <p className="teacher-dashboard-batch-name">{name}</p>
                            <span className={`teacher-dashboard-pill ${isOneToOne ? 'teacher-dashboard-pill--muted' : 'teacher-dashboard-pill--ok'}`}>{isOneToOne ? t('teacher.dashboard.oneToOne') : t('teacher.dashboard.group')}</span>
                          </div>
                          <p className="teacher-dashboard-batch-meta">{formatScheduleLine(batch.schedule, lang)}</p>
                          <div className="teacher-dashboard-batch-bottom">
                            <span className="teacher-dashboard-batch-timezone">{batch.schedule?.timezone || 'Asia/Karachi'}</span>
                            <span className="teacher-dashboard-batch-students">{t('teacher.dashboard.studentsCount', { count: new Intl.NumberFormat(lang || 'en').format(Number(batch.studentCount) || 0) })}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherDashboard };
