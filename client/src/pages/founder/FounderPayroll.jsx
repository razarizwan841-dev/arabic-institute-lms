import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { generatePayroll, getPayroll, markPayrollPaid } from '../../services/founderService';
import { formatMoney } from '../../utils/formatMoney';
import { useTranslate } from '../../hooks/useTranslate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './FounderPayroll.css';

const FounderPayroll = () => {
  const translate = useTranslate();
  const [month, setMonth] = useState('');
  const [payrollRecords, setPayrollRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const loadPayroll = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getPayroll();
      setPayrollRecords(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getPayroll();
        if (!cancelled) {
          setPayrollRecords(response?.data || []);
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

  const handleGenerate = async (event) => {
    event.preventDefault();
    if (!month.trim()) {
      setError({ message: 'Month is required (YYYY-MM format)' });
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      await generatePayroll(month.trim());
      await loadPayroll();
    } catch (err) {
      setError(err);
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkPaid = async (record) => {
    setActionLoadingId(record._id);
    setError(null);
    try {
      await markPayrollPaid(record._id);
      await loadPayroll();
    } catch (err) {
      setError(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <section className="founder-payroll">
      <div className="founder-payroll-container">
        <div className="glass-card founder-payroll-card">
          <h1 className="founder-payroll-title">{translate('term.payroll')}</h1>

          <form className="founder-payroll-generate" onSubmit={handleGenerate}>
            <div className="founder-payroll-generate-field">
              <label className="founder-payroll-generate-label" htmlFor="founder-payroll-month">
                Month (YYYY-MM)
              </label>
              <input
                id="founder-payroll-month"
                className="founder-payroll-generate-input"
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" className="founder-payroll-generate-btn" disabled={generating}>
              {generating ? 'Generating...' : 'Generate'}
            </Button>
          </form>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load payroll. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && payrollRecords.length === 0 ? (
            <p className="founder-payroll-empty">No payroll records yet</p>
          ) : null}

          {!loading && !error && payrollRecords.length > 0 ? (
            <div className="founder-payroll-list">
              {payrollRecords.map((record) => (
                <div key={record._id} className="founder-payroll-item">
                  <div className="founder-payroll-item-header">
                    <h3 className="founder-payroll-item-name">{record?.teacherId?.name || '—'}</h3>
                    <span className={`founder-payroll-status founder-payroll-status-${record?.status || 'unpaid'}`}>{record?.status}</span>
                  </div>
                  <p className="founder-payroll-item-text">Month: {record?.month}</p>
                  <p className="founder-payroll-item-text">Net Amount: {formatMoney(Number(record?.netAmount ?? 0))}</p>
                  <div className="founder-payroll-item-actions">
                    {record?.status === 'unpaid' ? (
                      <Button
                        type="button"
                        variant="primary"
                        className="founder-payroll-mark-paid"
                        disabled={actionLoadingId === record._id}
                        onClick={() => handleMarkPaid(record)}
                      >
                        {actionLoadingId === record._id ? 'Marking...' : 'Mark Paid'}
                      </Button>
                    ) : null}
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

export { FounderPayroll };
