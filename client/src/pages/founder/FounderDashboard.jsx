import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { getFounderDashboard, getFounderStorage, listAdmins } from '../../services/founderService';
import { formatMoney } from '../../utils/formatMoney';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './FounderDashboard.css';

const formatBytes = (bytes) => {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024 * 1024) return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${value} B`;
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

  return (
    <section className="founder-dashboard">
      <div className="founder-dashboard-container">
        <div className="founder-dashboard-shell">
          <div className="founder-dashboard-greeting">
            <h1 className="founder-dashboard-title">Assalam o alaikum, Founder</h1>
            {month ? <p className="founder-dashboard-sub">Month: {month}</p> : null}
          </div>

          {loading ? <Loader /> : null}
          {!loading && error ? <Banner type="error">{error?.message || 'We could not load dashboard. Please try again.'}</Banner> : null}

          {!loading && !error ? (
            <>
              <div className="founder-dashboard-stats">
                <div className="founder-dashboard-stat">
                  <p className="founder-dashboard-label">Earnings (is mahine)</p>
                  <p className="founder-dashboard-stat-value">{formatMoney(earnings)}</p>
                  <p className="founder-dashboard-stat-hint">Approved</p>
                </div>

                <Link to="/admin/payments" className="founder-dashboard-stat founder-dashboard-stat--link" aria-label="Open pending payments">
                  <p className="founder-dashboard-label">Pending payments</p>
                  <p className="founder-dashboard-stat-value">{formatMoney(pendingPayments)}</p>
                  <p className="founder-dashboard-stat-hint">Is mahine</p>
                </Link>

                <Link to="/founder/payroll" className="founder-dashboard-stat founder-dashboard-stat--link" aria-label="Open payroll">
                  <p className="founder-dashboard-label">Payroll due</p>
                  <p className="founder-dashboard-stat-value">{formatMoney(payrollDue)}</p>
                  <p className="founder-dashboard-stat-hint">Unpaid salary</p>
                </Link>

                <div className="founder-dashboard-stat">
                  <p className="founder-dashboard-label">Students / Teachers / Admins</p>
                  <p className="founder-dashboard-stat-value founder-dashboard-stat-value--small">
                    {students} / {teachers} / {adminsCount ?? '-'}
                  </p>
                  <p className="founder-dashboard-stat-hint">Active counts</p>
                </div>
              </div>

              <div className="founder-dashboard-card-block">
                <div className="founder-dashboard-card-head">
                  <h2 className="founder-dashboard-card-title">R2 Storage</h2>
                </div>

                {storage ? (
                  <>
                    {storage.storage?.level === 'block' || storage.classA?.level === 'block' ? (
                      <Banner type="error">Naye uploads band hain: free limit 90% ho chuki hai. Pehle kuch files delete karein.</Banner>
                    ) : null}
                    {!(storage.storage?.level === 'block' || storage.classA?.level === 'block') && (storage.storage?.level === 'warning' || storage.classA?.level === 'warning') ? (
                      <Banner type="warning">Free limit 80% se upar hai. Naye uploads abhi chal rahe hain, par jaldi delete kar lein.</Banner>
                    ) : null}

                    <div className="founder-storage-grid">
                      <UsageCard label="Storage" percent={storage.storage?.percent} level={storage.storage?.level} detail={`${formatBytes(storage.storage?.usedBytes)} / ${formatBytes(storage.storage?.limitBytes)}`} />
                      <UsageCard label="Class A (ops)" percent={storage.classA?.percent} level={storage.classA?.level} detail={`${storage.classA?.used} / ${storage.classA?.limit} (${storage.classA?.period})`} />
                      <UsageCard label="Class B (downloads)" percent={storage.classB?.percent} level={storage.classB?.level} detail={`${storage.classB?.used} / ${storage.classB?.limit} (${storage.classB?.period})`} />
                    </div>
                  </>
                ) : (
                  <p className="founder-dashboard-empty">Storage data unavailable</p>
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
