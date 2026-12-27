import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useTranslate } from '../../hooks/useTranslate';
import { getSalary, getSalaryProfile } from '../../services/teacherService';
import { formatMoney } from '../../utils/formatMoney';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherSalary.css';

const STATUS_KEY = {
  paid: 'status.paid',
  approved: 'status.approved',
  unpaid: 'status.unpaid',
};

const getStatusKey = (status) => STATUS_KEY[String(status || '').toLowerCase()] || 'status.unpaid';
const getStatusTone = (status) => {
  if (status === 'paid' || status === 'approved') return 'ok';
  return 'warn';
};

const TeacherSalary = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [records, setRecords] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [salaryResponse, profileResponse] = await Promise.all([
          getSalary(),
          getSalaryProfile(),
        ]);
        if (!cancelled) {
          setRecords(Array.isArray(salaryResponse?.data) ? salaryResponse.data : []);
          setProfile(profileResponse?.data || null);
        }
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const latest = records[0] || null;
  const latestAmount = latest
    ? Number(latest.netAmount ?? latest.baseAmount ?? 0)
    : (profile?.monthlySalary != null ? Number(profile.monthlySalary) : null);

  return (
    <section className="teacher-salary">
      <div className="teacher-salary-container">
        <div className="teacher-salary-shell">
          <h1 className="teacher-salary-title">{t('teacher.salary.title')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('teacher.salary.loadError')}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="teacher-salary-card">
                <p className="teacher-salary-label">{t('teacher.salary.latest')}</p>
                <div className="teacher-salary-latest-row">
                  <p className="teacher-salary-amount">
                    {latestAmount !== null ? formatMoney(latestAmount, lang) : '-'}
                  </p>
                  {latest?.status ? (
                    <span className={`teacher-salary-pill teacher-salary-pill--${getStatusTone(latest.status)}`}>
                      {t(getStatusKey(latest.status))}
                    </span>
                  ) : null}
                </div>
                <p className="teacher-salary-meta">
                  {latest?.month ? t('teacher.salary.monthLabel', { month: latest.month }) : t('teacher.salary.noRecord')}
                </p>
              </div>

              <div className="teacher-salary-card">
                <div className="teacher-salary-card-head">
                  <h2 className="teacher-salary-card-title">{t('teacher.salary.history')}</h2>
                  <span className="teacher-salary-count">{new Intl.NumberFormat(lang || 'en').format(records.length)}</span>
                </div>

                {records.length === 0 ? (
                  <p className="teacher-salary-empty">{t('teacher.salary.empty')}</p>
                ) : (
                  <div className="teacher-salary-list">
                    {records.map((record) => (
                      <div key={record._id || `${record.month}-${record.status}`} className="teacher-salary-item">
                        <div className="teacher-salary-item-row">
                          <p className="teacher-salary-item-month">{record.month || '-'}</p>
                          <span className={`teacher-salary-pill teacher-salary-pill--${getStatusTone(record.status)}`}>
                            {t(getStatusKey(record.status))}
                          </span>
                        </div>
                        <p className="teacher-salary-item-amount">
                          {formatMoney(Number(record.netAmount ?? record.baseAmount ?? 0), lang)}
                        </p>
                      </div>
                    ))}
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

export { TeacherSalary };
export default TeacherSalary;
