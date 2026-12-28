import { useEffect, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { createAdmissionInquiry, getBatchesByLevel } from '../../services/publicService';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './Admission.css';

const Admission = () => {
  const t = useTranslate();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    selectedLevel: '1',
    batchId: '',
    turnstileToken: 'dummy_token'
  });
  const [batches, setBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailSuggestion, setEmailSuggestion] = useState('');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setBatchesLoading(true);
      try {
        const response = await getBatchesByLevel(form.selectedLevel);
        if (!cancelled) setBatches(response?.data || []);
      } catch (err) {
        if (!cancelled) setBatches([]);
      } finally {
        if (!cancelled) setBatchesLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [form.selectedLevel]);

  useEffect(() => {
    setForm((prev) => ({ ...prev, batchId: '' }));
  }, [form.selectedLevel]);

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === 'email') {
      setEmailError('');
      setEmailSuggestion('');
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const invalidEmail = emailValidationError(form.email, t);
    if (invalidEmail) {
      setEmailError(invalidEmail);
      setEmailSuggestion(emailTypoSuggestion(form.email) || '');
      return;
    }
    submitInquiry();
  };

  const handleAcceptEmailSuggestion = () => {
    setForm((prev) => ({ ...prev, email: emailSuggestion }));
    setEmailError('');
    setEmailSuggestion('');
  };

  const submitInquiry = async () => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await createAdmissionInquiry({
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        selectedLevel: Number(form.selectedLevel),
        batchId: form.batchId.trim() || undefined,
        turnstileToken: form.turnstileToken
      });
      setForm({
        name: '',
        phone: '',
        email: '',
        selectedLevel: '1',
        batchId: '',
        turnstileToken: 'dummy_token'
      });
      setEmailError('');
      setEmailSuggestion('');
      setSuccess(t('public.admission.success'));
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="admission">
      <div className="admission-container">
        <div className="admission-head">
          <p className="admission-eyebrow">{t('public.admission.eyebrow')}</p>
          <h1 className="admission-title">{t('public.admission.title')}</h1>
          <p className="admission-sub">{t('public.admission.subtitle')}</p>
        </div>

        {submitting ? <Loader /> : null}

        {!submitting && error ? (
          <Banner type="error">{t('public.admission.error')}</Banner>
        ) : null}

        {!submitting && success ? (
          <div className="admission-success-card" role="status" aria-live="polite">
            <div className="admission-success-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="m8 12 3 3 5-6" />
              </svg>
            </div>
            <h2 className="admission-success-title">{t('public.admission.successTitle')}</h2>
            <p className="admission-success-text">{t('public.admission.successText')}</p>
          </div>
        ) : null}

        {!success ? (
          <form className="admission-form" onSubmit={handleSubmit} noValidate>
            <div className="admission-form-body">
              <div className="admission-step">
                <p className="admission-step-label">{t('public.admission.step1')}</p>
                <h2 className="admission-step-title">{t('public.admission.personalDetails')}</h2>
              </div>

              <div className="admission-row">
                <div className="admission-field">
                  <label className="admission-label" htmlFor="admission-name">{t('public.admission.name')}</label>
                  <input
                    id="admission-name"
                    className="admission-input"
                    type="text"
                    value={form.name}
                    onChange={handleChange('name')}
                    placeholder={t('public.admission.namePlaceholder')}
                    required
                  />
                </div>

                <div className="admission-field">
                  <label className="admission-label" htmlFor="admission-phone">{t('public.admission.phone')}</label>
                  <input
                    id="admission-phone"
                    className="admission-input"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange('phone')}
                    placeholder="03XXXXXXXXX"
                    required
                  />
                </div>
              </div>

              <div className="admission-field">
                <label className="admission-label" htmlFor="admission-email">{t('public.admission.email')}</label>
                <input
                  id="admission-email"
                  className="admission-input"
                  type="email"
                  value={form.email}
                  onChange={handleChange('email')}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(emailError)}
                  required
                />
                <EmailFieldError
                  error={emailError}
                  suggestion={emailSuggestion}
                  onAccept={handleAcceptEmailSuggestion}
                  className="admission-error"
                />
              </div>

              <div className="admission-step admission-step--next">
                <p className="admission-step-label">{t('public.admission.step2')}</p>
                <h2 className="admission-step-title">{t('public.admission.courseSelection')}</h2>
              </div>

              <div className="admission-row">
                <div className="admission-field">
                  <label className="admission-label" htmlFor="admission-level">{t('public.admission.level')}</label>
                  <select
                    id="admission-level"
                    className="admission-input"
                    value={form.selectedLevel}
                    onChange={handleChange('selectedLevel')}
                    required
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((level) => (
                      <option key={level} value={level}>{t('public.admission.levelOption', { level: new Intl.NumberFormat(t.lang || 'en').format(level) })}</option>
                    ))}
                  </select>
                </div>

                <div className="admission-field">
                  <label className="admission-label" htmlFor="admission-batch">{t('public.admission.batch')}</label>
                  {batchesLoading ? <Loader /> : null}
                  <select
                    id="admission-batch"
                    className="admission-input"
                    value={form.batchId}
                    onChange={handleChange('batchId')}
                  >
                    <option value="">{t('public.admission.batchPlaceholder')}</option>
                    {batches.length === 0 && !batchesLoading ? (
                      <option value="" disabled>{t('public.admission.noBatch')}</option>
                    ) : null}
                    {batches.map((batch) => {
                      const id = batch.id || batch._id;
                      return (
                        <option key={id} value={id}>{batch.name}</option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>

            <div className="admission-submit-bar">
              <Button type="submit" variant="primary" className="admission-submit" disabled={submitting}>
                {submitting ? t('public.admission.submitting') : t('public.admission.submit')}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </section>
  );
};

export { Admission };
export default Admission;
