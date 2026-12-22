import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import {
  getTeachers,
  getTeachersSummary,
  createTeacher,
  updateTeacher,
  listActiveBatches,
  updateTeacherStatus,
} from '../../services/adminService';
import { requestReauthOtp, verifyReauthOtp } from '../../services/authService';
import { normalizeText, matchesQuery } from '../../utils/normalizeText';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import { ListSearch } from '../../components/common/ListSearch';
import { PortalCard } from '../../components/common/PortalCard';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminTeachers.css';

// ADMIN-TEACHERS – status filter chips (accountStatus ke hisaab se)
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
];

// ADMIN-TEACHERS – create form ke teaching modes (server enum: group | one_to_one)
const MODE_OPTIONS = [
  { value: 'group', label: 'Group' },
  { value: 'one_to_one', label: '1-to-1' },
];

// STEP CARDS-SEARCH – accountStatus -> PortalCard status tone
const TEACHER_STATUS_TONE = {
  active: 'ok',
  suspended: 'warn',
  deactivated: 'danger',
};

// Hardcoded day labels (0 = Sunday ... 6 = Saturday) – matches Batch.schedule.daysOfWeek
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const formatDays = (daysOfWeek = []) => {
  if (!daysOfWeek || daysOfWeek.length === 0) return '';
  return [...daysOfWeek].sort((a, b) => a - b).map((day) => DAY_LABELS[day] || '?').join(', ');
};

const formatSchedule = (schedule) => {
  if (!schedule) return '';
  const parts = [];
  const days = formatDays(schedule.daysOfWeek);
  if (days) parts.push(days);
  if (schedule.startTime && schedule.endTime) parts.push(`${schedule.startTime} – ${schedule.endTime}`);
  if (schedule.timezone) parts.push(schedule.timezone);
  return parts.join(' · ');
};

// getTeachers (status/email/phone) + getTeachersSummary (batch counts) ko NAAM se merge.
// Summary sirf active teachers deti hai; list khali/fail ho to sirf summary.
const toTeacher = (item, summaryEntry) => ({
  id: String(item._id ?? item.id ?? ''),
  name: item.name || '—',
  email: item.email || '',
  phone: item.phone || '',
  accountStatus: item.accountStatus || 'active',
  specialization: item.specialization || item.teacherProfile?.specialization || '',
  batchCount: summaryEntry?.batchCount ?? 0,
  groupCount: summaryEntry?.groupCount ?? 0,
  oneToOneCount: summaryEntry?.oneToOneCount ?? 0,
  batches: summaryEntry?.batches || [],
});

const mergeTeachers = (list, summary) => {
  if (!list || list.length === 0) {
    return (summary || []).map((entry) => toTeacher(entry, entry));
  }

  const summaryByName = new Map();
  (summary || []).forEach((entry) => {
    summaryByName.set(normalizeText(entry.name || ''), entry);
  });

  return list.map((item) => toTeacher(item, summaryByName.get(normalizeText(item.name || ''))));
};

