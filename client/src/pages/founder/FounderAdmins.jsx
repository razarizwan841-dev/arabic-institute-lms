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
import { useTranslate } from '../../hooks/useTranslate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './FounderAdmins.css';

const statusLabel = (status, t) => {
  const map = { active: 'common.active', suspended: 'common.suspended', deactivated: 'common.deactivated' };
  const key = map[status];
  return key ? t(key) : (status || t('status.unknown'));
};

const FounderAdmins = () => {
  const { t } = useTranslate();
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
    if (!name.trim() || !email.trim()) { setError({ message: t('founder.admins.nameEmailRequired') }); return; }
    const invalidEmail = emailValidationError(email);
    if (invalidEmail) { setEmailError(invalidEmail); setEmailSuggestion(emailTypoSuggestion(email) || ''); return; }
    setEmailError(''); setEmailSuggestion(''); setSuccess(null); setError(null);
    setPendingAction({ type: 'create', body: { name: name.trim(), email: email.trim(), phone: phone.trim() } });
    setReauthRequired(true);
  };

  const handleSuspend = (member) => {
    if (member.accountStatus !== 'active') return;
    if (!window.confirm(t('founder.admins.suspendConfirm'))) return;
    setSuccess(null); setError(null);
    setPendingAction({ type: 'suspend', id: member.id });
    setReauthRequired(true);
  };

  const handleActivate = (member) => {
    if (member.accountStatus !== 'suspended') return;
    if (!window.confirm(t('founder.admins.activateConfirm'))) return;
    setSuccess(null); setError(null);
    setPendingAction({ type: 'activate', id: member.id });
    setReauthRequired(true);
  };

  const handleDelete = (member) => {
    if (!window.confirm(t('founder.admins.deleteConfirm'))) return;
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
        setSuccess(t('founder.admins.createSuccess'));
        resetCreateForm();
        setCreateOpen(false);
        await loadAdmins();
      } catch (err) { setError(err); } finally { setCreating(false); }
      return;
    }
    if (action.type === 'suspend') { await suspendAdmin(action.id, reauthToken); setSuccess(t('founder.admins.suspendSuccess')); await loadAdmins(); return; }
    if (action.type === 'activate') { await activateAdmin(action.id, reauthToken); setSuccess(t('founder.admins.activateSuccess')); await loadAdmins(); return; }
    if (action.type === 'delete') { await deleteAdmin(action.id, reauthToken); setSuccess(t('founder.admins.deleteSuccess')); await loadAdmins(); return; }
  };

  const handleVerifyReauth = async (event) => {
    event.preventDefault();
    if (reauthEmailCode.trim().length !== 6 || reauthTotpCode.trim().length !== 6) { setError({ message: t('founder.admins.codesError') }); return; }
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

  const counts = useMemo(() => ({
    all: admins.length,
    active: admins.filter((a) => a.accountStatus === 'active').length,
    suspended: admins.filter((a) => a.accountStatus === 'suspended').length,
  }), [admins]);

  return (
    <section className="founder-admins">
      <div className="founder-admins-container">
        <div className="founder-admins-shell">
          <div className="founder-admins-header">
            <h1 className="founder-admins-title">{t('founder.admins.title')}</h1>
            <Button type="button" variant="primary" onClick={() => { setError(null); setSuccess(null); setCreateOpen(true); }}>{t('founder.admins.createAdmin')}</Button>
          </div>

          {error ? <Banner type="error">{error?.message || t('founder.admins.actionError')}</Banner> : null}
          {success ? <Banner type="success">{success}</Banner> : null}

          <div className="founder-admins-block">
            <div className="founder-admins-toolbar">
              <ListSearch id="founder-admins-search" value={query} onChange={setQuery} placeholder={t('founder.admins.searchPlaceholder')} ariaLabel={t('founder.admins.searchAria')} />
              <div className="founder-admins-tabs" role="group" aria-label={t('founder.admins.filterAria')}>
                {[
                  { key: 'all', label: t('founder.admins.allCount', { count: counts.all }) },
                  { key: 'active', label: t('founder.admins.activeCount', { count: counts.active }) },
                  { key: 'suspended', label: t('founder.admins.suspendedCount', { count: counts.suspended }) },
                ].map((item) => (
                  <button key={item.key} type="button" className={`founder-admins-tab${filter === item.key ? ' founder-admins-tab--active' : ''}`} aria-pressed={filter === item.key} onClick={() => setFilter(item.key)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? <Loader /> : null}
            {!loading && filteredAdmins.length === 0 ? <p className="founder-admins-empty">{t('founder.admins.empty')}</p> : null}
            {!loading && filteredAdmins.length > 0 ? (
              <div className="founder-admins-list">
                {filteredAdmins.map((member) => (
                  <div key={member.id} className="founder-admins-item">
                    <div className="founder-admins-item-header">
                      <h3 className="founder-admins-item-name">{member.name || '-'}</h3>
                      <span className={`founder-admins-status founder-admins-status--${member.accountStatus === 'active' ? 'active' : 'suspended'}`}>{statusLabel(member.accountStatus, t)}</span>
                    </div>
                    <p className="founder-admins-item-text">{t('founder.admins.emailLabel', { email: member.email || '-' })}</p>
                    {member.phone ? <p className="founder-admins-item-text">{t('founder.admins.phoneLabel', { phone: member.phone })}</p> : null}
                    <div className="founder-admins-item-actions">
                      {member.accountStatus === 'active' ? (
                        <Button variant="ghost" onClick={() => handleSuspend(member)}>{t('common.suspend')}</Button>
                      ) : (
                        <Button variant="primary" onClick={() => handleActivate(member)}>{t('common.activate')}</Button>
                      )}
                      <Button variant="ghost" onClick={() => handleDelete(member)}>{t('common.delete')}</Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {createOpen ? (
          <div className="founder-admins-sheet is-open" role="dialog" aria-modal="true" aria-label={t('founder.admins.createAdmin')}>
            <button className="founder-admins-sheet-backdrop" type="button" aria-label={t('portal.common.close')} onClick={() => !creating && setCreateOpen(false)} />
            <div className="founder-admins-sheet-card">
              <div className="founder-admins-sheet-handle" aria-hidden="true" />
              <header className="founder-admins-sheet-head">
                <p className="founder-admins-sheet-name">{t('founder.admins.createAdmin')}</p>
                <button className="founder-admins-sheet-close" type="button" aria-label={t('portal.common.close')} onClick={() => !creating && setCreateOpen(false)} disabled={creating}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </header>
              <div className="founder-admins-sheet-body">
                <form className="founder-admins-form" onSubmit={handleCreate} noValidate>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-name">{t('founder.admins.name')}</label>
                    <input id="founder-admins-name" className="founder-admins-input" type="text" value={name} onChange={(event) => setName(event.target.value)} required />
                  </div>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-email">{t('founder.admins.email')}</label>
                    <input id="founder-admins-email" className="founder-admins-input" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setEmailError(''); setEmailSuggestion(''); }} placeholder="admin@example.com" autoComplete="email" aria-invalid={Boolean(emailError)} required />
                    <EmailFieldError error={emailError} suggestion={emailSuggestion} onAccept={handleAcceptEmailSuggestion} className="founder-admins-error" />
                  </div>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-phone">{t('founder.admins.phone')}</label>
                    <input id="founder-admins-phone" className="founder-admins-input" type="text" value={phone} onChange={(event) => setPhone(event.target.value)} />
                  </div>
                  <div className="founder-admins-actions">
                    <Button type="submit" variant="primary" disabled={creating}>{creating ? t('founder.admins.creating') : t('founder.admins.createAdmin')}</Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : null}

        {reauthRequired ? (
          <div className="founder-admins-sheet is-open" role="dialog" aria-modal="true" aria-label={t('founder.admins.reauthTitle')}>
            <button className="founder-admins-sheet-backdrop" type="button" aria-label={t('portal.common.close')} onClick={handleCancelReauth} />
            <div className="founder-admins-sheet-card">
              <div className="founder-admins-sheet-handle" aria-hidden="true" />
              <header className="founder-admins-sheet-head">
                <p className="founder-admins-sheet-name">{t('founder.admins.reauthTitle')}</p>
                <button className="founder-admins-sheet-close" type="button" aria-label={t('portal.common.close')} onClick={handleCancelReauth}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </header>
              <div className="founder-admins-sheet-body">
                <p className="founder-admins-reauth-text">{t('founder.admins.reauthText')}</p>
                <form className="founder-admins-form" onSubmit={handleVerifyReauth}>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-reauth-email-code">{t('founder.admins.emailCode')}</label>
                    <input id="founder-admins-reauth-email-code" className="founder-admins-input" type="text" inputMode="numeric" maxLength={6} value={reauthEmailCode} onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
                  </div>
                  <div className="founder-admins-field">
                    <label className="founder-admins-label" htmlFor="founder-admins-reauth-totp-code">{t('founder.admins.authCode')}</label>
                    <input id="founder-admins-reauth-totp-code" className="founder-admins-input" type="text" inputMode="numeric" maxLength={6} value={reauthTotpCode} onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
                  </div>
                  <div className="founder-admins-actions">
                    <Button type="submit" variant="primary" disabled={reauthLoading}>{reauthLoading ? t('founder.admins.verifying') : t('founder.admins.verify')}</Button>
                    <Button type="button" variant="ghost" onClick={handleCancelReauth}>{t('common.cancel')}</Button>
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
