import { useEffect, useMemo, useRef, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { generatePayroll, getPayroll, getTeachers, markPayrollPaid, setTeacherSalary } from '../../services/founderService';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import { formatMoney } from '../../utils/formatMoney';
import { matchesQuery } from '../../utils/normalizeText';

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString();
};

const getCurrentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const CURRENT_MONTH = getCurrentMonth();
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './FounderPayroll.css';

const FounderPayroll = () => {
  const [month, setMonth] = useState('');
  const [payrollRecords, setPayrollRecords] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const [filter, setFilter] = useState('all'); // all | unpaid | paid
  const [query, setQuery] = useState('');
  const [generateOpen, setGenerateOpen] = useState(false);

  const [salaryTarget, setSalaryTarget] = useState(null); // teacher
  const [salaryValue, setSalaryValue] = useState('');
  const [savingSalary, setSavingSalary] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [reauthRequired, setReauthRequired] = useState(false);
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const reauthTokenRef = useRef({ token: null, expiresAt: 0 });
  const getCachedReauthToken = () => {
    const entry = reauthTokenRef.current;
    if (entry.token && entry.expiresAt > Date.now()) return entry.token;
    reauthTokenRef.current = { token: null, expiresAt: 0 };
    return null;
  };
  const setCachedReauthToken = (token) => {
    reauthTokenRef.current = { token, expiresAt: Date.now() + 4 * 60 * 1000 };
  };
  const clearCachedReauthToken = () => {
    reauthTokenRef.current = { token: null, expiresAt: 0 };
  };

  const currentMonth = CURRENT_MONTH;

  const loadAll = async () => {
    const [payrollRes, teachersRes] = await Promise.all([getPayroll(), getTeachers()]);
    setPayrollRecords(payrollRes?.data || []);
    setTeachers(teachersRes?.data || []);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [payrollRes, teachersRes] = await Promise.all([getPayroll(), getTeachers()]);
        if (!cancelled) {
          setPayrollRecords(payrollRes?.data || []);
          setTeachers(teachersRes?.data || []);
        }
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleGenerate = async (event) => {
    event.preventDefault();
    if (!month.trim()) { setError({ message: 'Month is required (YYYY-MM format)' }); return; }
    setGenerating(true);
    setError(null);
    try {
      await generatePayroll(month.trim());
      await loadAll();
      setGenerateOpen(false);
      setMonth('');
    } catch (err) {
      setError(err);
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkPaid = async (record) => {
    const teacherName = record?.teacherId?.name || 'this teacher';
    const amount = Number(record?.netAmount ?? 0).toLocaleString('en-US');
    const monthLabel = record?.month || '';
    if (!window.confirm(`Rs ${amount}, ${teacherName}, ${monthLabel} paid mark karein?`)) return;
    setActionLoadingId(record._id);
    setError(null);
    try {
      await markPayrollPaid(record._id, getCachedReauthToken());
      await loadAll();
    } catch (err) {
      if (err?.code === 'REAUTH_REQUIRED') {
        clearCachedReauthToken();
        setReauthRequired(true);
        setPendingAction({ type: 'markPaid', recordId: record._id, label: `${teacherName} · ${monthLabel}` });
      } else {
        setError(err);
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const openSalarySheet = (teacher) => {
    setSalaryTarget(teacher);
    setSalaryValue(String(teacher?.teacherProfile?.monthlySalary ?? ''));
    setSaveError(null);
    setReauthRequired(false);
    setReauthEmailCode('');
    setReauthTotpCode('');
  };

  const closeSalarySheet = () => {
    if (savingSalary || reauthLoading) return;
    setSalaryTarget(null);
    setReauthRequired(false);
    setPendingAction(null);
    setSaveError(null);
  };

  const closeReauthSheet = () => {
    if (reauthLoading) return;
    setReauthRequired(false);
    setPendingAction(null);
    setReauthEmailCode('');
    setReauthTotpCode('');
    setSaveError(null);
  };

  const saveTeacherSalary = async (teacherId, reauthToken) => {
    const teacher = teachers.find((item) => item._id === teacherId);
    const monthlySalary = Number(salaryValue ?? teacher?.teacherProfile?.monthlySalary ?? 0);
    await setTeacherSalary(teacherId, monthlySalary, reauthToken);
  };

  const handleSaveSalary = async (event) => {
    event.preventDefault();
    if (!salaryTarget) return;
    setSavingSalary(true);
    setSaveError(null);
    try {
      await saveTeacherSalary(salaryTarget._id, getCachedReauthToken());
      await loadAll();
      setSalaryTarget(null);
    } catch (err) {
      if (err?.code === 'REAUTH_REQUIRED') {
        clearCachedReauthToken();
        setReauthRequired(true);
        setPendingAction({ type: 'saveSalary', teacherId: salaryTarget._id });
      } else {
        setSaveError(err);
      }
    } finally {
      setSavingSalary(false);
    }
  };

  useEffect(() => {
    if (!reauthRequired) return undefined;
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
      setCachedReauthToken(token);
      setReauthRequired(false);
      const action = pendingAction;
      setPendingAction(null);
      setReauthEmailCode('');
      setReauthTotpCode('');

      if (action?.type === 'saveSalary' && action.teacherId) {
        setSavingSalary(true);
        try {
          await saveTeacherSalary(action.teacherId, token);
          await loadAll();
          setSalaryTarget(null);
        } catch (err) {
          if (err?.code === 'REAUTH_REQUIRED') { clearCachedReauthToken(); setReauthRequired(true); setPendingAction(action); }
          else { setSaveError(err); }
        } finally {
          setSavingSalary(false);
        }
      } else if (action?.type === 'markPaid' && action.recordId) {
        setActionLoadingId(action.recordId);
        try {
          await markPayrollPaid(action.recordId, token);
          await loadAll();
        } catch (err) {
          if (err?.code === 'REAUTH_REQUIRED') { clearCachedReauthToken(); setReauthRequired(true); setPendingAction(action); }
          else { setError(err); }
        } finally {
          setActionLoadingId(null);
        }
      }
    } catch (err) {
      setSaveError(err);
    } finally {
      setReauthLoading(false);
    }
  };

  const filteredRecords = useMemo(() => {
    const base = payrollRecords.filter((r) => {
      if (filter === 'paid') return r.status === 'paid';
      if (filter === 'unpaid') return r.status === 'unpaid';
      return true;
    });
    return base.filter((r) => matchesQuery(`${r?.teacherId?.name || ''} ${r?.month || ''} ${r?.status || ''}`, query));
  }, [payrollRecords, filter, query]);

  const filteredTeachers = useMemo(() => {
    return teachers.filter((teacher) => {
      if (filter === 'all') return true;
      const monthRecord = payrollRecords.find((r) => {
        const rid = r?.teacherId?._id || r?.teacherId;
        return String(rid) === String(teacher._id) && r?.month === currentMonth;
      });
      const monthStatus = monthRecord ? (monthRecord.status === 'paid' ? 'paid' : 'unpaid') : 'not_generated';
      if (filter === 'paid') return monthStatus === 'paid';
      if (filter === 'unpaid') return monthStatus === 'unpaid';
      return true;
    });
  }, [teachers, payrollRecords, filter, currentMonth]);

  const counts = useMemo(() => ({
    all: payrollRecords.length,
    unpaid: payrollRecords.filter((r) => r.status !== 'paid').length,
    paid: payrollRecords.filter((r) => r.status === 'paid').length,
  }), [payrollRecords]);

  const showStandaloneReauth = reauthRequired && !salaryTarget;

  return (
    <section className="founder-payroll">
      <div className="founder-payroll-container">
        <div className="founder-payroll-shell">
          <div className="founder-payroll-header">
            <h1 className="founder-payroll-title">Payroll</h1>
            <Button type="button" variant="primary" onClick={() => { setError(null); setGenerateOpen(true); }}>+ Generate</Button>
          </div>

          {loading ? <Loader /> : null}
          {!loading && error ? <Banner type="error">{error?.message || 'We could not load payroll. Please try again.'}</Banner> : null}

          {!loading ? (
            <>
              <div className="founder-payroll-block">
                <div className="founder-payroll-card-head">
                  <h2 className="founder-payroll-block-title">Payroll records</h2>
                  <span className="founder-payroll-count">{payrollRecords.length}</span>
                </div>
                <div className="founder-payroll-toolbar">
                  <ListSearch id="founder-payroll-search" value={query} onChange={setQuery} placeholder="Search by teacher or month" ariaLabel="Search payroll records" />
                  <div className="founder-payroll-tabs" role="group" aria-label="Payroll filter">
                    {[
                      { key: 'all', label: `All (${counts.all})` },
                      { key: 'unpaid', label: `Unpaid (${counts.unpaid})` },
                      { key: 'paid', label: `Paid (${counts.paid})` },
                    ].map((tab) => (
                      <button key={tab.key} type="button" className={`founder-payroll-tab${filter === tab.key ? ' founder-payroll-tab--active' : ''}`} aria-pressed={filter === tab.key} onClick={() => setFilter(tab.key)}>
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {payrollRecords.length === 0 ? (
                  <p className="founder-payroll-hint">Pehle Generate payroll karein</p>
                ) : filteredRecords.length === 0 ? (
                  <p className="founder-payroll-empty">No payroll records found</p>
                ) : (
                  <div className="founder-payroll-list">
                    {filteredRecords.map((record) => {
                      const isPaid = record?.status === 'paid';
                      return (
                        <div key={record._id} className="founder-payroll-item">
                          <div className="founder-payroll-item-header">
                            <h3 className="founder-payroll-item-name">{record?.teacherId?.name || '-'}</h3>
                            <span className={`founder-payroll-status ${isPaid ? 'founder-payroll-status-paid' : 'founder-payroll-status-unpaid'}`}>
                              {isPaid ? 'Paid' : 'Unpaid'}
                            </span>
                          </div>
                          <p className="founder-payroll-item-text">Month: {record?.month || '-'}</p>
                          <p className="founder-payroll-item-text">Net Amount: {formatMoney(Number(record?.netAmount ?? 0))}</p>
                          {isPaid && record?.paidAt ? (
                            <p className="founder-payroll-item-text">Paid on: {formatDate(record.paidAt) || '-'}</p>
                          ) : null}
                          {!isPaid ? (
                            <div className="founder-payroll-item-actions">
                              <Button
                                type="button"
                                variant="primary"
                                className="founder-payroll-mark-btn"
                                disabled={actionLoadingId === record._id}
                                onClick={() => handleMarkPaid(record)}
                              >
                                {actionLoadingId === record._id ? 'Marking...' : 'Mark Paid'}
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="founder-payroll-block">
                <div className="founder-payroll-card-head">
                  <h2 className="founder-payroll-block-title">Teacher salaries</h2>
                  <span className="founder-payroll-count">{teachers.length}</span>
                </div>
                {filteredTeachers.length === 0 ? (
                  <p className="founder-payroll-empty">No teachers found</p>
                ) : (
                  <div className="founder-payroll-list">
                    {filteredTeachers.map((teacher) => {
                      const hasSalary = Number(teacher?.teacherProfile?.monthlySalary) > 0;
                      const monthRecord = payrollRecords.find((r) => {
                        const rid = r?.teacherId?._id || r?.teacherId;
                        return String(rid) === String(teacher._id) && r?.month === currentMonth;
                      });
                      const monthStatus = monthRecord ? (monthRecord.status === 'paid' ? 'paid' : 'unpaid') : 'not_generated';
                      return (
                        <div key={teacher._id} className="founder-payroll-item">
                          <div className="founder-payroll-item-header">
                            <h3 className="founder-payroll-item-name">{teacher?.name || '—'}</h3>
                            {hasSalary ? (
                              <span className={`founder-payroll-status ${
                                monthStatus === 'paid'
                                  ? 'founder-payroll-status-paid'
                                  : monthStatus === 'unpaid'
                                    ? 'founder-payroll-status-unpaid'
                                    : 'founder-payroll-status-not-generated'
                              }`}>
                                {monthStatus === 'paid' ? 'Paid' : monthStatus === 'unpaid' ? 'Unpaid' : 'Not generated'}
                              </span>
                            ) : null}
                          </div>
                          <p className="founder-payroll-item-text">Monthly salary: {hasSalary ? formatMoney(Number(teacher?.teacherProfile?.monthlySalary ?? 0)) : 'Not set'}</p>
                          <p className="founder-payroll-item-text">Email: {teacher?.email || '-'}</p>
                          {hasSalary ? (
                            <p className="founder-payroll-item-text">This month ({currentMonth}): {monthStatus === 'paid' ? 'Paid' : monthStatus === 'unpaid' ? 'Unpaid' : 'Not generated'}</p>
                          ) : null}
                          {hasSalary && monthStatus === 'not_generated' ? (
                            <p className="founder-payroll-hint founder-payroll-hint--inline">Generate payroll karein</p>
                          ) : null}
                          <div className="founder-payroll-item-actions">
                            {hasSalary && monthStatus === 'unpaid' && monthRecord ? (
                              <Button
                                type="button"
                                variant="primary"
                                className="founder-payroll-mark-btn"
                                disabled={actionLoadingId === monthRecord._id}
                                onClick={() => handleMarkPaid(monthRecord)}
                              >
                                {actionLoadingId === monthRecord._id ? 'Marking...' : 'Mark Paid'}
                              </Button>
                            ) : null}
                            <Button type="button" variant="ghost" onClick={() => openSalarySheet(teacher)}>{hasSalary ? 'Edit salary' : 'Set salary'}</Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null}

          {generateOpen ? (
            <div className="founder-payroll-sheet is-open" role="dialog" aria-modal="true" aria-label="Generate payroll">
              <button className="founder-payroll-sheet-backdrop" type="button" aria-label="Close" onClick={() => !generating && setGenerateOpen(false)} />
              <div className="founder-payroll-sheet-card">
                <div className="founder-payroll-sheet-handle" aria-hidden="true" />
                <header className="founder-payroll-sheet-head">
                  <p className="founder-payroll-sheet-name">Generate payroll</p>
                  <button className="founder-payroll-sheet-close" type="button" aria-label="Close" onClick={() => !generating && setGenerateOpen(false)} disabled={generating}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </header>
                <form className="founder-payroll-sheet-form" onSubmit={handleGenerate}>
                  <div className="founder-payroll-sheet-body">
                    {error ? <Banner type="error">{error?.message || 'Could not generate payroll.'}</Banner> : null}
                    <div className="founder-payroll-generate-field">
                      <label className="founder-payroll-generate-label" htmlFor="founder-payroll-month">Month (YYYY-MM)</label>
                      <input id="founder-payroll-month" className="founder-payroll-generate-input" type="month" value={month} onChange={(event) => setMonth(event.target.value)} required />
                    </div>
                  </div>
                  <div className="founder-payroll-sheet-footer">
                    <Button type="submit" variant="primary" className="founder-payroll-sheet-submit" disabled={generating}>{generating ? 'Generating...' : 'Generate'}</Button>
                  </div>
                </form>
              </div>
            </div>
          ) : null}

          {salaryTarget ? (
            <div className="founder-payroll-sheet is-open" role="dialog" aria-modal="true" aria-label="Set salary">
              <button className="founder-payroll-sheet-backdrop" type="button" aria-label="Close" onClick={closeSalarySheet} />
              <div className="founder-payroll-sheet-card">
                <div className="founder-payroll-sheet-handle" aria-hidden="true" />
                <header className="founder-payroll-sheet-head">
                  <p className="founder-payroll-sheet-name">Set salary</p>
                  <button className="founder-payroll-sheet-close" type="button" aria-label="Close" onClick={closeSalarySheet} disabled={savingSalary || reauthLoading}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </header>

                {!reauthRequired ? (
                  <form className="founder-payroll-sheet-form" onSubmit={handleSaveSalary}>
                    <div className="founder-payroll-sheet-body">
                      <p className="founder-payroll-item-text">Teacher: {salaryTarget?.name || '—'}</p>
                      {saveError ? <Banner type="error">{saveError?.message || 'Could not save salary.'}</Banner> : null}
                      <div className="founder-payroll-generate-field">
                        <label className="founder-payroll-generate-label" htmlFor="founder-salary-input">Monthly salary</label>
                        <input id="founder-salary-input" className="founder-payroll-generate-input" type="number" min="0" value={salaryValue} onChange={(event) => setSalaryValue(event.target.value)} />
                      </div>
                    </div>
                    <div className="founder-payroll-sheet-footer">
                      <Button type="submit" variant="primary" className="founder-payroll-sheet-submit" disabled={savingSalary}>{savingSalary ? 'Saving...' : 'Save'}</Button>
                    </div>
                  </form>
                ) : (
                  <form className="founder-payroll-sheet-form" onSubmit={handleVerifyReauth}>
                    <div className="founder-payroll-sheet-body">
                      <p className="founder-payroll-item-text">Teacher: {salaryTarget?.name || '—'}</p>
                      {saveError ? <Banner type="error">{saveError?.message || 'Could not save salary.'}</Banner> : null}
                      <p className="founder-dashboard-reauth-text">Re-authentication required. Enter codes sent to your email/authenticator.</p>
                      <div className="founder-dashboard-reauth-field">
                        <label className="founder-dashboard-reauth-label" htmlFor="founder-reauth-email-code">Email code</label>
                        <input id="founder-reauth-email-code" className="founder-dashboard-reauth-input" type="text" inputMode="numeric" maxLength={6} value={reauthEmailCode} onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
                      </div>
                      <div className="founder-dashboard-reauth-field">
                        <label className="founder-dashboard-reauth-label" htmlFor="founder-reauth-totp-code">Authenticator code</label>
                        <input id="founder-reauth-totp-code" className="founder-dashboard-reauth-input" type="text" inputMode="numeric" maxLength={6} value={reauthTotpCode} onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
                      </div>
                    </div>
                    <div className="founder-payroll-sheet-footer">
                      <Button type="submit" variant="primary" className="founder-payroll-sheet-submit" disabled={reauthLoading}>{reauthLoading ? 'Verifying...' : 'Verify & Save'}</Button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          ) : null}

          {showStandaloneReauth ? (
            <div className="founder-payroll-sheet is-open" role="dialog" aria-modal="true" aria-label="Re-authentication required">
              <button className="founder-payroll-sheet-backdrop" type="button" aria-label="Close" onClick={closeReauthSheet} />
              <div className="founder-payroll-sheet-card">
                <div className="founder-payroll-sheet-handle" aria-hidden="true" />
                <header className="founder-payroll-sheet-head">
                  <p className="founder-payroll-sheet-name">Verify to continue</p>
                  <button className="founder-payroll-sheet-close" type="button" aria-label="Close" onClick={closeReauthSheet} disabled={reauthLoading}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </header>
                <form className="founder-payroll-sheet-form" onSubmit={handleVerifyReauth}>
                  <div className="founder-payroll-sheet-body">
                    {pendingAction?.label ? <p className="founder-payroll-item-text">Action: {pendingAction.label}</p> : null}
                    {saveError ? <Banner type="error">{saveError?.message || 'Could not verify.'}</Banner> : null}
                    <p className="founder-dashboard-reauth-text">Re-authentication required. Enter codes sent to your email/authenticator.</p>
                    <div className="founder-dashboard-reauth-field">
                      <label className="founder-dashboard-reauth-label" htmlFor="founder-reauth-email-code-standalone">Email code</label>
                      <input id="founder-reauth-email-code-standalone" className="founder-dashboard-reauth-input" type="text" inputMode="numeric" maxLength={6} value={reauthEmailCode} onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
                    </div>
                    <div className="founder-dashboard-reauth-field">
                      <label className="founder-dashboard-reauth-label" htmlFor="founder-reauth-totp-code-standalone">Authenticator code</label>
                      <input id="founder-reauth-totp-code-standalone" className="founder-dashboard-reauth-input" type="text" inputMode="numeric" maxLength={6} value={reauthTotpCode} onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
                    </div>
                  </div>
                  <div className="founder-payroll-sheet-footer">
                    <Button type="submit" variant="primary" className="founder-payroll-sheet-submit" disabled={reauthLoading}>{reauthLoading ? 'Verifying...' : 'Verify & Continue'}</Button>
                  </div>
                </form>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { FounderPayroll };