const AdminTeachers = () => {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // ADMIN-TEACHERS – search + status filter
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  // ADMIN-TEACHERS – detail panel (mobile sheet / laptop side panel) + create panel
  const [selectedId, setSelectedId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [batchDetails, setBatchDetails] = useState(null); // null = abhi fetch nahi hua

  // STEP TEACHER-STATUS – active/suspended toggle (reauth + confirm)
    const [statusSaving, setStatusSaving] = useState(false);
  const [reauthRequired, setReauthRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // { type:'status', teacherId, nextStatus } | { type:'edit', teacherId, body }
  const [reauthEmailCode, setReauthEmailCode] = useState('');
  const [reauthTotpCode, setReauthTotpCode] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);

  // Create form (purane state names + specialization/teaching modes)
  const [teacherName, setTeacherName] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherEmailError, setTeacherEmailError] = useState('');
  const [teacherEmailSuggestion, setTeacherEmailSuggestion] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherSpecialization, setTeacherSpecialization] = useState('');
  const [teachingModes, setTeachingModes] = useState([]);
  const [submitLoading, setSubmitLoading] = useState(false);

  // STEP TEACHER-SHEET-EDIT ? edit mode
  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editEmailError, setEditEmailError] = useState('');
  const [editEmailSuggestion, setEditEmailSuggestion] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSpecialization, setEditSpecialization] = useState('');
  const [editTeachingModes, setEditTeachingModes] = useState([]);
  const [editOriginal, setEditOriginal] = useState(null);

  const loadTeachers = useCallback(async (isCancelled = () => false) => {
    setLoading(true);
    setError(null);

    // Do existing calls; ek fail ho to doosre ke saath bhi data dikhao (merge fallback)
    const [listResult, summaryResult] = await Promise.allSettled([
      getTeachers(),
      getTeachersSummary(),
    ]);

    if (listResult.status === 'rejected' && summaryResult.status === 'rejected') {
      if (!isCancelled()) {
        setTeachers([]);
        setError(listResult.reason);
        setLoading(false);
      }
      return;
    }

    const list = listResult.status === 'fulfilled' ? listResult.value?.data || [] : [];
    const summary = summaryResult.status === 'fulfilled' ? summaryResult.value?.data || [] : [];

    if (!isCancelled()) {
      setTeachers(mergeTeachers(list, summary));
      const failed =
        listResult.status === 'rejected'
          ? listResult
          : summaryResult.status === 'rejected'
            ? summaryResult
            : null;
      setError(failed ? failed.reason : null);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    loadTeachers(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [loadTeachers]);

  // Detail ke batches: level + schedule existing /admin/batches call se (lazy, ek hi baar)
  useEffect(() => {
    if (!selectedId || batchDetails !== null) return undefined;

    let cancelled = false;
    listActiveBatches()
      .then((response) => {
        if (cancelled) return;
        const map = {};
        (response?.data || []).forEach((batch) => {
          map[batch.id] = { levelName: batch.levelName, schedule: batch.schedule };
        });
        setBatchDetails(map);
      })
      .catch(() => {
        if (!cancelled) setBatchDetails({}); // fail → level/schedule "—" dikhega, page nahi tootega
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, batchDetails]);

  const closePanel = useCallback(() => {
    setCreateOpen(false);
    setSelectedId(null);
    setEditOpen(false);
    setEditError(null);
    setEditEmailError('');
    setEditEmailSuggestion('');
  }, []);

  const panelOpen = createOpen || Boolean(selectedId);

  // Esc se panel/sheet band (reauth sheet khuli ho to pehle wahi band)
  useEffect(() => {
    if (!panelOpen && !reauthRequired) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (reauthRequired) {
        if (!reauthLoading && !statusSaving) {
          setReauthRequired(false);
          setPendingAction(null);
          setReauthEmailCode('');
          setReauthTotpCode('');
        }
        return;
      }
      closePanel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [panelOpen, reauthRequired, reauthLoading, statusSaving, closePanel]);

  const openCreate = () => {
    setSelectedId(null);
    setEditOpen(false);
    setEditError(null);
    setSuccess(null);
    setError(null);
    setCreateOpen(true);
  };

  const openDetail = (teacherId) => {
    setCreateOpen(false);
    setEditOpen(false);
    setEditError(null);
    setSelectedId(teacherId);
  };

  // ---------- Filters (normalizeText, case-insensitive) ----------

  const counts = useMemo(
    () => ({
      all: teachers.length,
      active: teachers.filter((teacher) => teacher.accountStatus === 'active').length,
      inactive: teachers.filter((teacher) => teacher.accountStatus !== 'active').length,
    }),
    [teachers]
  );

  const visibleTeachers = useMemo(() => {
    return teachers.filter((teacher) => {
      const statusMatch =
        filter === 'all' ||
        (filter === 'active'
          ? teacher.accountStatus === 'active'
          : teacher.accountStatus !== 'active');
      if (!statusMatch) return false;
      // STEP CARDS-SEARCH – matchesQuery (normalizeText) se unified search
      return matchesQuery(teacher.name, query);
    });
  }, [teachers, filter, query]);

  const selectedTeacher = useMemo(
    () => teachers.find((teacher) => teacher.id === selectedId) || null,
    [teachers, selectedId]
  );

  // ---------- Create teacher (validation wahi, EMAIL-S2 suggestion) ----------

  const handleAcceptEmailSuggestion = () => {
    setTeacherEmail(teacherEmailSuggestion);
    setTeacherEmailError('');
    setTeacherEmailSuggestion('');
  };

  const toggleTeachingMode = (value) => {
    setTeachingModes((prev) =>
      prev.includes(value) ? prev.filter((mode) => mode !== value) : [...prev, value]
    );
  };

  const handleCreateTeacher = async (event) => {
    event.preventDefault();
    if (!teacherName.trim() || !teacherEmail.trim()) {
      setError({ message: 'Teacher name and email are required' });
      return;
    }
    const invalidEmail = emailValidationError(teacherEmail);
    if (invalidEmail) {
      setTeacherEmailError(invalidEmail);
      setTeacherEmailSuggestion(emailTypoSuggestion(teacherEmail) || '');
      return;
    }
    setTeacherEmailError('');
    setTeacherEmailSuggestion('');
    setSubmitLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await createTeacher({
        name: teacherName.trim(),
        email: teacherEmail.trim(),
        phone: teacherPhone.trim(),
        specialization: teacherSpecialization.trim(),
        teachingModes,
      });
      setTeacherName('');
      setTeacherEmail('');
      setTeacherEmailError('');
      setTeacherEmailSuggestion('');
      setTeacherPhone('');
      setTeacherSpecialization('');
      setTeachingModes([]);
      setSuccess(`Teacher "${teacherName.trim()}" created`);
      setCreateOpen(false);
      setSelectedId(null);
      // Naya teacher upar dikhe: filter/search reset karke list reload
      setFilter('all');
      setQuery('');
      await loadTeachers();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitLoading(false);
    }
  };

  // ---------- Detail (profile + batches) ----------

  // STEP TEACHER-STATUS – status change (confirm + reauth)
  const closeReauthSheet = () => {
    if (reauthLoading || statusSaving || editSaving) return; // verify/save chal rahi ho to band mat karo
    setReauthRequired(false);
    setPendingAction(null);
    setReauthEmailCode('');
    setReauthTotpCode('');
  };

  const doStatusUpdate = async (teacherId, nextStatus, reauthToken) => {
    setStatusSaving(true);
    setError(null);
    try {
      await updateTeacherStatus(teacherId, nextStatus, reauthToken);
      setSuccess(nextStatus === 'suspended' ? 'Teacher suspended.' : 'Teacher activated.');
      setReauthRequired(false);
      setPendingAction(null);
      setReauthEmailCode('');
      setReauthTotpCode('');
      await loadTeachers();
    } catch (err) {
      if (err?.code === 'REAUTH_REQUIRED') {
        setReauthRequired(true);
        setPendingAction({ type: 'status', teacherId, nextStatus });
        requestReauthOtp().catch(() => null); // best-effort, jaise payments
      } else {
        setError(err);
      }
    } finally {
      setStatusSaving(false);
    }
  };

  const handleStatusChange = (teacher, nextStatus) => {
    if (!teacher?.id || statusSaving) return;
    if (teacher.accountStatus === nextStatus) return;

    const batchCount = Number(teacher.batchCount || 0);
    if (nextStatus === 'suspended') {
      const warning = batchCount > 0
        ? `Is teacher ke ${batchCount} active batch(es) hain. Suspend karne se teacher turant logout ho jayega aur dobara login nahi kar payega. Batches record mein rahengi (reassign zarurat ho to pehle karein).\n\nSuspend karein?`
        : 'Suspend karne se teacher turant logout ho jayega aur dobara login nahi kar payega.\n\nSuspend karein?';
      if (!window.confirm(warning)) return;
    } else {
      if (!window.confirm('Teacher ko activate karein? (Dobara login karna hoga.)')) return;
    }

    doStatusUpdate(teacher.id, nextStatus);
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
      if (pendingAction?.type === 'edit') {
        await doEditSave(pendingAction.teacherId, pendingAction.body, token);
      } else if (pendingAction) {
        await doStatusUpdate(pendingAction.teacherId, pendingAction.nextStatus, token);
      }
    } catch (err) {
      setError(err);
    } finally {
      setReauthLoading(false);
    }
  };

  // ---------- Edit teacher ----------
  const openEdit = (teacher) => {
    if (!teacher) return;
    setEditError(null);
    setEditEmailError('');
    setEditEmailSuggestion('');
    setEditName(teacher.name || '');
    setEditEmail(teacher.email || '');
    setEditPhone(teacher.phone || '');
    setEditSpecialization(teacher.specialization || '');
    const modes = Array.isArray(teacher.teachingModes) ? teacher.teachingModes : [];
    setEditTeachingModes(modes);
    setEditOriginal({
      name: teacher.name || '',
      email: teacher.email || '',
      phone: teacher.phone || '',
      specialization: teacher.specialization || '',
      teachingModes: modes,
    });
    setEditOpen(true);
  };

  const closeEdit = () => {
    if (editSaving) return;
    setEditOpen(false);
    setEditError(null);
    setEditEmailError('');
    setEditEmailSuggestion('');
  };

  const toggleEditTeachingMode = (value) => {
    setEditTeachingModes((prev) =>
      prev.includes(value) ? prev.filter((mode) => mode !== value) : [...prev, value]
    );
  };

  const handleAcceptEditEmailSuggestion = () => {
    setEditEmail(editEmailSuggestion);
    setEditEmailError('');
    setEditEmailSuggestion('');
  };

  const buildEditPayload = () => {
    if (!editOriginal) return {};
    const body = {};
    const name = editName.trim();
    const email = editEmail.trim();
    const phone = editPhone.trim();
    const specialization = editSpecialization.trim();
    if (name !== editOriginal.name) body.name = name;
    if (email !== editOriginal.email) body.email = email;
    if (phone !== editOriginal.phone) body.phone = phone;
    if (specialization !== editOriginal.specialization) body.specialization = specialization;
    const modes = [...editTeachingModes].sort().join('|');
    const origModes = [...(editOriginal.teachingModes || [])].sort().join('|');
    if (modes !== origModes) body.teachingModes = editTeachingModes;
    return body;
  };

  const editHasChanges = Object.keys(buildEditPayload()).length > 0;

  const doEditSave = async (teacherId, body, reauthToken) => {
    setEditSaving(true);
    setEditError(null);
    try {
      await updateTeacher(teacherId, body, reauthToken);
      setSuccess('Teacher updated.');
      setReauthRequired(false);
      setPendingAction(null);
      setReauthEmailCode('');
      setReauthTotpCode('');
      setEditOpen(false);
      await loadTeachers();
    } catch (err) {
      if (err?.code === 'REAUTH_REQUIRED') {
        setReauthRequired(true);
        setPendingAction({ type: 'edit', teacherId, body });
        requestReauthOtp().catch(() => null);
      } else {
        setEditError(err);
      }
    } finally {
      setEditSaving(false);
    }
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    if (!selectedTeacher) return;
    const body = buildEditPayload();
    if (Object.keys(body).length === 0) return;

    if (body.email !== undefined) {
      const invalidEmail = emailValidationError(body.email);
      if (invalidEmail) {
        setEditEmailError(invalidEmail);
        setEditEmailSuggestion(emailTypoSuggestion(body.email) || '');
        return;
      }
    }
    setEditEmailError('');
    setEditEmailSuggestion('');
    await doEditSave(selectedTeacher.id, body);
  };

  const renderBatch = (batch) => {
    const detail = batchDetails?.[batch.id];
    const scheduleText = formatSchedule(detail?.schedule);
    return (
      <li key={batch.id} className="admin-teachers-batch">
        <span className="admin-teachers-batch-name">{batch.name}</span>
        <span className="admin-teachers-batch-meta">
          <span className="admin-teachers-batch-level">{detail?.levelName || '—'}</span>
          <span className="admin-teachers-batch-schedule">{scheduleText || '—'}</span>
        </span>
      </li>
    );
  };

  const renderDetail = () => {
    if (!selectedTeacher) {
      return (
        <p className="admin-teachers-hint">
          Details dekhne ke liye list se koi teacher chunein.
        </p>
      );
    }

    const groupBatches = selectedTeacher.batches.filter((batch) => batch.classMode === 'group');
    const oneToOneBatches = selectedTeacher.batches.filter(
      (batch) => batch.classMode !== 'group'
    );

    return (
      <div className="admin-teachers-detail">
        <div className="admin-teachers-profile">
          <p className="admin-teachers-profile-name">{selectedTeacher.name}</p>
          <p className="admin-teachers-profile-text">
            Specialization: {selectedTeacher.specialization || '-'}
          </p>
          <p className="admin-teachers-profile-text">
            Status:{' '}
            <span
              className={`admin-teachers-status admin-teachers-status-${selectedTeacher.accountStatus}`}
            >
              {selectedTeacher.accountStatus}
            </span>
          </p>
          {/* Email/phone sirf is detail mein (list card par kabhi nahi) */}
          <p className="admin-teachers-profile-text">Email: {selectedTeacher.email || '-'}</p>
          <p className="admin-teachers-profile-text">Phone: {selectedTeacher.phone || '-'}</p>

          {/* STEP TEACHER-STATUS ? Active / Inactive (suspended) segmented control */}
          <div className="admin-teachers-status-toggle">
            <span className="admin-teachers-status-toggle-label">Account status</span>
            <div className="admin-teachers-segmented" role="group" aria-label="Teacher account status">
              <button
                type="button"
                className={`admin-teachers-segment${selectedTeacher.accountStatus === 'active' ? ' is-active' : ''}`}
                aria-pressed={selectedTeacher.accountStatus === 'active'}
                disabled={statusSaving || reauthLoading}
                onClick={() => handleStatusChange(selectedTeacher, 'active')}
              >
                Active
              </button>
              <button
                type="button"
                className={`admin-teachers-segment${selectedTeacher.accountStatus === 'suspended' ? ' is-suspended' : ''}`}
                aria-pressed={selectedTeacher.accountStatus === 'suspended'}
                disabled={statusSaving || reauthLoading}
                onClick={() => handleStatusChange(selectedTeacher, 'suspended')}
              >
                Inactive
              </button>
            </div>
            <p className="admin-teachers-status-toggle-hint">
              Inactive = suspended (login band). Batches record mein rehti hain.
            </p>
          </div>
        </div>

        <h3 className="admin-teachers-section-title">Batches</h3>

        {batchDetails === null ? <Loader /> : null}

        {batchDetails !== null && selectedTeacher.batches.length === 0 ? (
          <p className="admin-teachers-empty">Is teacher ka koi batch nahi</p>
        ) : null}

        {groupBatches.length > 0 ? (
          <div className="admin-teachers-batch-group">
            <p className="admin-teachers-section-sub">Group ({groupBatches.length})</p>
            <ul className="admin-teachers-batches">{groupBatches.map(renderBatch)}</ul>
          </div>
        ) : null}

        {oneToOneBatches.length > 0 ? (
          <div className="admin-teachers-batch-group">
            <p className="admin-teachers-section-sub">1-to-1 ({oneToOneBatches.length})</p>
            <ul className="admin-teachers-batches">{oneToOneBatches.map(renderBatch)}</ul>
          </div>
        ) : null}
      </div>
    );
  };

  const renderEditForm = () => (
    <form id="admin-teacher-edit-form" className="admin-teachers-form" onSubmit={handleEditSubmit} noValidate>
      {editError ? <p className="admin-teachers-form-error" role="alert">{editError?.message || 'Could not save changes.'}</p> : null}

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-edit-name">Name</label>
        <input
          id="admin-teacher-edit-name"
          className="admin-teachers-input"
          type="text"
          value={editName}
          onChange={(event) => setEditName(event.target.value)}
          placeholder="Teacher name"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-edit-email">Email</label>
        <input
          id="admin-teacher-edit-email"
          className="admin-teachers-input"
          type="email"
          value={editEmail}
          onChange={(event) => {
            setEditEmail(event.target.value);
            setEditEmailError('');
            setEditEmailSuggestion('');
          }}
          placeholder="teacher@example.com"
          autoComplete="email"
          aria-invalid={Boolean(editEmailError)}
        />
        <EmailFieldError
          error={editEmailError}
          suggestion={editEmailSuggestion}
          onAccept={handleAcceptEditEmailSuggestion}
          className="admin-teachers-form-error"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-edit-phone">Phone</label>
        <input
          id="admin-teacher-edit-phone"
          className="admin-teachers-input"
          type="text"
          value={editPhone}
          onChange={(event) => setEditPhone(event.target.value)}
          placeholder="Phone number"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-edit-specialization">Specialization</label>
        <input
          id="admin-teacher-edit-specialization"
          className="admin-teachers-input"
          type="text"
          value={editSpecialization}
          onChange={(event) => setEditSpecialization(event.target.value)}
          placeholder="e.g. Quran, Grammar"
        />
      </div>

      <div className="admin-teachers-field">
        <span className="admin-teachers-label" id="admin-teacher-edit-modes-label">Teaching modes</span>
        <div className="admin-teachers-modes" role="group" aria-labelledby="admin-teacher-edit-modes-label">
          {MODE_OPTIONS.map((mode) => {
            const isOn = editTeachingModes.includes(mode.value);
            return (
              <label key={mode.value} className={`admin-teachers-mode${isOn ? ' is-on' : ''}`}>
                <input
                  className="admin-teachers-mode-input"
                  type="checkbox"
                  checked={isOn}
                  onChange={() => toggleEditTeachingMode(mode.value)}
                />
                {mode.label}
              </label>
            );
          })}
        </div>
      </div>
    </form>
  );

  const renderCreateForm = () => (
    <form className="admin-teachers-form" onSubmit={handleCreateTeacher} noValidate>
      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-name">
          Name
        </label>
        <input
          id="admin-teacher-name"
          className="admin-teachers-input"
          type="text"
          value={teacherName}
          onChange={(event) => setTeacherName(event.target.value)}
          placeholder="Teacher name"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-email">
          Email
        </label>
        <input
          id="admin-teacher-email"
          className="admin-teachers-input"
          type="email"
          value={teacherEmail}
          onChange={(event) => {
            setTeacherEmail(event.target.value);
            setTeacherEmailError('');
            setTeacherEmailSuggestion('');
          }}
          placeholder="teacher@example.com"
          autoComplete="email"
          aria-invalid={Boolean(teacherEmailError)}
        />
        <EmailFieldError
          error={teacherEmailError}
          suggestion={teacherEmailSuggestion}
          onAccept={handleAcceptEmailSuggestion}
          className="admin-teachers-form-error"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-phone">
          Phone
        </label>
        <input
          id="admin-teacher-phone"
          className="admin-teachers-input"
          type="text"
          value={teacherPhone}
          onChange={(event) => setTeacherPhone(event.target.value)}
          placeholder="Phone number"
        />
      </div>

      <div className="admin-teachers-field">
        <label className="admin-teachers-label" htmlFor="admin-teacher-specialization">
          Specialization
        </label>
        <input
          id="admin-teacher-specialization"
          className="admin-teachers-input"
          type="text"
          value={teacherSpecialization}
          onChange={(event) => setTeacherSpecialization(event.target.value)}
          placeholder="e.g. Quran, Grammar"
        />
      </div>

      <div className="admin-teachers-field">
        <span className="admin-teachers-label" id="admin-teacher-modes-label">
          Teaching modes
        </span>
        <div className="admin-teachers-modes" role="group" aria-labelledby="admin-teacher-modes-label">
          {MODE_OPTIONS.map((mode) => {
            const isOn = teachingModes.includes(mode.value);
            return (
              <label
                key={mode.value}
                className={`admin-teachers-mode${isOn ? ' is-on' : ''}`}
              >
                <input
                  className="admin-teachers-mode-input"
                  type="checkbox"
                  checked={isOn}
                  onChange={() => toggleTeachingMode(mode.value)}
                />
                {mode.label}
              </label>
            );
          })}
        </div>
      </div>

      <Button
        type="submit"
        variant="primary"
        className="admin-teachers-submit"
        disabled={submitLoading}
      >
        {submitLoading ? 'Creating...' : 'Create Teacher'}
      </Button>
    </form>
  );

  const panelTitle = createOpen
    ? 'Create teacher'
    : editOpen && selectedTeacher
      ? selectedTeacher.name
      : selectedTeacher
        ? selectedTeacher.name
        : 'Teacher details';

  return (
    <section className="admin-teachers">
      <div className="admin-teachers-container">
        <header className="admin-teachers-head">
          <h1 className="admin-teachers-title">Teachers</h1>
          <Button variant="primary" className="admin-teachers-create" onClick={openCreate}>
            + Create
          </Button>
        </header>

        {error && !reauthRequired ? (
          <Banner type="error">
            {error?.message || 'We could not load teachers. Please try again.'}
          </Banner>
        ) : null}
        {success ? <Banner type="success">{success}</Banner> : null}

        <div className="admin-teachers-grid">
          {/* ---------- Left: search + filters + cards ---------- */}
          <div className="admin-teachers-list-col glass-card">
            <div className="admin-teachers-tools">
              <div className="admin-teachers-chips" role="group" aria-label="Filter teachers">
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`admin-teachers-chip${filter === item.key ? ' is-active' : ''}`}
                    aria-pressed={filter === item.key}
                    onClick={() => setFilter(item.key)}
                  >
                    {item.label} ({counts[item.key]})
                  </button>
                ))}
              </div>

              <ListSearch
                id="admin-teachers-search"
                value={query}
                onChange={setQuery}
                placeholder="Search by name"
                ariaLabel="Search teachers by name"
              />
            </div>

            {loading ? <Loader /> : null}

            {!loading && visibleTeachers.length === 0 ? (
              <p className="admin-teachers-empty">
                {teachers.length === 0 ? 'No teachers found' : 'No teachers match this filter'}
              </p>
            ) : null}

            {!loading && visibleTeachers.length > 0 ? (
              <div className="admin-teachers-list">
                {visibleTeachers.map((teacher) => (
                  <PortalCard
                    key={teacher.id}
                    title={teacher.name}
                    status={teacher.accountStatus}
                    tone={TEACHER_STATUS_TONE[teacher.accountStatus] || 'muted'}
                    chips={[
                      `Batches: ${teacher.batchCount}`,
                      `Group: ${teacher.groupCount}`,
                      `1-to-1: ${teacher.oneToOneCount}`,
                    ]}
                    onClick={() => openDetail(teacher.id)}
                    selected={selectedId === teacher.id}
                    aria-label={`Open ${teacher.name}`}
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* ---------- Right: detail/create/edit panel (laptop) / sheet (mobile) ---------- */}
          <div className={`admin-teachers-panel${panelOpen ? ' is-open' : ''}`}>
            <button
              className="admin-teachers-panel-backdrop"
              type="button"
              aria-label="Close panel"
              onClick={closePanel}
            />
            <div className="admin-teachers-panel-card glass-card">
              <div className="admin-teachers-panel-handle" aria-hidden="true" />
              <div className="admin-teachers-panel-head">
                <h2 className="admin-teachers-panel-title">{panelTitle}</h2>
                <button
                  className="admin-teachers-panel-close"
                  type="button"
                  aria-label="Close"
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

              <div className="admin-teachers-panel-body">
                {createOpen ? renderCreateForm() : editOpen ? renderEditForm() : renderDetail()}
              </div>

              {editOpen ? (
                <div className="admin-teachers-panel-footer">
                  <button
                    type="button"
                    className="admin-teachers-reauth-cancel"
                    onClick={closeEdit}
                    disabled={editSaving}
                  >
                    Cancel
                  </button>
                  <Button
                    type="submit"
                    form="admin-teacher-edit-form"
                    variant="primary"
                    className="admin-teachers-reauth-confirm"
                    disabled={editSaving || !editHasChanges}
                  >
                    {editSaving ? 'Saving...' : 'Save changes'}
                  </Button>
                </div>
              ) : !createOpen && selectedTeacher ? (
                <div className="admin-teachers-panel-footer">
                  <button
                    type="button"
                    className="admin-teachers-edit-btn"
                    onClick={() => openEdit(selectedTeacher)}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    <span>Edit</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* STEP REAUTH-SHEET – bottom sheet (mobile) / side panel (laptop).
            Section-relative absolute overlay (position: fixed nahi). */}
        {reauthRequired ? (
          <div className="admin-teachers-reauth-overlay" role="dialog" aria-modal="true" aria-label="Confirm action">
            <button
              type="button"
              className="admin-teachers-reauth-backdrop"
              aria-label="Close reauth sheet"
              onClick={closeReauthSheet}
            />
            <div className="admin-teachers-reauth-sheet glass-card">
              <div className="admin-teachers-reauth-handle" aria-hidden="true" />
              <div className="admin-teachers-reauth-head">
                <div className="admin-teachers-reauth-head-copy">
                  <h2 className="admin-teachers-reauth-title">Confirm karein</h2>
                  <p className="admin-teachers-reauth-sub">
                    {pendingAction?.type === 'edit'
                      ? 'Teacher email change karne ke liye verify karein.'
                      : pendingAction?.nextStatus === 'suspended'
                        ? 'Teacher ko inactive (suspend) karne ke liye verify karein.'
                        : 'Teacher ko active karne ke liye verify karein.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="admin-teachers-panel-close"
                  aria-label="Close"
                  onClick={closeReauthSheet}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {error ? (
                <div className="admin-teachers-reauth-error">
                  <Banner type="error">{error?.message || 'Verification failed. Please try again.'}</Banner>
                </div>
              ) : null}

              <form id="admin-teachers-reauth-form" className="admin-teachers-reauth-form" onSubmit={handleVerifyReauth}>
                <p className="admin-teachers-reauth-text">
                  Email par aaya 6-digit code aur authenticator code daalein.
                </p>

                <div className="admin-teachers-field">
                  <label className="admin-teachers-label" htmlFor="admin-teachers-reauth-email">
                    Email code
                  </label>
                  <input
                    id="admin-teachers-reauth-email"
                    className="admin-teachers-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={reauthEmailCode}
                    onChange={(event) => setReauthEmailCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>

                <div className="admin-teachers-field">
                  <label className="admin-teachers-label" htmlFor="admin-teachers-reauth-totp">
                    Authenticator (TOTP) code
                  </label>
                  <input
                    id="admin-teachers-reauth-totp"
                    className="admin-teachers-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={reauthTotpCode}
                    onChange={(event) => setReauthTotpCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                  />
                </div>

                <button
                  type="button"
                  className="admin-teachers-reauth-resend"
                  onClick={() => { requestReauthOtp().catch(() => null); }}
                  disabled={reauthLoading || statusSaving}
                >
                  Resend email code
                </button>
              </form>

              <div className="admin-teachers-reauth-footer">
                <button
                  type="button"
                  className="admin-teachers-reauth-cancel"
                  onClick={closeReauthSheet}
                  disabled={reauthLoading || statusSaving}
                >
                  Cancel
                </button>
                <Button
                  type="submit"
                  form="admin-teachers-reauth-form"
                  variant="primary"
                  className="admin-teachers-reauth-confirm"
                  disabled={reauthLoading || statusSaving}
                >
                  {reauthLoading || statusSaving ? 'Verifying...' : 'Confirm'}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { AdminTeachers };
