import { useEffect, useState } from 'react';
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
    const invalidEmail = emailValidationError(form.email);
    if (invalidEmail) {
      setEmailError(invalidEmail);
      setEmailSuggestion(emailTypoSuggestion(form.email) || '');
      return;
    }
    submitInquiry();
  };

  // STEP EMAIL-S2: typo suggestion ko ek click mein accept karo (email field update)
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
      setSuccess('Aap ki admission inquiry mil gayi, hum jaldi rabta karenge');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="admission">
      <div className="admission-container">
        <div className="glass-card admission-card">
          <h1 className="admission-title">Admission</h1>

          {submitting ? <Loader /> : null}

          {!submitting && error ? (
            <Banner type="error">{error?.message || 'We could not submit your admission inquiry. Please try again.'}</Banner>
          ) : null}

          {!submitting && success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          <form className="admission-form" onSubmit={handleSubmit} noValidate>
            <div className="admission-field">
              <label className="admission-label" htmlFor="admission-name">Name</label>
              <input
                id="admission-name"
                className="admission-input"
                type="text"
                value={form.name}
                onChange={handleChange('name')}
                required
              />
            </div>
            <div className="admission-field">
              <label className="admission-label" htmlFor="admission-phone">Phone</label>
              <input
                id="admission-phone"
                className="admission-input"
                type="tel"
                value={form.phone}
                onChange={handleChange('phone')}
                required
              />
            </div>
            <div className="admission-field">
              <label className="admission-label" htmlFor="admission-email">Email</label>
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
            <div className="admission-field">
              <label className="admission-label" htmlFor="admission-level">Selected Level</label>
              <select
                id="admission-level"
                className="admission-input"
                value={form.selectedLevel}
                onChange={handleChange('selectedLevel')}
                required
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </div>
            <div className="admission-field">
              <label className="admission-label" htmlFor="admission-batch">Batch (optional)</label>
              {batchesLoading ? <Loader /> : null}
              <select
                id="admission-batch"
                className="admission-input"
                value={form.batchId}
                onChange={handleChange('batchId')}
              >
                <option value="">Batch chunein (optional)</option>
                {batches.length === 0 && !batchesLoading ? (
                  <option value="" disabled>Abhi koi batch nahi, admin se rabta karein</option>
                ) : null}
                {batches.map((batch) => {
                  const id = batch.id || batch._id;
                  return (
                    <option key={id} value={id}>{batch.name}</option>
                  );
                })}
              </select>
            </div>
            <Button type="submit" variant="primary" className="admission-submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Admission Inquiry'}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
};

export { Admission };
export default Admission;