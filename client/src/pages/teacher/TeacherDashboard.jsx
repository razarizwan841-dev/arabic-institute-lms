import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { useLanguageContext } from '../../context/LanguageContext';
import { useTranslate } from '../../hooks/useTranslate';
import { getSalary, getSalaryProfile, listBatches } from '../../services/teacherService';
import { WeekStrip } from '../../components/schedule/WeekStrip';
import { formatMoney } from '../../utils/formatMoney';
import { formatTime12 } from '../../utils/formatTime';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherDashboard.css';

const TeacherDashboard = () => {
  const { user } = useAuth() || {};
  const translate = useTranslate();
  const navigate = useNavigate();
  const { lang } = useLanguageContext() || {};
  const [salaryRecords, setSalaryRecords] = useState([]);
  const [salaryProfile, setSalaryProfile] = useState(null);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // SCH3 – day labels for schedule display (0 = Sunday ... 6 = Saturday)
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [salaryResponse, salaryProfileResponse, batchesResponse] = await Promise.all([
          getSalary(),
          getSalaryProfile(),
          listBatches({ limit: 100 }),
        ]);
        if (!cancelled) {
          setSalaryRecords(salaryResponse?.data || []);
          setSalaryProfile(salaryProfileResponse?.data || null);
          setBatches(batchesResponse?.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  const latestRecord = salaryRecords[0];
  const monthlySalary = Number(
    latestRecord?.netAmount ?? latestRecord?.baseAmount ?? salaryProfile?.monthlySalary ?? 0
  );

  // O2O-2 – Class Schedule list split into 1-to-1 + group sub-sections
  const oneToOneClasses = batches.filter((batch) => batch.classMode === 'one_to_one');
  const groupClasses = batches.filter((batch) => batch.classMode !== 'one_to_one');
  const classSections = [
    { key: 'one-to-one', title: '1-to-1 Classes', items: oneToOneClasses },
    { key: 'group', title: 'Group Classes', items: groupClasses },
  ];

  return (
    <section className="teacher-dashboard">
      <div className="teacher-dashboard-container">
        <div className="glass-card teacher-dashboard-card">
          <h1 className="teacher-dashboard-title">{translate('term.teacher')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load your salary. Please try again.'}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="teacher-dashboard-info">
                <p className="teacher-dashboard-text">Name: {user?.name}</p>
                <p className="teacher-dashboard-text">Email: {user?.email}</p>
                <p className="teacher-dashboard-text">Role: {user?.role}</p>
              </div>

              <div className="teacher-dashboard-salary">
                <p className="teacher-dashboard-salary-label">{translate('term.salary')}</p>
                <p className="teacher-dashboard-salary-value">{formatMoney(monthlySalary, lang)}</p>
              </div>

              {salaryRecords.length === 0 ? (
                <p className="teacher-dashboard-empty">No salary records yet</p>
              ) : (
                <div className="teacher-dashboard-list">
                  {salaryRecords.map((record) => (
                    <div key={record._id} className="teacher-dashboard-item">
                      <p className="teacher-dashboard-item-text">Month: {record.month}</p>
                      <p className="teacher-dashboard-item-text">Amount: {formatMoney(Number(record.netAmount ?? record.baseAmount), lang)}</p>
                      <p className="teacher-dashboard-item-text">Status: {translate(`salary.${record.status}`) || record.status}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="teacher-dashboard-schedule">
                <h2 className="teacher-dashboard-salary-value">{translate('term.classSchedule')}</h2>
                <WeekStrip batches={batches} />
                {batches.length === 0 ? (
                  <div className="teacher-dashboard-item">
                    <p className="teacher-dashboard-empty">No classes scheduled yet</p>
                  </div>
                ) : (
                  <div className="teacher-dashboard-class-groups">
                    {classSections
                      .filter((section) => section.items.length > 0)
                      .map((section) => (
                        <div key={section.key} className="teacher-dashboard-class-group">
                          <h3 className="teacher-dashboard-class-group-title">{section.title}</h3>
                          <div className="teacher-dashboard-list">
                            {section.items.map((batch) => {
                              const isOneToOne = batch.classMode === 'one_to_one';
                              const label = isOneToOne ? batch.studentName || batch.name : batch.name;
                              return (
                                <div key={batch.id} className="teacher-dashboard-item">
                                  <p className="teacher-dashboard-item-text">
                                    <strong>{label}</strong> — {isOneToOne ? '1-to-1' : 'Group'}
                                  </p>
                                  <p className="teacher-dashboard-item-text">
                                    Days:{' '}
                                    {(batch.schedule?.daysOfWeek || []).length > 0
                                      ? [...batch.schedule.daysOfWeek]
                                          .sort((a, b) => a - b)
                                          .map((day) => dayLabels[day] || '?')
                                          .join(', ')
                                      : '—'}
                                  </p>
                                  <p className="teacher-dashboard-item-text">
                                    Time:{' '}
                                    {batch.schedule
                                      ? `${formatTime12(batch.schedule.startTime)} – ${formatTime12(batch.schedule.endTime)}`
                                      : '—'}
                                  </p>
                                  <p className="teacher-dashboard-item-text">
                                    Timezone: {batch.schedule?.timezone || '—'}
                                  </p>
                                  <p className="teacher-dashboard-item-text">
                                    Students: {batch.studentCount ?? 0}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              <Button variant="primary" onClick={() => navigate('/teacher/assignments')}>
                Assignments
              </Button>
              <Button variant="primary" onClick={() => navigate('/teacher/attendance')}>
                Attendance
              </Button>
              <Button variant="primary" onClick={() => navigate('/teacher/leaves')}>
                Leaves
              </Button>
              <Button variant="primary" onClick={() => navigate('/teacher/recordings')}>
                Recordings
              </Button>
              <Button variant="primary" onClick={() => navigate('/teacher/my-attendance')}>
                My Attendance
              </Button>
              <Button variant="primary" onClick={() => navigate('/teacher/my-leave')}>
                My Leave
              </Button>
              <Button variant="primary" onClick={() => navigate('/teacher/notify')}>
                Notify
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherDashboard };
