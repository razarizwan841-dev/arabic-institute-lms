import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { createAdmin, deleteAdmin, listAdmins, suspendAdmin, activateAdmin } from '../../services/founderService';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './FounderAdmins.css';

const FounderAdmins = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailSuggestion, setEmailSuggestion] = useState('');
  const [creating, setCreating] = useState(false);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [reauthRequired, setReauthRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);

  useEffect(() => {
    if (!reauthRequired) {
      return undefined;
    }
    requestReauthOtp().catch(() => null);
    return undefined;
  }, [reauthRequired]);

  useEffect(() => {
    const loadAdmins = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await listAdmins();
        setAdmins(response?.data || []);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    };

    loadAdmins();
  }, []);

  const resetCreateForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setEmailError('');
    setEmailSuggestion('');
  };

  // STEP EMAIL-S2: typo suggestion ko ek click mein accept karo (email field update)
  const handleAcceptEmailSuggestion = () => {
    setEmail(emailSuggestion);
    setEmailError('');
    setEmailSuggestion('');
  };

  const handleCreate = (event) => {
    event.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError({ message: 'Name and email are required' });
      return;
    }
    const invalidEmail = emailValidationError(email);
    if (invalidEmail) {
      setEmailError(invalidEmail);
      setEmailSuggestion(emailTypoSuggestion(email) || '');
      return;
    }
    setEmailError('');
    setEmailSuggestion('');
    setSuccess(null);
    setPendingAction({ type: 'create', body: { name: name.trim(), email: email.trim(), phone: phone.trim() } });
    setReauthRequired(true);
  };

  const handleSuspend = (member) => {
    if (member.accountStatus !== 'active') {
      return;
    }
    if (!window.confirm('Suspend this admin?')) {
      return;
    }
    setSuccess(null);
    setPendingAction({ type: 'suspend', id: member.id });
    setReauthRequired(true);
  };

  const handleActivate = (member) => {
    if (member.accountStatus !== 'suspended') {
      return;
    }
    if (!window.confirm('Activate this admin?')) {
      return;
    }
    setSuccess(null);
    setPendingAction({ type: 'activate', id: member.id });
    setReauthRequired(true);
  };

  const handleDelete = (member) => {
    if (!window.confirm('Delete this admin?')) {
      return;
    }
    setSuccess(null);
    setPendingAction({ type: 'delete', id: member.id });
    setReauthRequired(true);
  };

  const executePendingAction = async (reauthToken) => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;

    if (action.type === 'create') {
      setCreating(true);
      setError(null);
      setSuccess(null);
      try {
        await createAdmin(action.body, reauthToken);
        setSuccess('Admin created.');
        resetCreateForm();
      } catch (err) {
        setError(err);
      } finally {
        setCreating(false);
      }
      return;
    }

    if (action.type === 'suspend') {
      await suspendAdmin(action.id, reauthToken);
      setSuccess('Admin suspended.');
      await loadAdmins();
      return;
    }

    if (action.type === 'activate') {
      await activateAdmin(action.id, reauthToken);
      setSuccess('Admin activated.');
      await loadAdmins();
      return;
    }

    if (action.type === 'delete') {
      await deleteAdmin(action.id, reauthToken);
      setSuccess('Admin deleted.');
      await loadAdmins();
      return;
    }
  };

  const handleVerifyReauth = async (event) => {
    event.preventDefault();
    if (reauthEmailCode.trim().length !== 6 || reauthTotpCode.trim().length !== 6) {
      setError({ message: 'Both codes must be exactly 6 digits' });
      return;
    }
    setReauthLoading(true);
    setError(null);
    try {
      const response = await verifyReauthOtp({ code: reauthEmailCode.trim(), totpCode: reauthTotpCode.trim() });
      const token = response?.data?.reauthToken;
      setReauthRequired(false);
      await executePendingAction(token);
    } catch (err) {
      setError(err);
    } finally {
      setReauthLoading(false);
    }
  };

  const handleCancelReauth = () => {
    setReauthRequired(false);
    setPendingAction(null);
    setReauthEmailCode('');
    setReauthTotpCode('');
  };

  return (
    <section className="founder-admins">
      <div className="founder-admins-container">
        <div className="founder-admins-card">
          <h1 className="founder-admins-title">Admins</h1>

          {error ? <Banner type="error">{error?.message || 'We could not complete the action. Please try again.'}</Banner> : null}
          {success ? <Banner type="success">{success}</Banner> : null}

          {reauthRequired ? (
            <div className="founder-admins-reauth">
              <h3 className="founder-admins-reauth-title">Re-authentication required</h3>
              <p className="founder-admins-reauth-text">Please enter the verification code sent to your email to complete this action.</p>
              <form className="founder-admins-reauth-form" onSubmit={handleVerifyReauth}>
                <div className="founder-admins-reauth-field">
                  <label className="founder-admins-reauth-label" htmlFor="founder-admins-reauth-email-code">Email code</label>
                  <input
                    id="founder-admins-reauth-email-code"
                    className="founder-admins-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={reauthEmailCode}
                    onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>
                <div className="founder-admins-reauth-field">
                  <label className="founder-admins-reauth-label" htmlFor="founder-admins-reauth-totp-code">Authenticator code</label>
                  <input
                    id="founder-admins-reauth-totp-code"
                    className="founder-admins-reauth-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={reauthTotpCode}
                    onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>
                <Button type="submit" variant="primary" className="founder-admins-reauth-verify" disabled={reauthLoading}>
                  {reauthLoading ? 'Verifying...' : 'Verify'}
                </Button>
                <button type="button" className="founder-admins-reauth-cancel" onClick={handleCancelReauth}>
                  Cancel
                </button>
              </form>
            </div>
          ) : null}

          {loading ? <Loader /> : null}

          {!loading && admins.length === 0 ? (
            <p className="founder-admins-empty">No admins</p>
          ) : null}

          {!loading && admins.length > 0 ? (
            <div className="founder-admins-list">
              {admins.map((member) => (
                <div key={member.id} className="founder-admins-item">
                  <p className="founder-admins-item-text">Name: {member.name}</p>
                  <p className="founder-admins-item-text">Email: {member.email}</p>
                  <p className="founder-admins-item-text">Role: {member.role}</p>
                  <p className="founder-admins-item-text">Status: {member.accountStatus}</p>
                  <p className="founder-admins-item-text">Created: {member.createdAt}</p>
                  <div className="founder-admins-item-actions">
                    {member.accountStatus === 'active' ? (
                      <Button variant="primary" onClick={() => handleSuspend(member)}>Suspend</Button>
                    ) : (
                      <Button variant="primary" onClick={() => handleActivate(member)}>Activate</Button>
                    )}
                    <Button variant="ghost" onClick={() => handleDelete(member)}>Delete</Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {creating ? <Loader /> : null}

          <form className="founder-admins-form" onSubmit={handleCreate} noValidate>
            <div className="founder-admins-field">
              <label className="founder-admins-label" htmlFor="founder-admins-name">Name</label>
              <input
                id="founder-admins-name"
                className="founder-admins-input"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="founder-admins-field">
              <label className="founder-admins-label" htmlFor="founder-admins-email">Email</label>
              <input
                id="founder-admins-email"
                className="founder-admins-input"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError('');
                  setEmailSuggestion('');
                }}
                placeholder="admin@example.com"
                autoComplete="email"
                aria-invalid={Boolean(emailError)}
                required
              />
              <EmailFieldError
                error={emailError}
                suggestion={emailSuggestion}
                onAccept={handleAcceptEmailSuggestion}
                className="founder-admins-error"
              />
            </div>
            <div className="founder-admins-field">
              <label className="founder-admins-label" htmlFor="founder-admins-phone">Phone</label>
              <input
                id="founder-admins-phone"
                className="founder-admins-input"
                type="text"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </div>
            <div className="founder-admins-actions">
              <Button type="submit" variant="primary" disabled={creating}>
                {creating ? 'Creating...' : 'Create admin'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};

export { FounderAdmins };
export default FounderAdmins;
