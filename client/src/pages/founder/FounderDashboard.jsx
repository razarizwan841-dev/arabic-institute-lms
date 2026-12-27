import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useTranslate } from '../../hooks/useTranslate';
import { getFounderDashboard, getFounderStorage, listAdmins } from '../../services/founderService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './FounderDashboard.css';

const getLocale = (lang) => (lang === 'ur' ? 'ur-PK' : lang === 'ar' ? 'ar-SA' : 'en-US');

const formatBytes = (bytes, lang) => {
  const value = Number(bytes) || 0;
  const locale = getLocale(lang);
  if (value >= 1024 * 1024 * 1024) return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value / (1024 * 1024 * 1024))} GB`;
  if (value >= 1024 * 1024) return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value / (1024 * 1024))} MB`;
  if (value >= 1024) return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(value / 1024))} KB`;
  return `${new Intl.NumberFormat(locale).format(value)} B`;
};

const formatMoney = (amount, lang) => {
  const value = Number(amount) || 0;
  return new Intl.NumberFormat(getLocale(lang), { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(value);
};

const formatMonth = (month, lang) => {
  if (!month || typeof month !== 'string') return month || '';
  const m = month.match(/^(\d{4})-(\d{2})$/);
  if (!m) return month;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return new Intl.DateTimeFormat(getLocale(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
};

const UsageCard = ({ label, percent, level, detail }) => {
  const value = Math.min(100, Math.max(0, Number(percent) || 0));
  return (
    <div className={`founder-usage founder-usage-${level || 'ok'}`}>
      <div className="founder-usage-head">
        <span className="founder-usage-label">{label}</span>
        <span className="founder-usage-percent">{`${value}%`}</span>
      </div>
      <div className="founder-usage-track" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="founder-usage-fill" style={{ width: `${value}%` }} />
      </div>
      <p className="founder-usage-detail">{detail}</p>
    </div>
  );
};

const FounderDashboard = () => {
  const { t, lang } = useTranslate();
  const [dashboard, setDashboard] = useState(null);
  const [storage, setStorage] = useState(null);
  const [adminsCount, setAdminsCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [dashRes, storageRes, adminsRes] = await Promise.all([
          getFounderDashboard(),
          getFounderStorage(),
          listAdmins().catch(() => null),
        ]);
        if (!cancelled) {
          setDashboard(dashRes?.data || null);
          setStorage(storageRes?.data || null);
          const admins = adminsRes?.data;
          setAdminsCount(Array.isArray(admins) ? admins.length : null);
        }
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const month = dashboard?.monthlyFeeCollection?.month || dashboard?.monthlyPayroll?.month || '';
  const earnings = Number(dashboard?.monthlyFeeCollection?.approvedAmount) || 0;
  const pendingPayments = Number(dashboard?.monthlyFeeCollection?.pendingAmount) || 0;
  const payrollDue = Number(dashboard?.monthlyPayroll?.pendingAmount) || 0;
  const students = dashboard?.activeUsers?.students ?? 0;
  const teachers = dashboard?.activeUsers?.teachers ?? 0;

  const number = (n) => new Intl.NumberFormat(getLocale(lang)).format(Number(n) || 0);

  return (
    <section className="founder-dashboard">
      <div className="founder-dashboard-container">
        <div className="founder-dashboard-shell">
          <div className="founder-dashboard-greeting">
            <h1 className="founder-dashboard-title">{t('founder.dashboard.greeting')}</h1>
            {month ? <p className="founder-dashboard-sub">{t('founder.dashboard.month', { month: formatMonth(month, lang) })}</p> : null}
          </div>

          {loading ? <Loader /> : null}
          {!loading && error ? <Banner type="error">{error?.message || t('founder.dashboard.loadError')}</Banner> : null}

          {!loading && !error ? (
            <>
              <div className="founder-dashboard-stats">
                <div className="founder-dashboard-stat">
                  <p className="founder-dashboard-label">{t('founder.dashboard.earnings')}</p>
                  <p className="founder-dashboard-stat-value">{formatMoney(earnings, lang)}</p>
                  <p className="founder-dashboard-stat-hint">{t('founder.dashboard.approved')}</p>
                </div>

                <Link to="/admin/payments" className="founder-dashboard-stat founder-dashboard-stat--link" aria-label={t('founder.dashboard.openPendingPayments')}>
                  <p className="founder-dashboard-label">{t('founder.dashboard.pendingPayments')}</p>
                  <p className="founder-dashboard-stat-value">{formatMoney(pendingPayments, lang)}</p>
                  <p className="founder-dashboard-stat-hint">{t('founder.dashboard.thisMonth')}</p>
                </Link>

                <Link to="/founder/payroll" className="founder-dashboard-stat founder-dashboard-stat--link" aria-label={t('founder.dashboard.openPayroll')}>
                  <p className="founder-dashboard-label">{t('founder.dashboard.payrollDue')}</p>
                  <p className="founder-dashboard-stat-value">{formatMoney(payrollDue, lang)}</p>
                  <p className="founder-dashboard-stat-hint">{t('founder.dashboard.unpaidSalary')}</p>
                </Link>

                <div className="founder-dashboard-stat">
                  <p className="founder-dashboard-label">{t('founder.dashboard.activeCountsLabel')}</p>
                  <p className="founder-dashboard-stat-value founder-dashboard-stat-value--small">
                    {number(students)} / {number(teachers)} / {adminsCount == null ? '-' : number(adminsCount)}
                  </p>
                  <p className="founder-dashboard-stat-hint">{t('founder.dashboard.activeCounts')}</p>
                </div>
              </div>

              <div className="founder-dashboard-card-block">
                <div className="founder-dashboard-card-head">
                  <h2 className="founder-dashboard-card-title">{t('founder.dashboard.storageTitle')}</h2>
                </div>

                {storage ? (
                  <>
                    {storage.storage?.level === 'block' || storage.classA?.level === 'block' ? (
                      <Banner type="error">{t('founder.dashboard.storageBlock')}</Banner>
                    ) : null}
                    {!(storage.storage?.level === 'block' || storage.classA?.level === 'block') && (storage.storage?.level === 'warning' || storage.classA?.level === 'warning') ? (
                      <Banner type="warning">{t('founder.dashboard.storageWarning')}</Banner>
                    ) : null}

                    <div className="founder-storage-grid">
                      <UsageCard label={t('founder.dashboard.storage')} percent={storage.storage?.percent} level={storage.storage?.level} detail={`${formatBytes(storage.storage?.usedBytes, lang)} / ${formatBytes(storage.storage?.limitBytes, lang)}`} />
                      <UsageCard label={t('founder.dashboard.classA')} percent={storage.classA?.percent} level={storage.classA?.level} detail={`${number(storage.classA?.used)} / ${number(storage.classA?.limit)} (${storage.classA?.period || ''})`} />
                      <UsageCard label={t('founder.dashboard.classB')} percent={storage.classB?.percent} level={storage.classB?.level} detail={`${number(storage.classB?.used)} / ${number(storage.classB?.limit)} (${storage.classB?.period || ''})`} />
                    </div>
                  </>
                ) : (
                  <p className="founder-dashboard-empty">{t('founder.dashboard.storageUnavailable')}</p>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { FounderDashboard };
