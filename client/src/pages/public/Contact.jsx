import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Banner } from '../../components/common/Banner';
import { createContactMessage } from '../../services/publicService';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import '../../components/common/Banner.css';
import './Contact.css';

const WHATSAPP_NUMBER = '923702062229';
const TEST_TURNSTILE_TOKEN = '1x0000000000000000000000';

const INITIAL_FORM = {
  name: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
};

const INFO_CARDS = [
  { title: 'Address', value: 'Zeenat Square, Liaquatabad, F.C. Area, Karachi, Pakistan' },
  { title: 'Phone', value: '03702062229' },
  { title: 'Email', value: 'institutearabicshariah@gmail.com' },
  { title: 'Office Hours', value: 'Mon-Sat 11 AM - 9 PM, Sunday closed' },
];

const validateForm = (form) => {
  const errors = {};

  if (!form.name.trim()) {
    errors.name = 'Full name is required';
  }

  const emailError = emailValidationError(form.email);
  if (emailError) {
    errors.email = emailError;
  }

  if (!form.phone.trim()) {
    errors.phone = 'Phone is required';
  }

  if (!form.subject.trim()) {
    errors.subject = 'Subject is required';
  }

  if (!form.message.trim()) {
    errors.message = 'Message is required';
  }

  return errors;
};

const Contact = () => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [emailSuggestion, setEmailSuggestion] = useState('');
  const [submitError, setSubmitError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [loading, setLoading] = useState(false);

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

  // STEP EMAIL-S2: typo suggestion ko ek click mein accept karo (email field update)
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

      setSuccessMessage('Thank you! Your message has been sent. We will get back to you soon.');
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
      <div className="contact-grid">
        <div className="contact-info">
          {INFO_CARDS.map((card) => (
            <div key={card.title} className="glass-card contact-info-card">
              <h3 className="contact-info-title">{card.title}</h3>
              <p className="contact-info-value">{card.value}</p>
            </div>
          ))}
          <a
            className="btn btn-primary contact-whatsapp"
            href={`https://wa.me/${WHATSAPP_NUMBER}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp Us
          </a>
        </div>

        <div className="glass-card contact-form">
          <h2 className="contact-form-title">Send Us a Message</h2>

          {successMessage ? <Banner type="success">{successMessage}</Banner> : null}
          {submitError ? (
            <Banner type="error">{submitError?.message || 'We could not send your message. Please try again.'}</Banner>
          ) : null}

          <form className="contact-form-fields" onSubmit={handleSubmit} noValidate>
            <div className="contact-field">
              <label className="contact-label" htmlFor="contact-name">
                Full Name
              </label>
              <input
                id="contact-name"
                className="contact-input"
                type="text"
                name="name"
                value={form.name}
                onChange={updateField}
                placeholder="Your full name"
                autoComplete="name"
                aria-invalid={Boolean(fieldErrors.name)}
              />
              {fieldErrors.name ? <p className="contact-error">{fieldErrors.name}</p> : null}
            </div>

            <div className="contact-field">
              <label className="contact-label" htmlFor="contact-email">
                Email
              </label>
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
              <label className="contact-label" htmlFor="contact-phone">
                Phone
              </label>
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
              <label className="contact-label" htmlFor="contact-subject">
                Subject
              </label>
              <input
                id="contact-subject"
                className="contact-input"
                type="text"
                name="subject"
                value={form.subject}
                onChange={updateField}
                placeholder="Enter message subject"
                aria-invalid={Boolean(fieldErrors.subject)}
              />
              {fieldErrors.subject ? <p className="contact-error">{fieldErrors.subject}</p> : null}
            </div>

            <div className="contact-field">
              <label className="contact-label" htmlFor="contact-message">
                Message
              </label>
              <textarea
                id="contact-message"
                className="contact-textarea"
                name="message"
                value={form.message}
                onChange={updateField}
                placeholder="How can we help?"
                aria-invalid={Boolean(fieldErrors.message)}
              />
              {fieldErrors.message ? <p className="contact-error">{fieldErrors.message}</p> : null}
            </div>

            <Button type="submit" variant="primary" className="contact-submit" disabled={loading}>
              {loading ? 'Sending...' : 'Send Message'}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
};

export { Contact };
