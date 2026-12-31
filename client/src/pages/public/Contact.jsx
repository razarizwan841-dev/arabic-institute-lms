import { useMemo, useState } from 'react';
import { Button } from '../../components/common/Button';
import { Banner } from '../../components/common/Banner';
import { SectionChips } from '../../components/common/SectionChips';
import { createContactMessage } from '../../services/publicService';
import { useTranslate } from '../../hooks/useTranslate';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import '../../components/common/Banner.css';
import './Contact.css';

const WHATSAPP_NUMBER = '923702062229';
const MAP_LINK = 'https://www.google.com/maps/search/?api=1&query=Zeenat+Square+Liaquatabad+F.C.+Area+Karachi+Pakistan';
const TEST_TURNSTILE_TOKEN = '1x0000000000000000000000';

const INITIAL_FORM = {
  name: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
};

const Icon = ({ children }) => (
  <span className="contact-info-icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  </span>
);

const Contact = () => {
  const t = useTranslate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [emailSuggestion, setEmailSuggestion] = useState('');
  const [submitError, setSubmitError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  const chips = useMemo(() => ([
    { id: 'details', label: t('public.contact.detailsChip') },
    { id: 'form', label: t('public.contact.formChip') },
  ]), [t]);

  const validateForm = (current) => {
    const errors = {};
    if (!current.name.trim()) errors.name = t('public.contact.nameRequired');
    const emailError = emailValidationError(current.email, t);
    if (emailError) errors.email = emailError;
    if (!current.phone.trim()) errors.phone = t('public.contact.phoneRequired');
    if (!current.subject.trim()) errors.subject = t('public.contact.categoryRequired');
    if (!current.message.trim()) errors.message = t('public.contact.messageRequired');
    return errors;
  };

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === 'email') {
      setEmailSuggestion('');
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleAcceptEmailSuggestion = () => {
    setForm((prev) => ({ ...prev, email: emailSuggestion }));
    setEmailSuggestion('');
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.email;
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const errors = validateForm(form);
    setEmailSuggestion(errors.email ? emailTypoSuggestion(form.email) || '' : '');
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setLoading(true);
    setSubmitError(null);
    setSuccessMessage(null);

    try {
      await createContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        subject: form.subject.trim(),
        message: form.message.trim(),
        turnstileToken: TEST_TURNSTILE_TOKEN,
      });

      setSuccessMessage(t('public.contact.success'));
      setForm(INITIAL_FORM);
      setFieldErrors({});
      setEmailSuggestion('');
    } catch (err) {
      setSubmitError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="contact">
      <div className="contact-container">
        <div className="contact-head">
          <p className="contact-eyebrow">{t('public.contact.eyebrow')}</p>
          <h1 className="contact-title">{t('public.contact.title')}</h1>
          <p className="contact-sub">{t('public.contact.subtitle')}</p>
        </div>
      </div>

      <SectionChips
        items={chips}
        ariaLabel={t('public.contact.chipsAria')}
        className="contact-section-chips"
        getOffset={() => {
          const isDesktop = window.innerWidth >= 1024;
          const headerH = isDesktop ? 124 : 60;
          const chipsH = isDesktop ? 0 : 56;
          return headerH + chipsH + 12;
        }}
      />

      <div className="contact-container">
        <div className="contact-grid">
          <div id="details" className="contact-info contact-anchor-section">
            <div className="contact-info-card">
              <Icon><path d="M12 21s-7-4.4-7-10a7 7 0 1 1 14 0c0 5.6-7 10-7 10z" /><circle cx="12" cy="11" r="2.5" /></Icon>
              <div className="contact-info-body">
                <h2 className="contact-info-title">{t('public.contact.addressTitle')}</h2>
                <p className="contact-info-value">{t('public.contact.addressValue')}</p>
                <a className="contact-info-link" href={MAP_LINK} target="_blank" rel="noopener noreferrer">{t('public.contact.openMap')}</a>
              </div>
            </div>

            <div className="contact-info-card">
              <Icon><path d="M22 16.9v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 5.17 12.8 19.8 19.8 0 0 1 2.11 4.14 2 2 0 0 1 4.09 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L8.09 10a16 16 0 0 0 5.91 5.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 16.9z" /></Icon>
              <div className="contact-info-body">
                <h2 className="contact-info-title">{t('public.contact.phoneTitle')}</h2>
                <a className="contact-info-link" href="tel:03702062229">03702062229</a>
              </div>
            </div>

            <div className="contact-info-card">
              <Icon><path d="M4 6h16v12H4z" /><path d="m22 6-10 7L2 6" /></Icon>
              <div className="contact-info-body">
                <h2 className="contact-info-title">{t('public.contact.emailTitle')}</h2>
                <a className="contact-info-link" href="mailto:institutearabicshariah@gmail.com">institutearabicshariah@gmail.com</a>
              </div>
            </div>

            <div className="contact-info-card">
              <Icon><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" /></Icon>
              <div className="contact-info-body">
                <h2 className="contact-info-title">{t('public.contact.whatsappTitle')}</h2>
                <a className="contact-info-link" href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer">{t('public.contact.whatsappCta')}</a>
              </div>
            </div>

            <div className="contact-info-card">
              <Icon><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></Icon>
              <div className="contact-info-body">
                <h2 className="contact-info-title">{t('public.contact.hoursTitle')}</h2>
                <p className="contact-info-value">{t('public.contact.hoursValue')}</p>
              </div>
            </div>
          </div>

          <div id="form" className="contact-form-card contact-anchor-section">
            <h2 className="contact-form-title">{t('public.contact.formTitle')}</h2>

            {successMessage ? <Banner type="success">{successMessage}</Banner> : null}
            {submitError ? (
              <Banner type="error">{t('public.contact.error')}</Banner>
            ) : null}

            <form className="contact-form-fields" onSubmit={handleSubmit} noValidate>
              <div className="contact-field">
                <label className="contact-label" htmlFor="contact-name">{t('public.contact.fullName')}</label>
                <input
                  id="contact-name"
                  className="contact-input"
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={updateField}
                  placeholder={t('public.contact.fullNamePlaceholder')}
                  autoComplete="name"
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name ? <p className="contact-error">{fieldErrors.name}</p> : null}
              </div>

              <div className="contact-field">
                <label className="contact-label" htmlFor="contact-email">{t('public.contact.emailLabel')}</label>
                <input
                  id="contact-email"
                  className="contact-input"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={updateField}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(fieldErrors.email)}
                />
                <EmailFieldError
                  error={fieldErrors.email}
                  suggestion={emailSuggestion}
                  onAccept={handleAcceptEmailSuggestion}
                  className="contact-error"
                />
              </div>

              <div className="contact-field">
                <label className="contact-label" htmlFor="contact-phone">{t('public.contact.phoneLabel')}</label>
                <input
                  id="contact-phone"
                  className="contact-input"
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={updateField}
                  placeholder="03XXXXXXXXXX"
                  autoComplete="tel"
                  aria-invalid={Boolean(fieldErrors.phone)}
                />
                {fieldErrors.phone ? <p className="contact-error">{fieldErrors.phone}</p> : null}
              </div>

              <div className="contact-field">
                <label className="contact-label" htmlFor="contact-subject">{t('public.contact.categoryLabel')}</label>
                <input
                  id="contact-subject"
                  className="contact-input"
                  type="text"
                  name="subject"
                  value={form.subject}
                  onChange={updateField}
                  placeholder={t('public.contact.categoryPlaceholder')}
                  aria-invalid={Boolean(fieldErrors.subject)}
                />
                {fieldErrors.subject ? <p className="contact-error">{fieldErrors.subject}</p> : null}
              </div>

              <div className="contact-field">
                <label className="contact-label" htmlFor="contact-message">{t('public.contact.messageLabel')}</label>
                <textarea
                  id="contact-message"
                  className="contact-textarea"
                  name="message"
                  value={form.message}
                  onChange={updateField}
                  placeholder={t('public.contact.messagePlaceholder')}
                  aria-invalid={Boolean(fieldErrors.message)}
                />
                {fieldErrors.message ? <p className="contact-error">{fieldErrors.message}</p> : null}
              </div>

              <Button type="submit" variant="primary" className="contact-submit" disabled={loading}>
                {loading ? t('public.contact.sending') : t('public.contact.send')}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

export { Contact };
