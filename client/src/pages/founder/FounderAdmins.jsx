import { useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { createAdmin, deleteAdmin, listAdmins, suspendAdmin, activateAdmin } from '../../services/founderService';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import { matchesQuery } from '../../utils/normalizeText';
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

  const [filter, setFilter] = useState('all'); // all | active | suspended
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [reauthRequired, setReauthRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);

  useEffect(() => {
    if (!reauthRequired) return undefined;
    requestReauthOtp().catch(() => null);
    return undefined;
  }, [reauthRequired]);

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

  useEffect(() => { loadAdmins(); }, []);

  const resetCreateForm = () => { setName(''); setEmail(''); setPhone(''); setEmailError(''); setEmailSuggestion(''); };
  const handleAcceptEmailSuggestion = () => { setEmail(emailSuggestion); setEmailError(''); setEmailSuggestion(''); };

  const handleCreate = (event) => {
    event.preventDefault();
    if (!name.trim() || !email.trim()) { setError({ message: 'Name and email are required' }); return; }
    const invalidEmail = emailValidationError(email);
    if (invalidEmail) { setEmailError(invalidEmail); setEmailSuggestion(emailTypoSuggestion(email) || ''); return; }
    setEmailError(''); setEmailSuggestion(''); setSuccess(null); setError(null);
    setPendingAction({ type: 'create', body: { name: name.trim(), email: email.trim(), phone: phone.trim() } });
    setReauthRequired(true);
  };

  const handleSuspend = (member) => {
    if (member.accountStatus !== 'active') return;
    if (!window.confirm('Suspend this admin?')) return;
    setSuccess(null); setError(null);
    setPendingAction({ type: 'suspend', id: member.id });
    setReauthRequired(true);
  };

  const handleActivate = (member) => {
    if (member.accountStatus !== 'suspended') return;
    if (!window.confirm('Activate this admin?')) return;
    setSuccess(null); setError(null);
    setPendingAction({ type: 'activate', id: member.id });
    setReauthRequired(true);
  };

  const handleDelete = (member) => {
    if (!window.confirm('Delete this admin?')) return;
    setSuccess(null); setError(null);
    setPendingAction({ type: 'delete', id: member.id });
    setReauthRequired(true);
  };

  const executePendingAction = async (reauthToken) => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;
    if (action.type === 'create') {
      setCreating(true); setError(null); setSuccess(null);
      try {
        await createAdmin(action.body, reauthToken);
        setSuccess('Admin created.');
        resetCreateForm();
        setCreateOpen(false);
        await loadAdmins();
      } catch (err) { setError(err); } finally { setCreating(false); }
      return;
    }
    if (action.type === 'suspend') { await suspendAdmin(action.id, reauthToken); setSuccess('Admin suspended.'); await loadAdmins(); return; }
    if (action.type === 'activate') { await activateAdmin(action.id, reauthToken); setSuccess('Admin activated.'); await loadAdmins(); return; }
    if (action.type === 'delete') { await deleteAdmin(action.id, reauthToken); setSuccess('Admin deleted.'); await loadAdmins(); return; }
  };

  const handleVerifyReauth = async (event) => {
    event.preventDefault();
    if (reauthEmailCode.trim().length !== 6 || reauthTotpCode.trim().length !== 6) { setError({ message: 'Both codes must be exactly 6 digits' }); return; }
    setReauthLoading(true); setError(null);
    try {
      const response = await verifyReauthOtp({ code: reauthEmailCode.trim(), totpCode: reauthTotpCode.trim() });
      const token = response?.data?.reauthToken;
      setReauthRequired(false);
      await executePendingAction(token);
    } catch (err) { setError(err); } finally { setReauthLoading(false); }
  };

  const handleCancelReauth = () => { setReauthRequired(false); setPendingAction(null); setReauthEmailCode(''); setReauthTotpCode(''); };

  const filteredAdmins = useMemo(() => {
    const base = admins.filter((m) => {
      if (filter === 'active') return m.accountStatus === 'active';
      if (filter === 'suspended') return m.accountStatus === 'suspended';
      return true;
    });
    return base.filter((m) => matchesQuery(`${m?.name || ''} ${m?.email || ''} ${m?.phone || ''}`, query));
  }, [admins, filter, query]);

  return (
    <section className="founder-admins">
      <div className="founder-admins-container">
        <div className="founder-admins-shell">
          <div className="founder-admins-header">
            <h1 className="founder-admins-title">Admins</h1>
            <Button type="button" variant="primary" onClick={() => { setError(null); setSuccess(null); setCreateOpen(true); }}>+ Create admin</Button>
          </div>

          {error ? <Banner type="error">{error?.message || 'We could not complete the action. Please try again.'}</Banner> : null}
          {success ? <Banner type="success">{success}</Banner> : null}

          <div className="founder-admins-block">
            <div className="founder-admins-toolbar">
              <ListSearch id="founder-admins-search" value={query} onChange={setQuery} placeholder="Search by name or email" ariaLabel="Search admins" />
              <div className="founder-admins-tabs" role="group" aria-label="Admin filter">
                {['all', 'active', 'suspended'].map((key) => (
                  <button key={key} type="button" className={`founder-admins-tab${filter === key ? ' founder-admins-tab--active' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                    {key === 'all' ? `All (${admins.length})` : key === 'active' ? `Active (${admins.filter(a=>a.accountStatus==='active').length})` : `Suspended (${admins.filter(a=>a.accountStatus==='suspended').length})`}
                  </button>
                ))}
              </div>
            </div>

            {loading ? <Loader /> : null}
            {!loading && filteredAdmins.length === 0 ? <p className="founder-admins-empty">No admins found</p> : null}
            {!loading && filteredAdmins.length > 0 ? (
              <div className="founder-admins-list">
                {filteredAdmins.map((member) => (
                  <div key={member.id} className="founder-admins-item">
                    <div className="founder-admins-item-header">
                      <h3 className="founder-admins-item-name">{member.name || '—'}</h3>
                      <span className={`founder-admins-status founder-admins-status--${member.accountStatus === 'active' ? 'active' : 'suspended'}`}>{member.accountStatus}</span>
                    </div>
                    <p className="founder-admins-item-text">Email: {member.email}</p>
                    {member.phone ? <p className="founder-admins-item-text">Phone: {member.phone}</p> : null}
                    <div className="founder-admins-item-actions">
                      {member.accountStatus === 'active' ? (
                        <Button variant="ghost" onClick={() => handleSuspend(member)}>Suspend</Button>
                      ) : (
                        <Button variant="primary" onClick={() => handleActivate(member)}>Activate</Button>
                      )}
                      <Button variant="ghost" onClick={() => handleDelete(member)}>Delete</Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {createOpen ? (
          <div className="founder-admins-sheet is-open" role="dialog" aria-modal="true" aria-label="Create admin">
            <button className="founder-admins-sheet-backdrop" type="button" aria-label="Close" onClick={() => !creating && setCreateOpen(false)} />
            <div className="founder-admins-sheet-card">
              <div className="founder-admins-sheet-handle" aria-hidden="true" />
              <header className="founder-admins-sheet-head">
                <p className="founder-admins-sheet-name">Create admin</p>
                <button className="founder-admins-sheet-close" type="button" aria-label="Close" onClick={() => !creating && setCreateOpen(false)} disabled={creating}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </header>
              <div className="founder-admins-sheet-body">
                <form className="founder-admins-form" onSubmit={handleCreate} noValidate>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-name">Name</label>
                    <input id="founder-admins-name" className="founder-admins-input" type="text" value={name} onChange={(event) => setName(event.target.value)} required />
                  </div>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-email">Email</label>
                    <input id="founder-admins-email" className="founder-admins-input" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setEmailError(''); setEmailSuggestion(''); }} placeholder="admin@example.com" autoComplete="email" aria-invalid={Boolean(emailError)} required />
                    <EmailFieldError error={emailError} suggestion={emailSuggestion} onAccept={handleAcceptEmailSuggestion} className="founder-admins-error" />
                  </div>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-phone">Phone</label>
                    <input id="founder-admins-phone" className="founder-admins-input" type="text" value={phone} onChange={(event) => setPhone(event.target.value)} />
                  </div>
                  <div className="founder-admins-actions">
                    <Button type="submit" variant="primary" disabled={creating}>{creating ? 'Creating...' : 'Create admin'}</Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : null}

        {reauthRequired ? (
          <div className="founder-admins-sheet is-open" role="dialog" aria-modal="true" aria-label="Re-authentication required">
            <button className="founder-admins-sheet-backdrop" type="button" aria-label="Close" onClick={handleCancelReauth} />
            <div className="founder-admins-sheet-card">
              <div className="founder-admins-sheet-handle" aria-hidden="true" />
              <header className="founder-admins-sheet-head">
                <p className="founder-admins-sheet-name">Re-authentication required</p>
                <button className="founder-admins-sheet-close" type="button" aria-label="Close" onClick={handleCancelReauth}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </header>
              <div className="founder-admins-sheet-body">
                <p className="founder-admins-reauth-text">Enter the verification code sent to your email to complete this action.</p>
                <form className="founder-admins-form" onSubmit={handleVerifyReauth}>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-reauth-email-code">Email code</label>
                    <input id="founder-admins-reauth-email-code" className="founder-admins-input" type="text" inputMode="numeric" maxLength={6} value={reauthEmailCode} onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
                  </div>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-reauth-totp-code">Authenticator code</label>
                    <input id="founder-admins-reauth-totp-code" className="founder-admins-input" type="text" inputMode="numeric" maxLength={6} value={reauthTotpCode} onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
                  </div>
                  <div className="founder-admins-actions">
                    <Button type="submit" variant="primary" disabled={reauthLoading}>{reauthLoading ? 'Verifying...' : 'Verify'}</Button>
                    <Button type="button" variant="ghost" onClick={handleCancelReauth}>Cancel</Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { FounderAdmins };
export default FounderAdmins;
