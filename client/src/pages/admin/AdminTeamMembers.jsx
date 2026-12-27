import { useEffect, useMemo, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listTeamMembers, createTeamMember, updateTeamMember, deleteTeamMember } from '../../services/adminService';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import { matchesQuery } from '../../utils/normalizeText';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminTeamMembers.css';

// STEP CREATE-UB-TM – create/edit sheet ke liye standard roles (validation wahi)
const STANDARD_ROLES = ['Founder', 'Arabic Teacher', 'Quranic Teacher'];

const AdminTeamMembers = () => {
  const t = useTranslate();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  // STEP CREATE-UB-TM – create/edit sheet (mobile: neeche se, laptop: side panel)
  const [panelOpen, setPanelOpen] = useState(false);
  // STEP CREATE-UB-TM – search (naam / role)
  const [query, setQuery] = useState('');

  const [nameEn, setNameEn] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [roleEn, setRoleEn] = useState('Founder');
  const [customRoleEn, setCustomRoleEn] = useState('');
  const [isCustomRole, setIsCustomRole] = useState(false);
  const [roleUr, setRoleUr] = useState('');
  const [roleAr, setRoleAr] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [order, setOrder] = useState(0);

  const load = async (pinId) => {
    setLoading(true);
    setError(null);
    try {
      const response = await listTeamMembers();
      let data = response?.data || [];
      // Create ke baad naya item list ke UPAR (client-side reorder, koi server change nahi)
      if (pinId) {
        const index = data.findIndex(
          (member) => String(member.id || member._id) === String(pinId)
        );
        if (index > 0) {
          const [pinned] = data.splice(index, 1);
          data = [pinned, ...data];
        }
      }
      setMembers(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setNameEn('');
    setNameUr('');
    setNameAr('');
    setRoleEn('Founder');
    setCustomRoleEn('');
    setIsCustomRole(false);
    setRoleUr('');
    setRoleAr('');
    setBio('');
    setPhotoUrl('');
    setIsVisible(true);
    setOrder(0);
  };

  const openCreate = () => {
    resetForm();
    setSuccess(null);
    setError(null);
    setPanelOpen(true);
  };

  const handleEdit = (member) => {
    setEditingId(member.id || member._id);
    setNameEn(member.name?.en || '');
    setNameUr(member.name?.ur || '');
    setNameAr(member.name?.ar || '');
    const memberRole = member.roleTitle?.en || '';
    if (memberRole === 'Other' || !STANDARD_ROLES.includes(memberRole)) {
      setIsCustomRole(true);
      setCustomRoleEn(memberRole);
      setRoleEn('');
    } else {
      setIsCustomRole(false);
      setRoleEn(memberRole);
      setCustomRoleEn('');
    }
    setRoleUr(member.roleTitle?.ur || '');
    setRoleAr(member.roleTitle?.ar || '');
    setBio(member.bio?.en || member.bio || '');
    setPhotoUrl(member.photoUrl || '');
    setIsVisible(member.isVisible !== false);
    setOrder(member.order || 0);
    setSuccess(null);
    setPanelOpen(true);
  };

  const closePanel = () => {
    setPanelOpen(false);
    resetForm();
  };

  // Esc se sheet/panel band
  useEffect(() => {
    if (!panelOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOpen]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const trimmedPhotoUrl = photoUrl.trim();
      if (trimmedPhotoUrl && !/^https?:\/\//i.test(trimmedPhotoUrl)) {
        setError(new Error(t('admin.teamMembers.photoUrlError')));
        return;
      }
      const finalRoleEn = isCustomRole ? (customRoleEn.trim() || roleEn.trim()) : (roleEn.trim());
      const body = {
        name: {
          en: nameEn.trim(),
          ur: (nameUr || nameEn).trim(),
          ar: (nameAr || nameEn).trim()
        },
        roleTitle: {
          en: finalRoleEn,
          ur: (roleUr || finalRoleEn).trim(),
          ar: (roleAr || finalRoleEn).trim()
        },
        bio: bio ? { en: bio, ur: bio, ar: bio } : undefined,
        photoUrl: photoUrl.trim() || undefined,
        isVisible,
        order: Number(order) || 0
      };
      let createdId = null;
      if (editingId) {
        await updateTeamMember(editingId, body);
        setSuccess(t('admin.teamMembers.updated'));
      } else {
        const response = await createTeamMember(body);
        createdId = response?.data?.id || response?.data?._id || null;
        setSuccess(t('admin.teamMembers.created'));
      }
      closePanel();
      // Create ke baad list upar: search reset + reload (naya item top par)
      setQuery('');
      await load(createdId);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('admin.teamMembers.deleteConfirm'))) return;
    setError(null);
    try {
      await deleteTeamMember(id);
      await load();
    } catch (err) {
      setError(err);
    }
  };

  // STEP CREATE-UB-TM + CARDS-SEARCH – search: naam (en/ur/ar) ya role (en/ur/ar)
  // (matchesQuery = normalizeText-based, utils/normalizeText.js)
  const visibleMembers = useMemo(() => members.filter((member) => matchesQuery(
    `${member.name?.en || ''} ${member.name?.ur || ''} ${member.name?.ar || ''} ` +
      `${member.roleTitle?.en || ''} ${member.roleTitle?.ur || ''} ${member.roleTitle?.ar || ''}`,
    query,
  )), [members, query]);

  const panelTitle = editingId ? t('admin.teamMembers.editTitle') : t('admin.teamMembers.createTitle');

  return (
    <section className="admin-team-members">
      <div className="admin-team-members-container">
        <header className="admin-team-members-head">
          <h1 className="admin-team-members-title" >{t('admin.teamMembers.title')}</h1>
          <Button variant="primary" className="admin-team-members-create" onClick={openCreate}>
            {t('common.create')}
          </Button>
        </header>

        {!panelOpen && error ? (
          <Banner type="error">{error?.message || t('admin.teamMembers.loadError')}</Banner>
        ) : null}

        {!panelOpen && success ? (
          <Banner type="success">{success}</Banner>
        ) : null}

        <div
          className={`admin-team-members-grid${panelOpen ? ' is-panel-open' : ''}`}
        >
          {/* ---------- Left: search + list (shared ListSearch + PortalCard) ---------- */}
          <div className="admin-team-members-list-col glass-card">
            <ListSearch
              id="admin-team-members-search"
              value={query}
              onChange={setQuery}
              placeholder={t('admin.teamMembers.searchPlaceholder')}
              ariaLabel="Search team members by name or role"
            />

            {loading ? <Loader /> : null}

            {!loading && visibleMembers.length === 0 ? (
              <p className="admin-team-members-empty">
                {members.length === 0 ? 'No team members' : 'No team members match this search'}
              </p>
            ) : null}

            {!loading && visibleMembers.length > 0 ? (
              <div className="admin-team-members-list">
                {visibleMembers.map((member) => {
                  const id = member.id || member._id;
                  const isSelected = editingId === id;
                  return (
                    <PortalCard
                      key={id}
                      title={member.name?.en}
                      status={member.isVisible ? t('status.visible') : t('status.hidden')}
                      tone={member.isVisible ? 'ok' : 'muted'}
                      chips={[
                        t('admin.teamMembers.roleLabel', { role: member.roleTitle?.en || '—' }),
                        t('admin.teamMembers.orderLabel', { order: member.order ?? '-' }),
                      ]}
                      selected={isSelected}
                      onClick={() => handleEdit(member)}
                      aria-label={t('admin.teamMembers.edit')}
                      actions={
                        <>
                          <Button
                            variant="primary"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleEdit(member);
                            }}
                          >
                            {t('common.edit')}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleDelete(id);
                            }}
                          >
                            {t('common.delete')}
                          </Button>
                        </>
                      }
                    />
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* ---------- Right: create/edit sheet (mobile) / side panel (laptop) ---------- */}
          <div className={`admin-team-members-panel${panelOpen ? ' is-open' : ''}`}>
            <button
              className="admin-team-members-panel-backdrop"
              type="button"
              aria-label={t('admin.teamMembers.closeForm')}
              onClick={closePanel}
            />
            <div className="admin-team-members-panel-card glass-card">
              <div className="admin-team-members-panel-head">
                <h2 className="admin-team-members-panel-title">{panelTitle}</h2>
                <button
                  className="admin-team-members-panel-close"
                  type="button"
                  aria-label={t('portal.common.close')}
                  onClick={closePanel}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {error ? (
                <Banner type="error">{error?.message || t('admin.teamMembers.saveError')}</Banner>
              ) : null}

              <form className="admin-team-members-form" onSubmit={handleSubmit}>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="name-en">{t('admin.teamMembers.nameEn')}</label>
                  <input id="name-en" className="admin-team-members-input" type="text" value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
                </div>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="name-ur">{t('admin.teamMembers.nameUr')}</label>
                  <input id="name-ur" className="admin-team-members-input" type="text" value={nameUr} onChange={(e) => setNameUr(e.target.value)} />
                </div>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="name-ar">{t('admin.teamMembers.nameAr')}</label>
                  <input id="name-ar" className="admin-team-members-input" type="text" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
                </div>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="role-en">{t('admin.teamMembers.roleEn')}</label>
                  <select
                    id="role-en"
                    className="admin-team-members-input"
                    value={isCustomRole ? 'Other' : (STANDARD_ROLES.includes(roleEn) ? roleEn : 'Other')}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value === 'Other') {
                        setIsCustomRole(true);
                        setCustomRoleEn(customRoleEn || roleEn);
                      } else {
                        setIsCustomRole(false);
                        setRoleEn(value);
                      }
                    }}
                    required
                  >
                    <option value="Founder" >{t('admin.teamMembers.roleFounder')}</option>
                    <option value="Arabic Teacher" >{t('admin.teamMembers.roleArabicTeacher')}</option>
                    <option value="Quranic Teacher" >{t('admin.teamMembers.roleQuranicTeacher')}</option>
                    <option value="Other" >{t('admin.teamMembers.roleOther')}</option>
                  </select>
                  {isCustomRole ? (
                    <input
                      className="admin-team-members-input"
                      type="text"
                      value={customRoleEn}
                      onChange={(event) => {
                        setCustomRoleEn(event.target.value);
                        setRoleEn(event.target.value);
                      }}
                      placeholder={t('admin.teamMembers.customRolePlaceholder')}
                    />
                  ) : null}
                </div>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="role-ur">{t('admin.teamMembers.roleUr')}</label>
                  <input id="role-ur" className="admin-team-members-input" type="text" value={roleUr} onChange={(e) => setRoleUr(e.target.value)} />
                </div>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="role-ar">{t('admin.teamMembers.roleAr')}</label>
                  <input id="role-ar" className="admin-team-members-input" type="text" value={roleAr} onChange={(e) => setRoleAr(e.target.value)} />
                </div>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="bio">{t('admin.teamMembers.bio')}</label>
                  <textarea id="bio" className="admin-team-members-input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
                </div>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="photo-url">{t('admin.teamMembers.photoUrl')}</label>
                  <input id="photo-url" className="admin-team-members-input" type="text" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} />
                </div>
                <div className="admin-team-members-field admin-team-members-checkbox">
                  <label className="admin-team-members-label">
                    <input type="checkbox" checked={isVisible} onChange={(e) => setIsVisible(e.target.checked)} />
                    {t('status.visible')}
                  </label>
                </div>
                <div className="admin-team-members-field">
                  <label className="admin-team-members-label" htmlFor="order">{t('admin.teamMembers.order')}</label>
                  <input id="order" className="admin-team-members-input" type="number" value={order} onChange={(e) => setOrder(e.target.value)} />
                </div>
                <div className="admin-team-members-actions">
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? t('portal.common.saving') : (editingId ? t('common.edit') : t('common.create'))}
                  </Button>
                  <Button type="button" variant="ghost" onClick={closePanel}>
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export { AdminTeamMembers };
export default AdminTeamMembers;
