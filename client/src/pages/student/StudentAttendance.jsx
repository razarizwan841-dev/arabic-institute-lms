import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useTranslate } from '../../hooks/useTranslate';
import { getMyAttendance } from '../../services/studentService';
import { formatDate } from '../../utils/formatDate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentAttendance.css';

const STATUS_KEY = {
  present: 'status.present',
  absent: 'status.absent',
  leave: 'status.leave',
  late: 'status.late',
  excused: 'status.excused',
};

const getStatusKey = (status) => STATUS_KEY[String(status || '').toLowerCase()] || 'status.unknown';

const StudentAttendance = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getMyAttendance();
      setData(response?.data || null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const totals = data?.totals || { present: 0, absent: 0, leave: 0 };
  const history = data?.history || [];
  const formatCount = (value) => new Intl.NumberFormat(lang || 'en').format(Number(value || 0));

  return (
    <section className="student-attendance">
      <div className="student-attendance-container">
        <div className="glass-card student-attendance-card">
          <h1 className="student-attendance-title">{t('student.attendance.title')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('student.attendance.loadError')}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="student-attendance-totals">
                <div className="student-attendance-total">
                  <span className="student-attendance-total-label">{t('student.attendance.present')}</span>
                  <span className="student-attendance-total-value">{formatCount(totals.present)}</span>
                </div>
                <div className="student-attendance-total">
                  <span className="student-attendance-total-label">{t('student.attendance.absent')}</span>
                  <span className="student-attendance-total-value">{formatCount(totals.absent)}</span>
                </div>
                <div className="student-attendance-total">
                  <span className="student-attendance-total-label">{t('student.attendance.leave')}</span>
                  <span className="student-attendance-total-value">{formatCount(totals.leave)}</span>
                </div>
              </div>

              {history.length === 0 ? (
                <p className="student-attendance-empty">{t('student.attendance.empty')}</p>
              ) : (
                <div className="student-attendance-list">
                  {history.map((record, index) => (
                    <div key={`${record.batchId}-${record.date}-${index}`} className="student-attendance-item">
                      <p className="student-attendance-item-text">{t('student.attendance.date')}: {formatDate(record.date, lang) || '-'}</p>
                      <p className="student-attendance-item-text">{t('student.attendance.batch')}: {record.batchName || '-'}</p>
                      <p className="student-attendance-item-text">{t('student.attendance.status')}: {t(getStatusKey(record.status))}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { StudentAttendance };
export default StudentAttendance;
