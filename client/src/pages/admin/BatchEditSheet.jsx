import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { weekdayLabel } from '../../utils/weekdayLabel';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { StudentPicker } from '../../components/common/StudentPicker';
import {
  listActiveBatches,
  listTeacherOptions,
  listStudentOptions,
  updateBatchSchedule,
  updateBatchName,
  addCancelledDate,
  addSubstitution,
  updateBatchAssignment,
} from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
// Purane /admin/batches/:id/edit page ka form/styles â€“ ab isi sheet mein.
import './AdminBatchEdit.css';
import './BatchEditSheet.css';


const getLang = () => (typeof document === 'undefined' ? 'en' : (document.documentElement.lang || 'en'));
const getLocale = (lang) => (lang === 'ur' ? 'ur-PK' : lang === 'ar' ? 'ar-SA' : 'en-US');

const TIMEZONES = ['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'UTC'];

// UX-S2-FIX â€“ banner ke liye field key -> readable naam (duplicate hata do)
const fieldLabel = (key, t) => {
  const map = {
    name: t('admin.batchEdit.fieldName'),
    daysOfWeek: t('admin.batchEdit.fieldDays'),
    startTime: t('admin.batchEdit.fieldTiming'),
    endTime: t('admin.batchEdit.fieldTiming'),
    teacherId: t('admin.batchEdit.fieldTeacher'),
    students: t('admin.batchEdit.fieldStudents'),
  };
  return map[key] || key;
};

const unique = (list) => list.filter((value, index) => list.indexOf(value) === index);

const toMinutes = (value) => {
  if (!value || !value.includes(':')) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
};

const toIsoDateOnly = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().split('T')[0];
};
const formatDateOnly = (value, lang = 'en') => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(getLocale(lang), { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
};

// STEP BATCH-EDIT-SHEET â€“ purane AdminBatchEdit page ka wahi form/logic ab sheet mein
// (mobile: neeche se slide-up, laptop: right side panel). Logic, validation, save order
// (name -> schedule -> assignment) aur service calls bilkul waise hi hain â€“ koi change nahi.
// Props: batchId (sheet kis batch par), onClose (X/Esc/backdrop/save), onSaved (parent ko
// success + warnings), onChanged (cancel class/substitution ke baad parent list refresh).
const BatchEditSheet = ({ batchId, onClose, onSaved, onChanged }) => {
  const t = useTranslate();
  const lang = getLang();
  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [studentOptions, setStudentOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  // Schedule form
  const [days, setDays] = useState([1, 3]);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:00');
  const [timezone, setTimezone] = useState('Asia/Karachi');
  const [classMode, setClassMode] = useState('group');
  const [saving, setSaving] = useState(false);

  // O2O-2 â€“ one_to_one name
  const [name, setName] = useState('');

  // Cancelled date
  const [cancelledDate, setCancelledDate] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Substitution
  const [subDate, setSubDate] = useState('');
  const [subTeacherId, setSubTeacherId] = useState('');
  const [assigningSub, setAssigningSub] = useState(false);

  // BT-C1 â€“ teacher + students assignment
  const [assignTeacherId, setAssignTeacherId] = useState('');
  const [assignStudents, setAssignStudents] = useState([]);

  // UX-S2-FIX â€“ ek save click ke baad per-section report (name / schedule / assignment)
  const [saveReport, setSaveReport] = useState(null);

  const selectedBatch = useMemo(
    () => batches.find((batch) => batch.id === batchId) || null,
    [batches, batchId],
  );

  const teacherNameById = useMemo(() => {
    const map = {};
    teachers.forEach((teacher) => {
      map[teacher.id] = teacher.name;
    });
    return map;
  }, [teachers]);

  // initial = true sirf first load / batch change par (save ke baad silent refresh, form flash nahi)
  const loadData = async (initial = false) => {
    if (initial) {
      setLoading(true);
      setError(null);
    }
    try {
      const [batchesRes, teachersRes, studentsRes] = await Promise.all([
        listActiveBatches(),
        listTeacherOptions(),
        listStudentOptions(),
      ]);
      setBatches(batchesRes?.data || []);
      setTeachers(teachersRes?.data || []);
      setStudentOptions(studentsRes?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      if (initial) setLoading(false);
    }
  };

  // Sheet band/dusra batch khule â€“ transient state saaf + fresh load
  const prefilledIdRef = useRef('');
  useEffect(() => {
    prefilledIdRef.current = '';
    setSaveReport(null);
    setSuccess(null);
    setFieldErrors({});
    loadData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId]);

  // Server state se form prefill â€“ sirf ek baar per batch id.
  // (Partial save ke baad user ke pending edits wipe na hon.)
  useEffect(() => {
    if (!selectedBatch || prefilledIdRef.current === selectedBatch.id) return;
    prefilledIdRef.current = selectedBatch.id;
    const schedule = selectedBatch.schedule;
    setDays(schedule?.daysOfWeek?.length ? [...schedule.daysOfWeek] : []);
    setStartTime(schedule?.startTime || '18:00');
    setEndTime(schedule?.endTime || '19:00');
    setTimezone(schedule?.timezone || 'Asia/Karachi');
    setClassMode(selectedBatch.classMode || 'group');
    setName(selectedBatch.name || '');
    // BT-C1 â€“ assignment prefill (teacherId + student ids)
    setAssignTeacherId(selectedBatch.teacherId || '');
    setAssignStudents([...(selectedBatch.students || [])]);
    setFieldErrors({});
  }, [selectedBatch]);

  // Esc se sheet band
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyServerError = (err) => {
    const errors = {};
    (err?.details || []).forEach((detail) => {
      if (detail?.field) errors[detail.field] = detail.message;
    });
    setFieldErrors(errors);
    setError(err);
  };

  const toggleDay = (day) => {
    setDays((prev) => (prev.includes(day) ? prev.filter((value) => value !== day) : [...prev, day]));
    setFieldErrors((prev) => ({ ...prev, daysOfWeek: undefined }));
  };

  // UX-S2-FIX â€“ sirf woh sections jin mein change hua (name -> schedule -> assignment)
  const changedSections = useMemo(() => {
    if (!selectedBatch) return [];
    const changed = [];

    if (
      selectedBatch.classMode === 'one_to_one'
      && name.trim() !== (selectedBatch.name || '')
    ) {
      changed.push('name');
    }

    const schedule = selectedBatch.schedule || {};
    const baseDays = [...(schedule.daysOfWeek || [])].sort((a, b) => a - b).join(',');
    const nextDays = [...days].sort((a, b) => a - b).join(',');
    if (
      baseDays !== nextDays
      || (schedule.startTime || '18:00') !== startTime
      || (schedule.endTime || '19:00') !== endTime
      || (schedule.timezone || 'Asia/Karachi') !== timezone
      || (selectedBatch.classMode || 'group') !== classMode
    ) {
      changed.push('schedule');
    }

    const baseStudents = [...(selectedBatch.students || [])].sort().join(',');
    const nextStudents = [...assignStudents].sort().join(',');
    if (
      (selectedBatch.teacherId || '') !== assignTeacherId
      || baseStudents !== nextStudents
    ) {
      changed.push('assignment');
    }

    return changed;
  }, [selectedBatch, name, days, startTime, endTime, timezone, classMode, assignTeacherId, assignStudents]);

  const hasChanges = changedSections.length > 0;

  // UX-S2-FIX â€“ client validation: koi bhi galat ho to ek bhi API call nahi
  const validateAll = () => {
    const errors = {};
    if (selectedBatch?.classMode === 'one_to_one' && !name.trim()) {
      errors.name = t('admin.batchEdit.errNameRequired');
    }
    if (days.length === 0) {
      errors.daysOfWeek = t('admin.batchEdit.errDaysRequired');
    }
    const start = toMinutes(startTime);
    const end = toMinutes(endTime);
    if (start === null || end === null) {
      errors.startTime = t('admin.batchEdit.errStartTime');
    } else if (end <= start) {
      errors.endTime = t('admin.batchEdit.errEndAfterStart');
    }
    if (!assignTeacherId) {
      errors.teacherId = t('admin.batchEdit.errTeacherRequired');
    }
    if (selectedBatch?.classMode === 'one_to_one' && assignStudents.length !== 1) {
      errors.students = t('admin.batchEdit.errOneToOne');
    }
    // BATCH-MIN2 â€“ group batch mein kam az kam 2 students (form ka current
    // mode, kyunki schedule (classMode) save hone se pehle assignment chalta hai)
    if (classMode !== 'one_to_one' && assignStudents.length < 2) {
      errors.students = t('admin.batchEdit.errGroupMin');
    }
    return errors;
  };

  // Galat fields ka banner (field theek hote hi list se nikal jata hai)
  const invalidFieldLabels = useMemo(
    () => unique(
      Object.keys(fieldErrors)
        .filter((key) => fieldErrors[key])
        .map((key) => fieldLabel(key, t)),
    ),
    [fieldErrors, t],
  );

  // Server se aaye overlap warnings (schedule / assignment dono ke)
  const reportWarnings = useMemo(
    () => (saveReport || []).flatMap((step) => step.warnings || []),
    [saveReport],
  );

  const handleSave = async (event) => {
    event.preventDefault();
    if (!selectedBatch || saving || !hasChanges) return;

    setError(null);
    setSuccess(null);
    setSaveReport(null);

    const errors = validateAll();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    // Save order: name -> schedule -> assignment (sirf changed sections)
    const steps = [];
    if (changedSections.includes('name')) {
      steps.push({
        key: 'name',
        label: t('admin.batchEdit.sectionName'),
        run: () => updateBatchName(selectedBatch.id, { name: name.trim() }),
      });
    }
    if (changedSections.includes('schedule')) {
      steps.push({
        key: 'schedule',
        label: t('admin.batchEdit.sectionSchedule'),
        run: () => updateBatchSchedule(selectedBatch.id, {
          daysOfWeek: [...days].sort((a, b) => a - b),
          startTime,
          endTime,
          timezone,
          classMode,
        }),
      });
    }
    if (changedSections.includes('assignment')) {
      steps.push({
        key: 'assignment',
        label: t('admin.batchEdit.sectionAssignment'),
        run: () => updateBatchAssignment(selectedBatch.id, {
          teacherId: assignTeacherId,
          students: assignStudents,
        }),
      });
    }
    if (steps.length === 0) return;

    setSaving(true);
    const report = [];
    // Ek step fail ho to baaki chalti rehti hain â€“ report mein har step ka alag result
    for (const step of steps) {
      try {
        const res = await step.run();
        report.push({
          key: step.key,
          label: step.label,
          status: 'saved',
          warnings: Array.isArray(res?.warnings) ? res.warnings : [],
        });
      } catch (err) {
        const details = {};
        (err?.details || []).forEach((detail) => {
          if (detail?.field) details[detail.field] = detail.message;
        });
        if (Object.keys(details).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...details }));
        }
        report.push({
          key: step.key,
          label: step.label,
          status: 'failed',
          message: err?.message || t('admin.batchEdit.saveFailed'),
        });
      }
    }
    setSaving(false);
    setSaveReport(report);
    // Baseline refresh (silently) â€“ failed section ke edits form mein rehte hain
    await loadData();

    const failed = report.some((step) => step.status === 'failed');
    if (!failed) {
      // Sheet band + parent ko success/warnings (list upar refresh hoti hai)
      await onSaved?.({ warnings: report.flatMap((step) => step.warnings || []) });
      onClose();
    }
    // Fail hone par sheet khuli rehti hai â€“ report aur errors andar hi dikhte hain
  };

  const handleCancelDate = async () => {
    if (!selectedBatch || !cancelledDate) return;
    setError(null);
    setSuccess(null);
    setCancelling(true);
    try {
      await addCancelledDate(selectedBatch.id, cancelledDate);
      setSuccess(`Class cancelled on ${cancelledDate}.`);
      setCancelledDate('');
      await loadData();
      await onChanged?.();
    } catch (err) {
      applyServerError(err);
    } finally {
      setCancelling(false);
    }
  };

  const handleAssignSubstitute = async (event) => {
    event.preventDefault();
    if (!selectedBatch || !subDate || !subTeacherId) return;
    setError(null);
    setSuccess(null);
    setAssigningSub(true);
    try {
      await addSubstitution(selectedBatch.id, { date: subDate, substituteTeacherId: subTeacherId });
      setSuccess(t('admin.batchEdit.subAssigned'));
      setSubDate('');
      setSubTeacherId('');
      await loadData();
      await onChanged?.();
    } catch (err) {
      applyServerError(err);
    } finally {
      setAssigningSub(false);
    }
  };

  // Group substitutions by date (UTC calendar day) for display
  const substitutionsByDate = useMemo(() => {
    if (!selectedBatch) return [];
    const groups = {};
    (selectedBatch.substitutions || []).forEach((entry) => {
      const key = toIsoDateOnly(entry.date);
      if (!groups[key]) groups[key] = [];
      groups[key].push(entry);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [selectedBatch]);

  const notFound = !loading && !selectedBatch;
  const saveFailed = Boolean(saveReport && saveReport.some((step) => step.status === 'failed'));

  const invalidClass = (key) => (fieldErrors[key]
    ? 'admin-batch-edit-input admin-batch-edit-input--error'
    : 'admin-batch-edit-input');
  const invalidAttr = (key) => (fieldErrors[key] ? 'true' : undefined);

  return (
    <div
      className="admin-batch-edit-sheet is-open"
      role="dialog"
      aria-modal="true"
      aria-label={t('admin.batchEdit.editBatch')}
    >
      <button
        className="admin-batch-edit-sheet-backdrop"
        type="button"
        aria-label={t('admin.batchEdit.closeSheet')}
        onClick={onClose}
      />

      <div className="admin-batch-edit-sheet-card glass-card">
        {/* Handle bar (mobile sheet affordance) */}
        <div className="admin-batch-edit-sheet-handle" aria-hidden="true" />

        {/* Sticky header: batch naam + status pill + close X */}
        <header className="admin-batch-edit-sheet-head">
          <div className="admin-batch-edit-sheet-head-text">
            <p className="admin-batch-edit-sheet-name">
              {selectedBatch?.name || t('admin.batchEdit.editBatch')}
            </p>
            {selectedBatch ? (
              <div className="admin-batch-edit-meta">
                <span className="admin-batch-edit-meta-item">
                  Level: {selectedBatch.levelName || 'â€”'}
                </span>
                <span className="admin-batch-edit-meta-item">
                  Mode: {selectedBatch.classMode === 'one_to_one' ? '1-to-1' : 'Group'}
                </span>
                {/* Status pill: server ka wahi status (active = emerald); koi toggle nahi */}
                <span
                  className={`admin-batch-edit-pill${selectedBatch.status === 'active'
                    ? ' admin-batch-edit-pill--active'
                    : ''}`}
                >
                  {selectedBatch.status}
                </span>
              </div>
            ) : null}
          </div>
          <button
            className="admin-batch-edit-sheet-close"
            type="button"
            aria-label={t('admin.common.close')}
            onClick={onClose}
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
        </header>

        {/* Scrollable body: saare banners sheet ke andar (list ke peeche nahi) */}
        <div className="admin-batch-edit-sheet-body">
          {error ? (
            <Banner type="error">{error?.message || 'Something went wrong. Please try again.'}</Banner>
          ) : null}

          {success ? <Banner type="success">{success}</Banner> : null}

          {/* UX-S2-FIX â€“ client validation banner (galat fields ke naam) */}
          {invalidFieldLabels.length > 0 ? (
            <Banner type="error">{t('admin.batchEdit.fixFieldsPrefix', { fields: invalidFieldLabels.join(', ') })}</Banner>
          ) : null}

          {/* UX-S2-FIX â€“ har step ka success/fail alag-alag */}
          {saveReport && saveReport.length > 0 ? (
            <Banner type={saveFailed ? 'error' : 'success'}>
              <ul className="admin-batch-edit-list">
                {saveReport.map((step) => (
                  <li key={step.key}>
                    {step.status === 'saved'
                      ? `âœ“ ${step.label} save ho gaya`
                      : `âœ— ${step.label} save nahi hua â€” ${step.message}`}
                  </li>
                ))}
              </ul>
            </Banner>
          ) : null}

          {/* OVL-S1 â€“ overlap warnings (kabhi block nahi karte) */}
          {reportWarnings.length > 0 ? (
            <Banner type="warning">
              <ul className="admin-batch-edit-list">
                {reportWarnings.map((warning, index) => (
                  <li key={`${warning.code}-${warning.batchId}-${index}`}>
                    {warning.message}
                  </li>
                ))}
              </ul>
            </Banner>
          ) : null}

          {loading ? <Loader /> : null}

          {notFound && !error ? (
            <Banner type="error">{t('admin.batchEdit.notFound')}</Banner>
          ) : null}

          {selectedBatch ? (
            <>
              {/* UX-S2-FIX â€“ ek hi form, ek hi "Save changes" submit;
                  save order wahi: name -> schedule -> assignment */}
              <form
                id="admin-batch-edit-form"
                className="admin-batch-edit-form"
                onSubmit={handleSave}
              >
                {/* Section 1 â€“ Basic (name + class mode) */}
                <section className="admin-batch-edit-section">
                  <h2 className="admin-batch-edit-section-title">{t('admin.batchEdit.basic')}</h2>

                  {/* O2O-2 â€“ naam sirf 1-to-1 (wahi condition/logic jaise purane page par) */}
                  {selectedBatch.classMode === 'one_to_one' ? (
                    <div className="admin-batch-edit-field">
                      <label className="admin-batch-edit-label" htmlFor="batch-name">{t('admin.batchEdit.name')}</label>
                      <input
                        id="batch-name"
                        className={invalidClass('name')}
                        aria-invalid={invalidAttr('name')}
                        type="text"
                        value={name}
                        onChange={(event) => {
                          setName(event.target.value);
                          setFieldErrors((prev) => ({ ...prev, name: undefined }));
                        }}
                      />
                      {fieldErrors.name ? (
                        <p className="admin-batch-edit-field-error">{fieldErrors.name}</p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="admin-batch-edit-field">
                    <label className="admin-batch-edit-label" htmlFor="batch-class-mode">{t('admin.batchEdit.classMode')}</label>
                    <select
                      id="batch-class-mode"
                      className="admin-batch-edit-input"
                      value={classMode}
                      onChange={(event) => setClassMode(event.target.value)}
                    >
                      <option value="group">{t('admin.batchEdit.group')}</option>
                      <option value="one_to_one">{t('admin.batchEdit.oneToOne')}</option>
                    </select>
                  </div>
                </section>

                {/* Section 2 â€“ Schedule (days chips + timing + timezone) */}
                <section className="admin-batch-edit-section">
                  <h2 className="admin-batch-edit-section-title">{t('admin.batchEdit.schedule')}</h2>

                  <fieldset
                    className={`admin-batch-edit-fieldset${fieldErrors.daysOfWeek ? ' admin-batch-edit-fieldset--error' : ''}`}
                  >
                    <legend className="admin-batch-edit-label">{t('admin.batchEdit.days')}</legend>
                    <div className="admin-batch-edit-days">
                      {/* UX-S2-DAYS â€“ checkbox ki jagah toggle buttons (aria-pressed), wahi toggleDay/state */}
                      {[0, 1, 2, 3, 4, 5, 6].map((index) => (
                        <button
                          key={index}
                          type="button"
                          className={`admin-batch-edit-day-chip${days.includes(index) ? ' admin-batch-edit-day-chip--selected' : ''}`}
                          aria-pressed={days.includes(index)}
                          onClick={() => toggleDay(index)}
                        >
                          {weekdayLabel(index, lang, 'short')}</button>
                      ))}
                    </div>
                    {fieldErrors.daysOfWeek ? (
                      <p className="admin-batch-edit-field-error">{fieldErrors.daysOfWeek}</p>
                    ) : null}
                  </fieldset>

                  <div className="admin-batch-edit-field-row admin-batch-edit-field-row--timing">
                    <div className="admin-batch-edit-field">
                      <label className="admin-batch-edit-label" htmlFor="batch-start-time">{t('admin.batchEdit.startTime')}</label>
                      <input
                        id="batch-start-time"
                        className={invalidClass('startTime')}
                        aria-invalid={invalidAttr('startTime')}
                        type="time"
                        value={startTime}
                        onChange={(event) => {
                          setStartTime(event.target.value);
                          setFieldErrors((prev) => ({ ...prev, startTime: undefined, endTime: undefined }));
                        }}
                      />
                      {fieldErrors.startTime ? (
                        <p className="admin-batch-edit-field-error">{fieldErrors.startTime}</p>
                      ) : null}
                    </div>
                    <div className="admin-batch-edit-field">
                      <label className="admin-batch-edit-label" htmlFor="batch-end-time">{t('admin.batchEdit.endTime')}</label>
                      <input
                        id="batch-end-time"
                        className={invalidClass('endTime')}
                        aria-invalid={invalidAttr('endTime')}
                        type="time"
                        value={endTime}
                        onChange={(event) => {
                          setEndTime(event.target.value);
                          setFieldErrors((prev) => ({ ...prev, endTime: undefined }));
                        }}
                      />
                      {fieldErrors.endTime ? (
                        <p className="admin-batch-edit-field-error">{fieldErrors.endTime}</p>
                      ) : null}
                    </div>
                    <div className="admin-batch-edit-field">
                      <label className="admin-batch-edit-label" htmlFor="batch-timezone">{t('admin.batchEdit.timezone')}</label>
                      <select
                        id="batch-timezone"
                        className="admin-batch-edit-input"
                        value={timezone}
                        onChange={(event) => setTimezone(event.target.value)}
                      >
                        {TIMEZONES.map((zone) => (
                          <option key={zone} value={zone}>{zone}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </section>

                {/* Section 3 â€“ Teacher & Students (BT-C1 assignment) */}
                <section className="admin-batch-edit-section">
                  <h2 className="admin-batch-edit-section-title">{t('admin.batchEdit.teacherAndStudents')}</h2>

                  <div className="admin-batch-edit-field admin-batch-edit-field--teacher">
                    <label className="admin-batch-edit-label" htmlFor="assign-teacher">Teacher</label>
                    <select
                      id="assign-teacher"
                      className={invalidClass('teacherId')}
                      aria-invalid={invalidAttr('teacherId')}
                      value={assignTeacherId}
                      onChange={(event) => {
                        setAssignTeacherId(event.target.value);
                        setFieldErrors((prev) => ({ ...prev, teacherId: undefined }));
                      }}
                    >
                      <option value="">{t('admin.batchEdit.selectTeacher')}</option>
                      {teachers.map((teacher) => (
                        <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                      ))}
                    </select>
                    {fieldErrors.teacherId ? (
                      <p className="admin-batch-edit-field-error">{fieldErrors.teacherId}</p>
                    ) : null}
                  </div>

                  <fieldset
                    className={`admin-batch-edit-fieldset${fieldErrors.students ? ' admin-batch-edit-fieldset--error' : ''}`}
                  >
                    <legend className="admin-batch-edit-label">Students</legend>
                    {/* UX-S2-STUDENTS â€“ searchable combobox; wahi assignStudents state + validation */}
                    <StudentPicker
                      mode={selectedBatch.classMode === 'one_to_one' ? 'single' : 'multi'}
                      options={studentOptions}
                      selected={assignStudents}
                      invalid={Boolean(fieldErrors.students)}
                      onChange={(ids) => {
                        setAssignStudents(ids);
                        setFieldErrors((prev) => ({ ...prev, students: undefined }));
                      }}
                    />
                    {fieldErrors.students ? (
                      <p className="admin-batch-edit-field-error">{fieldErrors.students}</p>
                    ) : null}
                  </fieldset>
                </section>
              </form>

              {/* Section 4 â€“ Cancelled classes */}
              <section className="admin-batch-edit-section">
                <h2 className="admin-batch-edit-section-title">{t('admin.batchEdit.cancelledClasses')}</h2>
                <div className="admin-batch-edit-field-row">
                  <div className="admin-batch-edit-field">
                    <label className="admin-batch-edit-label" htmlFor="cancelled-date">Date</label>
                    <input
                      id="cancelled-date"
                      className="admin-batch-edit-input"
                      type="date"
                      value={cancelledDate}
                      onChange={(event) => setCancelledDate(event.target.value)}
                    />
                  </div>
                  <div className="admin-batch-edit-field admin-batch-edit-field--action">
                    <Button
                      type="button"
                      variant="primary"
                      className="admin-batch-edit-action-btn"
                      onClick={handleCancelDate}
                      disabled={cancelling || !cancelledDate}
                    >
                      {cancelling ? t('admin.batchEdit.cancelling') : t('admin.batchEdit.cancelClass')}
                    </Button>
                  </div>
                </div>
                {/* UX-S2-DESIGN â€“ cancelled dates ke chips rose tone mein */}
                {(selectedBatch.cancelledDates || []).length > 0 ? (
                  <div className="admin-batch-edit-chips">
                    {selectedBatch.cancelledDates.map((date) => (
                      <span key={date} className="admin-batch-edit-chip admin-batch-edit-chip--cancelled">
                        {formatDateOnly(date, lang)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="admin-batch-edit-empty">{t('admin.batchEdit.noCancelledDates')}</p>
                )}
              </section>

              {/* Section 5 â€“ Substitutions */}
              <section className="admin-batch-edit-section">
                <h2 className="admin-batch-edit-section-title">{t('admin.batchEdit.substitutions')}</h2>
                <form className="admin-batch-edit-form" onSubmit={handleAssignSubstitute}>
                  <div className="admin-batch-edit-field-row admin-batch-edit-field-row--three">
                    <div className="admin-batch-edit-field">
                      <label className="admin-batch-edit-label" htmlFor="sub-date">Date</label>
                      <input
                        id="sub-date"
                        className="admin-batch-edit-input"
                        type="date"
                        value={subDate}
                        onChange={(event) => setSubDate(event.target.value)}
                        required
                      />
                    </div>
                    <div className="admin-batch-edit-field">
                      <label className="admin-batch-edit-label" htmlFor="sub-teacher">Teacher</label>
                      <select
                        id="sub-teacher"
                        className="admin-batch-edit-input"
                        value={subTeacherId}
                        onChange={(event) => setSubTeacherId(event.target.value)}
                        required
                      >
                        <option value="">{t('admin.batchEdit.selectTeacher')}</option>
                        {teachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="admin-batch-edit-field admin-batch-edit-field--action">
                      <Button
                        type="submit"
                        variant="primary"
                        className="admin-batch-edit-action-btn"
                        disabled={assigningSub}
                      >
                        {assigningSub ? t('admin.batchEdit.assigning') : t('admin.batchEdit.assign')}
                      </Button>
                    </div>
                  </div>
                </form>
                {/* UX-S2-DESIGN â€“ date-wise substitution chips */}
                {substitutionsByDate.length > 0 ? (
                  substitutionsByDate.map(([date, entries]) => (
                    <div key={date} className="admin-batch-edit-chips">
                      <span className="admin-batch-edit-chips-label">{date}:</span>
                      {entries.map((entry) => (
                        <span key={`${date}-${entry.substituteTeacherId}`} className="admin-batch-edit-chip">
                          {teacherNameById[entry.substituteTeacherId] || 'Unknown teacher'}
                        </span>
                      ))}
                    </div>
                  ))
                ) : (
                  <p className="admin-batch-edit-empty">{t('admin.batchEdit.noSubstitutions')}</p>
                )}
              </section>
            </>
          ) : null}

          {/* Sticky footer (position: sticky; fixed nahi) â€“ Save changes.
              Button form ke bahar hai, `form` attribute se submit hota hai. */}
          {selectedBatch ? (
            <div className="admin-batch-edit-sheet-footer">
              <Button
                type="submit"
                form="admin-batch-edit-form"
                variant="primary"
                className="admin-batch-edit-save"
                disabled={saving || !hasChanges}
              >
                {saving ? t('admin.batchEdit.saving') : t('admin.batchEdit.saveChanges')}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export { BatchEditSheet };
export default BatchEditSheet;

