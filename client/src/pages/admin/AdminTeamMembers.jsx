import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listTeamMembers, createTeamMember, updateTeamMember, deleteTeamMember } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminTeamMembers.css';

const AdminTeamMembers = () => {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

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

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listTeamMembers();
      setMembers(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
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

  const handleEdit = (member) => {
    setEditingId(member.id || member._id);
    setNameEn(member.name?.en || '');
    setNameUr(member.name?.ur || '');
    setNameAr(member.name?.ar || '');
    const memberRole = member.roleTitle?.en || '';
    const standardRoles = ['Founder', 'Arabic Teacher', 'Quranic Teacher'];
    if (memberRole === 'Other' || !standardRoles.includes(memberRole)) {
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
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const trimmedPhotoUrl = photoUrl.trim();
      if (trimmedPhotoUrl && !/^https?:\/\//i.test(trimmedPhotoUrl)) {
        setError(new Error('Photo URL must start with http:// or https://'));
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
      if (editingId) {
        await updateTeamMember(editingId, body);
        setSuccess('Team member updated.');
      } else {
        await createTeamMember(body);
        setSuccess('Team member created.');
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this team member?')) return;
    setError(null);
    try {
      await deleteTeamMember(id);
      await load();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <section className="admin-team-members">
      <div className="admin-team-members-container">
        <div className="glass-card admin-team-members-card">
          <h1 className="admin-team-members-title">Team Members</h1>

          {error ? (
            <Banner type="error">{error?.message || 'We could not load team members. Please try again.'}</Banner>
          ) : null}

          {success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          <form className="admin-team-members-form" onSubmit={handleSubmit}>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="name-en">Name (EN)</label>
              <input id="name-en" className="admin-team-members-input" type="text" value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
            </div>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="name-ur">Name (UR)</label>
              <input id="name-ur" className="admin-team-members-input" type="text" value={nameUr} onChange={(e) => setNameUr(e.target.value)} />
            </div>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="name-ar">Name (AR)</label>
              <input id="name-ar" className="admin-team-members-input" type="text" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
            </div>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="role-en">Role Title (EN)</label>
              <select
                id="role-en"
                className="admin-team-members-input"
                value={isCustomRole ? 'Other' : (['Founder', 'Arabic Teacher', 'Quranic Teacher'].includes(roleEn) ? roleEn : 'Other')}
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
                <option value="Founder">Founder</option>
                <option value="Arabic Teacher">Arabic Teacher</option>
                <option value="Quranic Teacher">Quranic Teacher</option>
                <option value="Other">Other</option>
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
                  placeholder="Enter custom role"
                />
              ) : null}
            </div>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="role-ur">Role Title (UR)</label>
              <input id="role-ur" className="admin-team-members-input" type="text" value={roleUr} onChange={(e) => setRoleUr(e.target.value)} />
            </div>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="role-ar">Role Title (AR)</label>
              <input id="role-ar" className="admin-team-members-input" type="text" value={roleAr} onChange={(e) => setRoleAr(e.target.value)} />
            </div>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="bio">Bio</label>
              <textarea id="bio" className="admin-team-members-input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="photo-url">Photo URL</label>
              <input id="photo-url" className="admin-team-members-input" type="text" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} />
            </div>
            <div className="admin-team-members-field admin-team-members-checkbox">
              <label className="admin-team-members-label">
                <input type="checkbox" checked={isVisible} onChange={(e) => setIsVisible(e.target.checked)} />
                Visible
              </label>
            </div>
            <div className="admin-team-members-field">
              <label className="admin-team-members-label" htmlFor="order">Order</label>
              <input id="order" className="admin-team-members-input" type="number" value={order} onChange={(e) => setOrder(e.target.value)} />
            </div>
            <div className="admin-team-members-actions">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update' : 'Create'}
              </Button>
              {editingId ? (
                <Button type="button" variant="ghost" onClick={resetForm}>
                  Cancel edit
                </Button>
              ) : null}
            </div>
          </form>

          {loading ? <Loader /> : null}

          {!loading && members.length === 0 ? (
            <p className="admin-team-members-empty">No team members</p>
          ) : null}

          {!loading && members.length > 0 ? (
            <div className="admin-team-members-list">
              {members.map((member) => {
                const id = member.id || member._id;
                return (
                  <div key={id} className="admin-team-members-item">
                    <p className="admin-team-members-item-text">Name: {member.name?.en}</p>
                    <p className="admin-team-members-item-text">Role: {member.roleTitle?.en}</p>
                    <p className="admin-team-members-item-text">Visible: {String(member.isVisible)}</p>
                    <p className="admin-team-members-item-text">Order: {member.order}</p>
                    <div className="admin-team-members-item-actions">
                      <Button variant="primary" onClick={() => handleEdit(member)}>Edit</Button>
                      <Button variant="ghost" onClick={() => handleDelete(id)}>Delete</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminTeamMembers };
export default AdminTeamMembers;