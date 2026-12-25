import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { Banner } from '../../components/common/Banner';
import { completeSignup, requestSignupOtp, verifySignupOtp } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { useTranslate } from '../../hooks/useTranslate';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import '../../components/common/Banner.css';
import './SignUp.css';

const RESEND_COOLDOWN_SECONDS = 60;
const HOME = { student: '/student', teacher: '/teacher', admin: '/admin', founder: '/founder' };

const SignUp = () => {
  const navigate = useNavigate();
  const translate = useTranslate();
  const { user, loading, refreshUser } = useAuth();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailSuggestion, setEmailSuggestion] = useState('');
  const [codeError, setCodeError] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [requestedLevel, setRequestedLevel] = useState('');
  const [classMode, setClassMode] = useState('');
  const [gender, setGender] = useState('');
  const [nameError, setNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [levelError, setLevelError] = useState('');
  const [classModeError, setClassModeError] = useState('');
  const [genderError, setGenderError] = useState('');
  const [error, setError] = useState(null);
  const [warning, setWarning] = useState(null);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [signupToken, setSignupToken] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!loading && user?.role && HOME[user.role]) {
      navigate(HOME[user.role], { replace: true });
    }
  }, [loading, user, navigate]);

  const handleSendCode = async (event) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const invalidEmail = emailValidationError(trimmedEmail);
    if (invalidEmail) {
      setEmailError(invalidEmail);
      setEmailSuggestion(emailTypoSuggestion(trimmedEmail) || '');
      return;
    }
    setSubmitLoading(true);
    setError(null);
    try {
      await requestSignupOtp(trimmedEmail);
      setStep(2);
    } catch (err) {
      setError(err);
      if (err?.message === 'Failed to send verification email') {
        setStep(2);
        setWarning('Email delivery failed. Code terminal mein dekhein (development)');
      }
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleAcceptEmailSuggestion = () => {
    setEmail(emailSuggestion);
    setEmailError('');
    setEmailSuggestion('');
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    if (code.trim().length !== 6) {
      setCodeError('Code must be exactly 6 digits');
      return;
    }
    setSubmitLoading(true);
    setError(null);
    try {
      const response = await verifySignupOtp(email.trim(), code.trim());
      const token = response?.data?.signupToken;
      if (!token) {
        throw new Error('Signup verification failed');
      }
      setSignupToken(token);
      setStep(3);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) {
      return;
    }
    setResendLoading(true);
    setError(null);
    try {
      await requestSignupOtp(email.trim());
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(err);
    } finally {
      setResendLoading(false);
    }
  };

  const handleCreateAccount = async (event) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setNameError('Name must be at least 2 characters');
      return;
    }
    if (phone.trim().replace(/\D/g, '').length < 7) {
      setPhoneError('Phone number must be at least 7 characters');
      return;
    }
    if (!requestedLevel || Number(requestedLevel) < 1 || Number(requestedLevel) > 8) {
      setLevelError('Level must be between 1 and 8');
      return;
    }
    if (!classMode) {
      setClassModeError('Class mode is required');
      return;
    }
    if (!gender) {
      setGenderError('Gender is required');
      return;
    }
    setSubmitLoading(true);
    setError(null);
    try {
      await completeSignup({
        signupToken,
        name: name.trim(),
        phone: phone.trim(),
        requestedLevel: Number(requestedLevel),
        classMode,
        gender
      });
      await refreshUser();
      navigate('/student', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <section className="signup">
      <div className="signup-container">
        <div className="signup-card">
          <div className="signup-brand">
            <img className="signup-logo" src="/logo.png" alt="Arabic Language Institute" />
          </div>
          <h1 className="signup-title">{translate('action.signUp')}</h1>
          <p className="signup-sub">Create your student account.</p>

          <div className="signup-steps" aria-label="Sign up steps">
            <div className={`signup-step${step === 1 ? ' is-active' : step > 1 ? ' is-done' : ''}`}>
              <span className="signup-step-dot">1</span>
              <span className="signup-step-text">Email</span>
            </div>
            <span className="signup-step-line" aria-hidden="true" />
            <div className={`signup-step${step === 2 ? ' is-active' : step > 2 ? ' is-done' : ''}`}>
              <span className="signup-step-dot">2</span>
              <span className="signup-step-text">Code</span>
            </div>
            <span className="signup-step-line" aria-hidden="true" />
            <div className={`signup-step${step === 3 ? ' is-active' : ''}`}>
              <span className="signup-step-dot">3</span>
              <span className="signup-step-text">Details</span>
            </div>
          </div>

          {error ? <Banner type="error">{error?.message || 'We could not process the request. Please try again.'}</Banner> : null}
          {warning ? <Banner type="warning">{warning}</Banner> : null}

          {step === 1 ? (
            <form className="signup-form" onSubmit={handleSendCode}>
              <div className="signup-group">
                <p className="signup-group-title">Email</p>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-email">Email</label>
                  <input
                    id="signup-email"
                    className="signup-input"
                    type="email"
                    name="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setEmailError('');
                      setEmailSuggestion('');
                    }}
                    placeholder="you@example.com"
                    autoComplete="email"
                    inputMode="email"
                  />
                  <EmailFieldError
                    error={emailError}
                    suggestion={emailSuggestion}
                    onAccept={handleAcceptEmailSuggestion}
                    className="signup-error"
                  />
                </div>
              </div>
              <Button type="submit" variant="primary" className="signup-submit" disabled={submitLoading}>
                {submitLoading ? 'Sending...' : 'Send code'}
              </Button>
            </form>
          ) : null}

          {step === 2 ? (
            <form className="signup-form" onSubmit={handleVerify}>
              <div className="signup-group">
                <p className="signup-group-title">Verify code</p>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-code">Code</label>
                  <input
                    id="signup-code"
                    className="signup-input signup-input--otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    name="code"
                    value={code}
                    onChange={(event) => {
                      setCode(event.target.value.replace(/\D/g, ''));
                      setCodeError('');
                    }}
                    placeholder="123456"
                  />
                  {codeError ? <p className="signup-error">{codeError}</p> : null}
                </div>
                <p className="signup-timer-text">{resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'You can resend the code if needed.'}</p>
              </div>
              <Button type="submit" variant="primary" className="signup-submit" disabled={submitLoading}>
                {submitLoading ? 'Verifying...' : 'Verify'}
              </Button>
              <button type="button" className="signup-resend" onClick={handleResend} disabled={resendLoading || resendCooldown > 0}>
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend code'}
              </button>
              <button type="button" className="signup-change-email" onClick={() => setStep(1)}>
                Change email
              </button>
            </form>
          ) : null}

          {step === 3 ? (
            <form className="signup-form" onSubmit={handleCreateAccount}>
              <div className="signup-group">
                <p className="signup-group-title">Account</p>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-name">Full name</label>
                  <input
                    id="signup-name"
                    className="signup-input"
                    type="text"
                    name="name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setNameError('');
                    }}
                    placeholder="Your full name"
                  />
                  {nameError ? <p className="signup-error">{nameError}</p> : null}
                </div>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-phone">Phone</label>
                  <input
                    id="signup-phone"
                    className="signup-input"
                    type="tel"
                    name="phone"
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      setPhoneError('');
                    }}
                    placeholder="03XXXXXXXXX"
                  />
                  {phoneError ? <p className="signup-error">{phoneError}</p> : null}
                </div>
              </div>

              <div className="signup-group">
                <p className="signup-group-title">Level & mode</p>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-level">Level</label>
                  <select
                    id="signup-level"
                    className="signup-select"
                    value={requestedLevel}
                    onChange={(event) => {
                      setRequestedLevel(event.target.value);
                      setLevelError('');
                    }}
                  >
                    <option value="">Select level</option>
                    {[...Array(8)].map((_, index) => (
                      <option key={index + 1} value={index + 1}>
                        {index + 1}
                      </option>
                    ))}
                  </select>
                  {levelError ? <p className="signup-error">{levelError}</p> : null}
                </div>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-class-mode">Class mode</label>
                  <select
                    id="signup-class-mode"
                    className="signup-select"
                    value={classMode}
                    onChange={(event) => {
                      setClassMode(event.target.value);
                      setClassModeError('');
                    }}
                  >
                    <option value="">Select class mode</option>
                    <option value="group">Group</option>
                    <option value="one_to_one">One to One</option>
                  </select>
                  {classModeError ? <p className="signup-error">{classModeError}</p> : null}
                </div>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-gender">Gender</label>
                  <select
                    id="signup-gender"
                    className="signup-select"
                    value={gender}
                    onChange={(event) => {
                      setGender(event.target.value);
                      setGenderError('');
                    }}
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                  {genderError ? <p className="signup-error">{genderError}</p> : null}
                </div>
              </div>

              <Button type="submit" variant="primary" className="signup-submit" disabled={submitLoading}>
                {submitLoading ? 'Creating...' : 'Create account'}
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { SignUp };
