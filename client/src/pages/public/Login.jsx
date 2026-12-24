import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { Banner } from '../../components/common/Banner';
import { requestLoginOtp, verifyLoginOtp, adminVerifyTotp } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { useTranslate } from '../../hooks/useTranslate';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import '../../components/common/Banner.css';
import './Login.css';

const RESEND_COOLDOWN_SECONDS = 60;
const HOME = { student: '/student', teacher: '/teacher', admin: '/admin', founder: '/founder' };

const Login = () => {
  const navigate = useNavigate();
  const translate = useTranslate();
  const { user, loading, refreshUser } = useAuth();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailSuggestion, setEmailSuggestion] = useState('');
  const [codeError, setCodeError] = useState('');
  const [error, setError] = useState(null);
  const [emailWarning, setEmailWarning] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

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
    setEmailWarning('');
    try {
      await requestLoginOtp(trimmedEmail);
      setStep(2);
    } catch (err) {
      if (err?.message === 'Failed to send verification email') {
        // Email delivery fail (e.g. dev SMTP) — code entry par jaane do aur warning dikhayein
        setEmailWarning('Email delivery failed. Code terminal mein dekhein (development)');
        setStep(2);
      } else {
        setError(err);
      }
    } finally {
      setSubmitLoading(false);
    }
  };

  // STEP EMAIL-S2: typo suggestion ko ek click mein accept karo (email field update)
  const handleAcceptEmailSuggestion = () => {
    setEmail(emailSuggestion);
    setEmailError('');
    setEmailSuggestion('');
  };

  const handleVerifyTotp = async (event) => {
    event.preventDefault();
    if (totpCode.trim().length !== 6) {
      setCodeError('Code must be exactly 6 digits');
      return;
    }
    setSubmitLoading(true);
    setError(null);
    try {
      await adminVerifyTotp({ challengeToken, code: totpCode.trim() });
      const nextUser = await refreshUser();
      navigate(HOME[nextUser?.role] || '/', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    if (step === 3) {
      // Admin / Founder TOTP verification
      await handleVerifyTotp(event);
      return;
    }

    if (code.trim().length !== 6) {
      setCodeError('Code must be exactly 6 digits');
      return;
    }
    setSubmitLoading(true);
    setError(null);
    try {
      const response = await verifyLoginOtp(email.trim(), code.trim());
      if (response?.data?.twoFactorRequired) {
        // Admin / Founder ko 2FA TOTP required hai
        setStep(3);
        setChallengeToken(response.data.challengeToken);
        return;
      }
      const nextUser = await refreshUser();
      navigate(HOME[nextUser?.role] || '/', { replace: true });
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
      await requestLoginOtp(email.trim());
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(err);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <section className="login">
      <div className="login-container">
        <div className="glass-card login-card">
          <h1 className="login-title">{translate('action.login')}</h1>

          {emailWarning ? <Banner type="warning">{emailWarning}</Banner> : null}

          {error ? <Banner type="error">{error?.message || 'We could not send the code. Please try again.'}</Banner> : null}

          {step === 1 ? (
            <form className="login-form" onSubmit={handleSendCode}>
              <div className="login-field">
                <label className="login-label" htmlFor="login-email">
                  Email
                </label>
                <input
                  id="login-email"
                  className="login-input"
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
                  className="login-error"
                />
              </div>
              <Button type="submit" variant="primary" className="login-submit" disabled={submitLoading}>
                {submitLoading ? 'Sending...' : 'Send code'}
              </Button>
              <button
                type="button"
                className="login-resend"
                onClick={handleResend}
                disabled={resendLoading || resendCooldown > 0}
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend code'}
              </button>
            </form>
          ) : step === 2 ? (
            <form className="login-form" onSubmit={handleVerify}>
              <div className="login-field">
                <label className="login-label" htmlFor="login-code">
                  Code
                </label>
                <input
                  id="login-code"
                  className="login-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  name="code"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, ''));
                    setCodeError('');
                  }}
                  placeholder="123456"
                />
                {codeError ? <p className="login-error">{codeError}</p> : null}
              </div>
              <Button type="submit" variant="primary" className="login-submit" disabled={submitLoading}>
                {submitLoading ? 'Verifying...' : 'Verify'}
              </Button>
              <button type="button" className="login-change-email" onClick={() => setStep(1)}>
                Change email
              </button>
            </form>
          ) : (
            <form className="login-form" onSubmit={handleVerifyTotp}>
              <div className="login-field">
                <label className="login-label" htmlFor="login-totp">
                  Authenticator code
                </label>
                <input
                  id="login-totp"
                  className="login-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  name="totpCode"
                  value={totpCode}
                  onChange={(event) => {
                    setTotpCode(event.target.value.replace(/\D/g, ''));
                    setCodeError('');
                  }}
                  placeholder="123456"
                />
              </div>
              <Button type="submit" variant="primary" className="login-submit" disabled={submitLoading}>
                {submitLoading ? 'Verifying...' : 'Verify'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export { Login };
