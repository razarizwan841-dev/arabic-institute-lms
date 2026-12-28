import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useTranslate } from '../../hooks/useTranslate';
import {
  getFeeStatus,
  generateVoucher,
  submitReceipt,
  getReceiptDownloadUrl,
} from '../../services/studentService';
import { formatMoney } from '../../utils/formatMoney';
import { formatDate } from '../../utils/formatDate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './StudentFees.css';

const TODAY_DATE_STR = new Date().toISOString().split('T')[0];

const getTabFromHash = () => {
  const hash = window.location.hash;
  if (hash === '#history') return 'history';
  return 'fees';
};

const getFeePill = (feeStatus) => {
  if (!feeStatus) return { key: 'status.unknown', tone: 'muted' };
  if (feeStatus.isLocked) return { key: 'status.locked', tone: 'danger' };
  const latest = feeStatus.payments?.[0];
  if (latest?.status === 'pending') return { key: 'status.pending', tone: 'warn' };
  if (latest?.status === 'approved' || latest?.status === 'paid') return { key: 'status.paid', tone: 'ok' };
  return { key: 'status.due', tone: 'warn' };
};

const PAYMENT_STATUS_KEY = {
  pending: 'status.pending',
  approved: 'status.approved',
  paid: 'status.paid',
  rejected: 'status.rejected',
};

const getPaymentStatusKey = (status) => PAYMENT_STATUS_KEY[String(status || '').toLowerCase()] || 'status.unknown';

