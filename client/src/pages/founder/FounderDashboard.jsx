import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { getTeachers, setTeacherSalary, getFounderStorage } from '../../services/founderService';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import { useTranslate } from '../../hooks/useTranslate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './FounderDashboard.css';

const formatBytes = (bytes) => {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024 * 1024) return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${value} B`;
};

// R2-S1 – free-tier usage card (ok | warning | block rang)
const UsageCard = ({ label, percent, level, detail }) => {
  const value = Math.min(100, Math.max(0, Number(percent) || 0));
  return (
    <div className={`founder-usage founder-usage-${level || 'ok'}`}>
      <div className="founder-usage-head">
        <span className="founder-usage-label">{label}</span>
        <span className="founder-usage-percent">{`${value}%`}</span>
      </div>
      <div
        className="founder-usage-track"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div className="founder-usage-fill" style={{ width: `${value}%` }} />
      </div>
      <p className="founder-usage-detail">{detail}</p>
    </div>
  );
};

const FounderDashboard = () => {
  const translate = useTranslate();
  const navigate = useNavigate();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [salaryDrafts, setSalaryDrafts] = useState({});
  const [savingTeacherId, setSavingTeacherId] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [reauthRequired, setReauthRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);
  const [storage, setStorage] = useState(null);
  const [storageLoading, setStorageLoading] = useState(true);
  const [storageError, setStorageError] = useState(null);

  const loadTeachers = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getTeachers();
      setTeachers(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  // R2-S1 – Cloudflare R2 free-tier usage (storage, Class A, Class B)
  useEffect(() => {
    let cancelled = false;

    const loadStorage = async () => {
      setStorageLoading(true);
      setStorageError(null);
      try {
        const response = await getFounderStorage();
        if (!cancelled) setStorage(response?.data || null);
      } catch (err) {
        if (!cancelled) setStorageError(err);
      } finally {
        if (!cancelled) setStorageLoading(false);
      }
    };

    loadStorage();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getTeachers();
        if (!cancelled) {
          setTeachers(response?.data || []);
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

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const saveTeacherSalary = async (teacherId, reauthToken) => {
    const teacher = teachers.find((item) => item._id === teacherId);
    const monthlySalary = Number(salaryDrafts[teacherId] ?? teacher?.teacherProfile?.monthlySalary ?? 0);
    await setTeacherSalary(teacherId, monthlySalary, reauthToken);
  };

  const handleSaveTeacherSalary = async (teacher) => {
    setSavingTeacherId(teacher._id);
    setSaveError(null);
    try {
      await saveTeacherSalary(teacher._id, null);
      await loadTeachers();
    } catch (err) {
      if (err?.code === 'REAUTH_REQUIRED') {
        setReauthRequired(true);
        setPendingAction({ teacherId: teacher._id });
      } else {
        setSaveError(err);
      }
    } finally {
      setSavingTeacherId(null);
    }
  };

  useEffect(() => {
    if (!reauthRequired) {
      return undefined;
    }
    requestReauthOtp().catch(() => null);
    return undefined;
  }, [reauthRequired]);

  const handleVerifyReauth = async (event) => {
    event.preventDefault();
    if (reauthEmailCode.trim().length !== 6 || reauthTotpCode.trim().length !== 6) {
      setSaveError({ message: 'Both codes must be exactly 6 digits' });
      return;
    }
    setReauthLoading(true);
    setSaveError(null);
    try {
      const response = await verifyReauthOtp({ code: reauthEmailCode.trim(), totpCode: reauthTotpCode.trim() });
      const token = response?.data?.reauthToken;
      setReauthRequired(false);
      const teacherId = pendingAction?.teacherId;
      setPendingAction(null);
      if (teacherId) {
        setSavingTeacherId(teacherId);
        try {
          await saveTeacherSalary(teacherId, token);
          await loadTeachers();
        } catch (err) {
          if (err?.code === 'REAUTH_REQUIRED') {
            setReauthRequired(true);
            setPendingAction({ teacherId });
          }
        } finally {
          setSavingTeacherId(null);
        }
      }
    } catch (err) {
      setSaveError(err);
    } finally {
      setReauthLoading(false);
    }
  };

  const handleCancelReauth = () => {
    setReauthRequired(false);
    setPendingAction(null);
    setReauthEmailCode('');
    setReauthTotpCode('');
  };

  return (
    <section className="founder-dashboard">
      <div className="founder-dashboard-container">
        {/* R2-S1 – Cloudflare R2 free-tier usage (3 cards + percent bars) */}
        <div className="glass-card founder-storage-card">
          <h2 className="founder-storage-title">Cloudflare R2 Storage</h2>

          {storageLoading ? <Loader /> : null}

          {!storageLoading && storageError ? (
            <Banner type="error">
              {storageError?.message || 'We could not load storage usage. Please try again.'}
            </Banner>
          ) : null}

          {!storageLoading && !storageError && storage ? (
            <>
              {storage.storage?.level === 'block' || storage.classA?.level === 'block' ? (
                <Banner type="error">
                  Naye uploads band hain: free limit 90% ho chuki hai. Pehle kuch files delete karein.
                </Banner>
              ) : null}

              {!(
                storage.storage?.level === 'block' || storage.classA?.level === 'block'
              ) && (storage.storage?.level === 'warning' || storage.classA?.level === 'warning') ? (
                <Banner type="warning">
                  Free limit 80% se upar hai. Naye uploads abhi chal rahe hain, par jaldi delete kar lein.
                </Banner>
              ) : null}

              <div className="founder-storage-grid">
                <UsageCard
                  label="Storage"
                  percent={storage.storage?.percent}
                  level={storage.storage?.level}
                  detail={`${formatBytes(storage.storage?.usedBytes)} / ${formatBytes(
                    storage.storage?.limitBytes
                  )}`}
                />
                <UsageCard
                  label="Class A (operations)"
                  percent={storage.classA?.percent}
                  level={storage.classA?.level}
                  detail={`${storage.classA?.used} / ${storage.classA?.limit} is mahine (${storage.classA?.period})`}
                />
                <UsageCard
                  label="Class B (downloads)"
                  percent={storage.classB?.percent}
                  level={storage.classB?.level}
                  detail={`${storage.classB?.used} / ${storage.classB?.limit} aaj (${storage.classB?.period})`}
                />
              </div>

              <Button
                variant="ghost"
                className="founder-storage-link"
                onClick={() =>
                  window.open(storage.cloudflareUrl, '_blank', 'noopener,noreferrer')
                }
              >
                Cloudflare Dashboard
              </Button>
            </>
          ) : null}
        </div>

        <div className="glass-card founder-dashboard-card">
          <h1 className="founder-dashboard-title">{translate('term.founder')}</h1>

          <Button variant="primary" onClick={() => navigate('/founder/admins')}>
            Admins
          </Button>

          {saveError ? <Banner type="error">{saveError?.message || 'Teacher salary could not be saved. Please try again.'}</Banner> : null}

          {reauthRequired ? (
            <div className="founder-dashboard-reauth">
              <h3 className="founder-dashboard-reauth-title">Re-authentication required</h3>
              <p className="founder-dashboard-reauth-text">Please enter the verification code sent to your email to complete this action.</p>
              <form className="founder-dashboard-reauth-form" onSubmit={handleVerifyReauth}>
                <div className="founder-dashboard-reauth-field">
                  <label className="founder-dashboard-reauth-label" htmlFor="founder-reauth-email-code">
                    Email code
                  </label>
                  <input
                    id="founder-reauth-email-code"
                    className="founder-dashboard-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    name="reauthEmailCode"
                    value={reauthEmailCode}
                    onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>
                <div className="founder-dashboard-reauth-field">
                  <label className="founder-dashboard-reauth-label" htmlFor="founder-reauth-totp-code">
                    Authenticator code
                  </label>
                  <input
                    id="founder-reauth-totp-code"
                    className="founder-dashboard-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    name="reauthTotpCode"
                    value={reauthTotpCode}
                    onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>
                <Button type="submit" variant="primary" className="founder-dashboard-reauth-verify" disabled={reauthLoading}>
                  {reauthLoading ? 'Verifying...' : 'Verify'}
                </Button>
                <button type="button" className="founder-dashboard-reauth-cancel" onClick={handleCancelReauth}>
                  Cancel
                </button>
              </form>
            </div>
          ) : null}

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load teachers. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && teachers.length === 0 ? (
            <p className="founder-dashboard-empty">No teachers found</p>
          ) : null}

          {!loading && !error && teachers.length > 0 ? (
            <div className="founder-dashboard-list">
              {teachers.map((teacher) => (
                <div key={teacher._id} className="founder-dashboard-item">
                  <div className="founder-dashboard-item-header">
                    <h3 className="founder-dashboard-item-name">{teacher?.name || '—'}</h3>
                    <span className="founder-dashboard-item-role">{teacher?.role || 'teacher'}</span>
                  </div>
                  <p className="founder-dashboard-item-text">Email: {teacher?.email}</p>
                  <div className="founder-dashboard-salary">
                    <label className="founder-dashboard-salary-label" htmlFor={`founder-salary-${teacher._id}`}>
                      Monthly Salary
                    </label>
                    <div className="founder-dashboard-salary-row">
                      <input
                        id={`founder-salary-${teacher._id}`}
                        className="founder-dashboard-salary-input"
                        type="number"
                        min="0"
                        value={salaryDrafts[teacher._id] ?? teacher?.teacherProfile?.monthlySalary ?? ''}
                        onChange={(event) => setSalaryDrafts({ ...salaryDrafts, [teacher._id]: event.target.value })}
                      />
                      <Button
                        variant="primary"
                        className="founder-dashboard-salary-save"
                        disabled={savingTeacherId === teacher._id}
                        onClick={() => handleSaveTeacherSalary(teacher)}
                      >
                        {savingTeacherId === teacher._id ? 'Saving...' : 'Save'}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { FounderDashboard };
