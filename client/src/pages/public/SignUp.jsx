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
  const t = useTranslate();
  const translate = t;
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
    const invalidEmail = emailValidationError(trimmedEmail, t);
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
        setWarning(t('public.signup.emailDeliveryFailed'));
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
      setCodeError(t('public.signup.codeLengthError'));
      return;
    }
    setSubmitLoading(true);
    setError(null);
    try {
      const response = await verifySignupOtp(email.trim(), code.trim());
      const token = response?.data?.signupToken;
      if (!token) {
        throw new Error(t('public.signup.verifyFailed'));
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
      setNameError(t('public.signup.nameError'));
      return;
    }
    if (phone.trim().replace(/\D/g, '').length < 7) {
      setPhoneError(t('public.signup.phoneError'));
      return;
    }
    if (!requestedLevel || Number(requestedLevel) < 1 || Number(requestedLevel) > 8) {
      setLevelError(t('public.signup.levelError'));
      return;
    }
    if (!classMode) {
      setClassModeError(t('public.signup.classModeError'));
      return;
    }
    if (!gender) {
      setGenderError(t('public.signup.genderError'));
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
            <img className="signup-logo" src="/logo.png" alt={t('public.signup.brandAlt')} />
          </div>
          <h1 className="signup-title">{translate('action.signUp')}</h1>
          <p className="signup-sub">{t('public.signup.subtitle')}</p>

          <div className="signup-steps" aria-label={t('public.signup.stepsAria')}>
            <div className={`signup-step${step === 1 ? ' is-active' : step > 1 ? ' is-done' : ''}`}>
              <span className="signup-step-dot">1</span>
              <span className="signup-step-text">{t('public.signup.stepEmail')}</span>
            </div>
            <span className="signup-step-line" aria-hidden="true" />
            <div className={`signup-step${step === 2 ? ' is-active' : step > 2 ? ' is-done' : ''}`}>
              <span className="signup-step-dot">2</span>
              <span className="signup-step-text">{t('public.signup.stepCode')}</span>
            </div>
            <span className="signup-step-line" aria-hidden="true" />
            <div className={`signup-step${step === 3 ? ' is-active' : ''}`}>
              <span className="signup-step-dot">3</span>
              <span className="signup-step-text">{t('public.signup.stepDetails')}</span>
            </div>
          </div>

          {error ? <Banner type="error">{t('public.signup.genericError')}</Banner> : null}
          {warning ? <Banner type="warning">{warning}</Banner> : null}

          {step === 1 ? (
            <form className="signup-form" onSubmit={handleSendCode}>
              <div className="signup-group">
                <p className="signup-group-title">{t('public.signup.emailGroup')}</p>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-email">{t('public.signup.emailLabel')}</label>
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
                {submitLoading ? t('public.form.sending') : t('public.signup.sendCode')}
              </Button>
            </form>
          ) : null}

          {step === 2 ? (
            <form className="signup-form" onSubmit={handleVerify}>
              <div className="signup-group">
                <p className="signup-group-title">{t('public.signup.verifyCodeGroup')}</p>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-code">{t('public.signup.codeLabel')}</label>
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
                <p className="signup-timer-text">{resendCooldown > 0 ? t('public.signup.resendIn', { seconds: resendCooldown }) : t('public.signup.canResend')}</p>
              </div>
              <Button type="submit" variant="primary" className="signup-submit" disabled={submitLoading}>
                {submitLoading ? t('public.form.verifying') : t('public.signup.verify')}
              </Button>
              <button type="button" className="signup-resend" onClick={handleResend} disabled={resendLoading || resendCooldown > 0}>
                {resendCooldown > 0 ? t('public.signup.resendIn', { seconds: resendCooldown }) : t('public.login.resendCode')}
              </button>
              <button type="button" className="signup-change-email" onClick={() => setStep(1)}>
                {t('public.login.changeEmail')}
              </button>
            </form>
          ) : null}

          {step === 3 ? (
            <form className="signup-form" onSubmit={handleCreateAccount}>
              <div className="signup-group">
                <p className="signup-group-title">{t('public.signup.createAccount')}</p>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-name">{t('public.signup.nameLabel')}</label>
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
                    placeholder={t('public.signup.nameLabel')}
                  />
                  {nameError ? <p className="signup-error">{nameError}</p> : null}
                </div>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-phone">{t('public.signup.phoneLabel')}</label>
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
                <p className="signup-group-title">{t('public.signup.levelLabel')} & {t('public.signup.classModeLabel')}</p>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-level">{t('public.signup.levelLabel')}</label>
                  <select
                    id="signup-level"
                    className="signup-select"
                    value={requestedLevel}
                    onChange={(event) => {
                      setRequestedLevel(event.target.value);
                      setLevelError('');
                    }}
                  >
                    <option value="">{t('public.signup.selectLevel')}</option>
                    {[...Array(8)].map((_, index) => (
                      <option key={index + 1} value={index + 1}>
                        {index + 1}
                      </option>
                    ))}
                  </select>
                  {levelError ? <p className="signup-error">{levelError}</p> : null}
                </div>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-class-mode">{t('public.signup.classModeLabel')}</label>
                  <select
                    id="signup-class-mode"
                    className="signup-select"
                    value={classMode}
                    onChange={(event) => {
                      setClassMode(event.target.value);
                      setClassModeError('');
                    }}
                  >
                    <option value="">{t('public.signup.selectMode')}</option>
                    <option value="group">{t('public.signup.modeGroup')}</option>
                    <option value="one_to_one">{t('public.signup.modeOneToOne')}</option>
                  </select>
                  {classModeError ? <p className="signup-error">{classModeError}</p> : null}
                </div>
                <div className="signup-field">
                  <label className="signup-label" htmlFor="signup-gender">{t('public.signup.genderLabel')}</label>
                  <select
                    id="signup-gender"
                    className="signup-select"
                    value={gender}
                    onChange={(event) => {
                      setGender(event.target.value);
                      setGenderError('');
                    }}
                  >
                    <option value="">{t('public.signup.selectGender')}</option>
                    <option value="male">{t('public.signup.genderMale')}</option>
                    <option value="female">{t('public.signup.genderFemale')}</option>
                  </select>
                  {genderError ? <p className="signup-error">{genderError}</p> : null}
                </div>
              </div>

              <Button type="submit" variant="primary" className="signup-submit" disabled={submitLoading}>
                {submitLoading ? t('public.signup.creating') : t('public.signup.createAccount')}
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { SignUp };