const StudentFees = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [feeStatus, setFeeStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [activeTab, setActiveTab] = useState(getTabFromHash);

  const [voucherMonth, setVoucherMonth] = useState('');
  const [voucherLoading, setVoucherLoading] = useState(false);

  const [receiptAmount, setReceiptAmount] = useState('');
  const [receiptPaidAt, setReceiptPaidAt] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receiptLoadingId, setReceiptLoadingId] = useState(null);

  const loadFeeStatus = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const response = await getFeeStatus();
      setFeeStatus(response?.data || null);
    } catch (err) {
      setError(err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getFeeStatus();
        if (!cancelled) setFeeStatus(response?.data || null);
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

  useEffect(() => {
    const onHashChange = () => setActiveTab(getTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    const hash = tab === 'history' ? '#history' : '';
    const url = `${window.location.pathname}${window.location.search}${hash}`;
    window.history.replaceState(null, '', url);
  };

  const handleGenerateVoucher = async (event) => {
    event.preventDefault();
    setVoucherLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await generateVoucher({ forMonth: voucherMonth });
      setSuccess(t('student.fees.voucherGenerated'));
      await loadFeeStatus({ silent: true });
    } catch (err) {
      setError(err);
    } finally {
      setVoucherLoading(false);
    }
  };

  const handleReceiptSubmit = async (event) => {
    event.preventDefault();
    if (!receiptPaidAt) {
      setError({ message: t('student.fees.paymentDateRequired') });
      return;
    }
    const formData = new FormData();
    if (receiptAmount) formData.append('amount', receiptAmount);
    if (receiptPaidAt) {
      formData.append('forMonth', receiptPaidAt.slice(0, 7));
      formData.append('paidAt', new Date(receiptPaidAt).toISOString());
    }
    if (receiptFile) formData.append('file', receiptFile);

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await submitReceipt(formData);
      setReceiptPaidAt('');
      setReceiptAmount('');
      setReceiptFile(null);
      setSuccess(t('student.fees.receiptSubmitted'));
      await loadFeeStatus({ silent: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewReceipt = async (paymentId) => {
    setReceiptLoadingId(paymentId);
    setError(null);
    try {
      const response = await getReceiptDownloadUrl(paymentId);
      const signedUrl = response?.data?.signedUrl;
      if (signedUrl) window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err);
    } finally {
      setReceiptLoadingId(null);
    }
  };

  const payments = feeStatus?.payments || [];
  const feePill = getFeePill(feeStatus);
  const formatCount = (value) => new Intl.NumberFormat(lang || 'en').format(Number(value || 0));

  return (
    <section className="student-fees">
      <div className="student-fees-container">
        <div className="student-fees-shell">
          <h1 className="student-fees-title">{t('student.fees.title')}</h1>

          <div className="student-fees-tabs" role="tablist" aria-label={t('student.fees.sectionsAria')}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'fees'}
              className={`student-fees-tab${activeTab === 'fees' ? ' is-active' : ''}`}
              onClick={() => handleTabChange('fees')}
            >
              {t('student.fees.tabFees')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              className={`student-fees-tab${activeTab === 'history' ? ' is-active' : ''}`}
              onClick={() => handleTabChange('history')}
            >
              {t('student.fees.tabHistory', { count: formatCount(payments.length) })}
            </button>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('student.fees.loadError')}</Banner>
          ) : null}

          {!loading && success ? <Banner type="success">{success}</Banner> : null}

          {!loading && feeStatus ? (
            <>
              {activeTab === 'fees' ? (
                <>
                  <div className="student-fees-card">
                    <div className="student-fees-card-head">
                      <h2 className="student-fees-card-title">{t('student.fees.summary')}</h2>
                      <span className={`student-fees-pill student-fees-pill--${feePill.tone}`}>{t(feePill.key)}</span>
                    </div>

                    <div className="student-fees-meta">
                      <div className="student-fees-meta-item">
                        <p className="student-fees-label">{t('student.fees.monthlyFee')}</p>
                        <p className="student-fees-value">{formatMoney(feeStatus.monthlyFee, lang)}</p>
                      </div>
                      <div className="student-fees-meta-item">
                        <p className="student-fees-label">{t('student.fees.dueDate')}</p>
                        <p className="student-fees-value">{formatDate(feeStatus.nextFeeDueDate, lang) || '-'}</p>
                      </div>
                    </div>

                    {feeStatus.isLocked ? (
                      <p className="student-fees-lock">{t('student.fees.lockReason', { reason: feeStatus.lockReason || t('student.fees.lockDefault') })}</p>
                    ) : null}
                  </div>

                  <div className="student-fees-card">
                    <div className="student-fees-card-head">
                      <h2 className="student-fees-card-title">{t('student.fees.generateVoucher')}</h2>
                    </div>
                    <form className="student-fees-form" onSubmit={handleGenerateVoucher}>
                      <div className="student-fees-field">
                        <label className="student-fees-label" htmlFor="student-fees-voucher-month">{t('student.fees.monthLabel')}</label>
                        <input
                          id="student-fees-voucher-month"
                          className="student-fees-input"
                          type="month"
                          value={voucherMonth}
                          onChange={(event) => setVoucherMonth(event.target.value)}
                        />
                      </div>
                      <button type="submit" className="student-fees-btn student-fees-btn--primary" disabled={voucherLoading}>
                        {voucherLoading ? t('common.generating') : t('student.fees.generateVoucher')}
                      </button>
                    </form>
                  </div>

                  <div className="student-fees-card">
                    <div className="student-fees-card-head">
                      <h2 className="student-fees-card-title">{t('student.fees.uploadReceipt')}</h2>
                    </div>
                    <form className="student-fees-form" onSubmit={handleReceiptSubmit}>
                      <div className="student-fees-field">
                        <label className="student-fees-label" htmlFor="student-fees-receipt-file">{t('student.fees.receiptFile')}</label>
                        <input
                          id="student-fees-receipt-file"
                          className="student-fees-input"
                          type="file"
                          accept="image/jpeg,image/png,application/pdf"
                          onChange={(event) => setReceiptFile(event.target.files?.[0] || null)}
                        />
                      </div>
                      <div className="student-fees-field">
                        <label className="student-fees-label" htmlFor="student-fees-amount">{t('student.fees.amountOptional')}</label>
                        <input
                          id="student-fees-amount"
                          className="student-fees-input"
                          type="number"
                          min="0"
                          value={receiptAmount}
                          onChange={(event) => setReceiptAmount(event.target.value)}
                          placeholder={t('student.fees.monthlySalaryPlaceholder')}
                        />
                      </div>
                      <div className="student-fees-field">
                        <label className="student-fees-label" htmlFor="student-fees-paid-at">{t('student.fees.paymentDate')}</label>
                        <input
                          id="student-fees-paid-at"
                          className="student-fees-input"
                          type="date"
                          max={TODAY_DATE_STR}
                          value={receiptPaidAt}
                          onChange={(event) => setReceiptPaidAt(event.target.value)}
                        />
                      </div>
                      <button type="submit" className="student-fees-btn student-fees-btn--primary" disabled={submitting || !receiptFile}>
                        {submitting ? t('common.submitting') : t('student.fees.submitPayment')}
                      </button>
                    </form>
                  </div>
                </>
              ) : null}

              {activeTab === 'history' ? (
                <div className="student-fees-card" id="history">
                  <div className="student-fees-card-head">
                    <h2 className="student-fees-card-title">{t('student.fees.paymentsHistory')}</h2>
                    <span className="student-fees-count">{formatCount(payments.length)}</span>
                  </div>

                  {payments.length ? (
                    <div className="student-fees-list">
                      {payments.map((payment) => (
                        <div key={payment._id} className="student-fees-payment">
                          <div className="student-fees-payment-row">
                            <p className="student-fees-payment-month">{payment.forMonth}</p>
                            <span className={`student-fees-pill student-fees-pill--small student-fees-pill--${payment.status === 'approved' || payment.status === 'paid' ? 'ok' : payment.status === 'pending' ? 'warn' : 'muted'}`}>
                              {t(getPaymentStatusKey(payment.status))}
                            </span>
                          </div>
                          <p className="student-fees-payment-meta">
                            {formatMoney(payment.amount, lang)}
                            <span className="student-fees-dot" aria-hidden="true">•</span>
                            {t('student.fees.paidOn', { date: formatDate(payment.paidAt, lang) || '-' })}
                          </p>
                          <p className="student-fees-payment-meta">
                            {t('student.fees.submittedOn', { date: formatDate(payment.createdAt, lang) || '-' })}
                            {payment.reviewedAt ? (
                              <>
                                <span className="student-fees-dot" aria-hidden="true">•</span>
                                {t('student.fees.reviewedOn', { date: formatDate(payment.reviewedAt, lang) || '-' })}
                              </>
                            ) : null}
                          </p>
                          {payment.receiptKey ? (
                            <button
                              type="button"
                              className="student-fees-link-btn"
                              disabled={receiptLoadingId === payment._id}
                              onClick={() => handleViewReceipt(payment._id)}
                            >
                              {receiptLoadingId === payment._id ? t('common.opening') : t('student.fees.viewReceipt')}
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="student-fees-empty">{t('student.fees.noHistory')}</p>
                  )}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { StudentFees };
