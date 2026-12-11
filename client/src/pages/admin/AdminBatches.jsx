import { useEffect, useMemo, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { formatTime12 } from '../../utils/formatTime';
import {
  listActiveBatches,
  listTeacherOptions,
  listStudentOptions,
  listLevels,
  createBatch,
  updateBatchSchedule,
  updateBatchName,
  addCancelledDate,
  addSubstitution,
  updateBatchAssignment,
} from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminBatches.css';

// Hardcoded day labels (0 = Sunday ... 6 = Saturday) – matches Batch.schedule.daysOfWeek
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const TIMEZONES = ['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'UTC'];

const toMinutes = (value) => {
  if (!value || !value.includes(':')) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
};

const formatDateOnly = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toISOString().split('T')[0];
};

const formatDays = (daysOfWeek = []) => {
  if (daysOfWeek.length === 0) return '—';
  return [...daysOfWeek].sort((a, b) => a - b).map((day) => DAY_LABELS[day] || '?').join(', ');
};

const AdminBatches = () => {
  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [studentOptions, setStudentOptions] = useState([]);
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const [selectedId, setSelectedId] = useState('');

  // BCRUD-C1 – create batch form (separate state from the edit panel)
  const [createName, setCreateName] = useState('');
  const [createLevelId, setCreateLevelId] = useState('');
  const [createTeacherId, setCreateTeacherId] = useState('');
  const [createStudents, setCreateStudents] = useState([]);
  const [createClassMode, setCreateClassMode] = useState('group');
  const [createDays, setCreateDays] = useState([]);
  const [createStartTime, setCreateStartTime] = useState('18:00');
  const [createEndTime, setCreateEndTime] = useState('19:00');
  const [createTimezone, setCreateTimezone] = useState('Asia/Karachi');
  const [creating, setCreating] = useState(false);
  // BCRUD-C1 – overlap warnings from the create call (STUDENT_OVERLAP / OVERLAP)
  const [createWarnings, setCreateWarnings] = useState([]);
  const [createErrors, setCreateErrors] = useState({});

  // Schedule form
  const [days, setDays] = useState([1, 3]);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:00');
  const [timezone, setTimezone] = useState('Asia/Karachi');
  const [classMode, setClassMode] = useState('group');
  const [saving, setSaving] = useState(false);
  // OVL-S1 – warnings from the schedule save (overlapping student bookings)
  const [scheduleWarnings, setScheduleWarnings] = useState([]);

  // O2O-2 – one_to_one name (saved separately from the schedule form)
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState(false);

  // Cancelled date
  const [cancelledDate, setCancelledDate] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Substitution
  const [subDate, setSubDate] = useState('');
  const [subTeacherId, setSubTeacherId] = useState('');
  const [assigningSub, setAssigningSub] = useState(false);

  // BT-C1 – teacher + students assignment (saved separately from schedule/name)
  const [assignTeacherId, setAssignTeacherId] = useState('');
  const [assignStudents, setAssignStudents] = useState([]);
  const [assignWarnings, setAssignWarnings] = useState([]);
  const [assigning, setAssigning] = useState(false);

  const selectedBatch = useMemo(
    () => batches.find((batch) => batch.id === selectedId) || null,
    [batches, selectedId],
  );

  const teacherNameById = useMemo(() => {
    const map = {};
    teachers.forEach((teacher) => {
      map[teacher.id] = teacher.name;
    });
    return map;
  }, [teachers]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [batchesRes, teachersRes, studentsRes, levelsRes] = await Promise.all([
        listActiveBatches(),
        listTeacherOptions(),
        listStudentOptions(),
        listLevels(),
      ]);
      setBatches(batchesRes?.data || []);
      setTeachers(teachersRes?.data || []);
      setStudentOptions(studentsRes?.data || []);
      setLevels(levelsRes?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedBatch) return;
    const schedule = selectedBatch.schedule;
    setDays(schedule?.daysOfWeek?.length ? [...schedule.daysOfWeek] : []);
    setStartTime(schedule?.startTime || '18:00');
    setEndTime(schedule?.endTime || '19:00');
    setTimezone(schedule?.timezone || 'Asia/Karachi');
    setClassMode(selectedBatch.classMode || 'group');
    setName(selectedBatch.name || '');
    // BT-C1 – assignment prefill (teacherId + student ids)
    setAssignTeacherId(selectedBatch.teacherId || '');
    setAssignStudents([...(selectedBatch.students || [])]);
    setAssignWarnings([]);
    setScheduleWarnings([]);
    setFieldErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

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

  const validateSchedule = () => {
    const errors = {};
    if (days.length === 0) errors.daysOfWeek = 'Select at least one day';
    const start = toMinutes(startTime);
    const end = toMinutes(endTime);
    if (start === null || end === null) {
      errors.startTime = 'Start and end time are required';
    } else if (end <= start) {
      errors.endTime = 'endTime must be after startTime';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // BCRUD-C1 – toggle a day in the create form's schedule
  const toggleCreateDay = (day) => {
    setCreateDays((prev) => (prev.includes(day) ? prev.filter((value) => value !== day) : [...prev, day]));
    setCreateErrors((prev) => ({ ...prev, daysOfWeek: undefined }));
  };

  // BCRUD-C1 – toggle a student in the create form (group multi-select)
  const toggleCreateStudent = (studentId) => {
    setCreateStudents((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId],
    );
    setCreateErrors((prev) => ({ ...prev, students: undefined }));
  };

  const resetCreateForm = () => {
    setCreateName('');
    setCreateLevelId('');
    setCreateTeacherId('');
    setCreateStudents([]);
    setCreateClassMode('group');
    setCreateDays([]);
    setCreateStartTime('18:00');
    setCreateEndTime('19:00');
    setCreateTimezone('Asia/Karachi');
    setCreateErrors({});
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setCreateWarnings([]);

    // Client-side validation (server also validates; this gives instant feedback)
    const errors = {};
    if (!createLevelId) errors.levelId = 'Level is required';
    if (!createTeacherId) errors.teacherId = 'Teacher is required';
    if (createClassMode !== 'one_to_one' && !createName.trim()) {
      errors.name = 'Name is required';
    }
    if (createClassMode === 'one_to_one' && createStudents.length !== 1) {
      errors.students = 'Select exactly one student';
    }
    if (createDays.length === 0) errors.daysOfWeek = 'Select at least one day';
    const start = toMinutes(createStartTime);
    const end = toMinutes(createEndTime);
    if (start === null || end === null) {
      errors.startTime = 'Start and end time are required';
    } else if (end <= start) {
      errors.endTime = 'endTime must be after startTime';
    }
    setCreateErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setCreating(true);
    try {
      const res = await createBatch({
        name: createName.trim(),
        levelId: createLevelId,
        teacherId: createTeacherId,
        students: createStudents,
        classMode: createClassMode,
        schedule: {
          daysOfWeek: [...createDays].sort((a, b) => a - b),
          startTime: createStartTime,
          endTime: createEndTime,
          timezone: createTimezone,
        },
      });
      setCreateWarnings(Array.isArray(res?.warnings) ? res.warnings : []);
      setSuccess('Batch created.');
      resetCreateForm();
      await loadData();
    } catch (err) {
      const details = {};
      (err?.details || []).forEach((detail) => {
        if (detail?.field) details[detail.field] = detail.message;
      });
      setCreateErrors(details);
      setError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleSaveSchedule = async (event) => {
    event.preventDefault();
    if (!selectedBatch) return;
    setError(null);
    setSuccess(null);
    setScheduleWarnings([]);
    if (!validateSchedule()) return;

    setSaving(true);
    try {
      const res = await updateBatchSchedule(selectedBatch.id, {
        daysOfWeek: [...days].sort((a, b) => a - b),
        startTime,
        endTime,
        timezone,
        classMode,
      });
      setScheduleWarnings(Array.isArray(res?.warnings) ? res.warnings : []);
      setSuccess('Schedule updated.');
      setFieldErrors({});
      await loadData();
    } catch (err) {
      applyServerError(err);
    } finally {
      setSaving(false);
    }
  };

  // O2O-2 – save the one_to_one name (separate from the schedule form)
  const handleSaveName = async (event) => {
    event.preventDefault();
    if (!selectedBatch || selectedBatch.classMode !== 'one_to_one') return;
    setError(null);
    setSuccess(null);
    if (!name.trim()) {
      setFieldErrors((prev) => ({ ...prev, name: 'Name is required' }));
      return;
    }
    setRenaming(true);
    try {
      await updateBatchName(selectedBatch.id, { name: name.trim() });
      setSuccess('Name updated.');
      setFieldErrors((prev) => ({ ...prev, name: undefined }));
      await loadData();
    } catch (err) {
      applyServerError(err);
    } finally {
      setRenaming(false);
    }
  };

  // BT-C1 – toggle a student in the group multi-select
  const toggleAssignStudent = (studentId) => {
    setAssignStudents((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId],
    );
    setFieldErrors((prev) => ({ ...prev, students: undefined }));
  };

  // BT-C1 – save teacher + students (schedule/name se alag form)
  const handleSaveAssignment = async (event) => {
    event.preventDefault();
    if (!selectedBatch) return;
    setError(null);
    setSuccess(null);
    setAssignWarnings([]);
    if (!assignTeacherId) {
      setFieldErrors((prev) => ({ ...prev, teacherId: 'Teacher is required' }));
      return;
    }
    if (selectedBatch.classMode === 'one_to_one' && assignStudents.length !== 1) {
      setFieldErrors((prev) => ({ ...prev, students: 'Select exactly one student' }));
      return;
    }
    setAssigning(true);
    try {
      const res = await updateBatchAssignment(selectedBatch.id, {
        teacherId: assignTeacherId,
        students: assignStudents,
      });
      setSuccess('Assignment updated.');
      setAssignWarnings(Array.isArray(res?.warnings) ? res.warnings : []);
      setFieldErrors((prev) => ({ ...prev, teacherId: undefined, students: undefined }));
      await loadData();
    } catch (err) {
      applyServerError(err);
    } finally {
      setAssigning(false);
    }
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
      setSuccess('Substitute assigned.');
      setSubDate('');
      setSubTeacherId('');
      await loadData();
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
      const key = formatDateOnly(entry.date);
      if (!groups[key]) groups[key] = [];
      groups[key].push(entry);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [selectedBatch]);

  return (
    <section className="admin-batches">
      <div className="admin-batches-container">
        <div className="glass-card admin-batches-card">
          <h1 className="admin-batches-title">Batches & Schedule</h1>

          {error ? (
            <Banner type="error">{error?.message || 'Something went wrong. Please try again.'}</Banner>
          ) : null}

          {success ? <Banner type="success">{success}</Banner> : null}

          {loading ? <Loader /> : null}

          {/* BCRUD-C1 – create batch form (top) */}
          {!loading ? (
            <div className="admin-batches-subpanel">
              <h2 className="admin-batches-subpanel-title">Create batch</h2>

              {createWarnings.length > 0 ? (
                <Banner type="warning">
                  <ul className="admin-batches-warnings">
                    {createWarnings.map((warning, index) => (
                      <li key={`${warning.code}-${warning.batchId}-${index}`}>
                        {warning.message}
                      </li>
                    ))}
                  </ul>
                </Banner>
              ) : null}

              <form className="admin-batches-form" onSubmit={handleCreate}>
                <div className="admin-batches-field-row">
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-name">Name</label>
                    <input
                      id="create-name"
                      className="admin-batches-input"
                      type="text"
                      value={createName}
                      onChange={(event) => {
                        setCreateName(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      placeholder={createClassMode === 'one_to_one' ? 'Optional (auto from student)' : 'Batch name'}
                    />
                    {createErrors.name ? (
                      <p className="admin-batches-field-error">{createErrors.name}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-level">Level</label>
                    <select
                      id="create-level"
                      className="admin-batches-input"
                      value={createLevelId}
                      onChange={(event) => {
                        setCreateLevelId(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, levelId: undefined }));
                      }}
                    >
                      <option value="">Select level</option>
                      {levels.map((level) => (
                        <option key={level.id} value={level.id}>
                          {`Level ${level.number} - ${level.name}`}
                        </option>
                      ))}
                    </select>
                    {createErrors.levelId ? (
                      <p className="admin-batches-field-error">{createErrors.levelId}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-teacher">Teacher</label>
                    <select
                      id="create-teacher"
                      className="admin-batches-input"
                      value={createTeacherId}
                      onChange={(event) => {
                        setCreateTeacherId(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, teacherId: undefined }));
                      }}
                    >
                      <option value="">Select teacher</option>
                      {teachers.map((teacher) => (
                        <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                      ))}
                    </select>
                    {createErrors.teacherId ? (
                      <p className="admin-batches-field-error">{createErrors.teacherId}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-class-mode">Class Mode</label>
                    <select
                      id="create-class-mode"
                      className="admin-batches-input"
                      value={createClassMode}
                      onChange={(event) => {
                        const value = event.target.value;
                        setCreateClassMode(value);
                        // one_to_one par single select – pehle selected student ko hi rakho
                        if (value === 'one_to_one') {
                          setCreateStudents((prev) => prev.slice(0, 1));
                        }
                        setCreateErrors((prev) => ({ ...prev, students: undefined }));
                      }}
                    >
                      <option value="group">Group</option>
                      <option value="one_to_one">1-to-1</option>
                    </select>
                  </div>
                </div>

                <fieldset className="admin-batches-fieldset">
                  <legend className="admin-batches-label">Students</legend>
                  {createClassMode === 'one_to_one' ? (
                    <select
                      id="create-students"
                      className="admin-batches-input"
                      value={createStudents[0] || ''}
                      onChange={(event) => {
                        setCreateStudents(event.target.value ? [event.target.value] : []);
                        setCreateErrors((prev) => ({ ...prev, students: undefined }));
                      }}
                    >
                      <option value="">Select student</option>
                      {studentOptions.map((student) => (
                        <option key={student.id} value={student.id}>{student.name}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="admin-batches-days">
                      {studentOptions.map((student) => (
                        <label key={student.id} className="admin-batches-day">
                          <input
                            type="checkbox"
                            checked={createStudents.includes(student.id)}
                            onChange={() => toggleCreateStudent(student.id)}
                          />
                          {student.name}
                        </label>
                      ))}
                    </div>
                  )}
                  {createErrors.students ? (
                    <p className="admin-batches-field-error">{createErrors.students}</p>
                  ) : null}
                </fieldset>

                <fieldset className="admin-batches-fieldset">
                  <legend className="admin-batches-label">Days</legend>
                  <div className="admin-batches-days">
                    {DAY_LABELS.map((label, index) => (
                      <label key={label} className="admin-batches-day">
                        <input
                          type="checkbox"
                          checked={createDays.includes(index)}
                          onChange={() => toggleCreateDay(index)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {createErrors.daysOfWeek ? (
                    <p className="admin-batches-field-error">{createErrors.daysOfWeek}</p>
                  ) : null}
                </fieldset>

                <div className="admin-batches-field-row">
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-start-time">Start Time</label>
                    <input
                      id="create-start-time"
                      className="admin-batches-input"
                      type="time"
                      value={createStartTime}
                      onChange={(event) => {
                        setCreateStartTime(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, startTime: undefined, endTime: undefined }));
                      }}
                      required
                    />
                    {createErrors.startTime ? (
                      <p className="admin-batches-field-error">{createErrors.startTime}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-end-time">End Time</label>
                    <input
                      id="create-end-time"
                      className="admin-batches-input"
                      type="time"
                      value={createEndTime}
                      onChange={(event) => {
                        setCreateEndTime(event.target.value);
                        setCreateErrors((prev) => ({ ...prev, endTime: undefined }));
                      }}
                      required
                    />
                    {createErrors.endTime ? (
                      <p className="admin-batches-field-error">{createErrors.endTime}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="create-timezone">Timezone</label>
                    <select
                      id="create-timezone"
                      className="admin-batches-input"
                      value={createTimezone}
                      onChange={(event) => setCreateTimezone(event.target.value)}
                    >
                      {TIMEZONES.map((zone) => (
                        <option key={zone} value={zone}>{zone}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="admin-batches-actions">
                  <Button type="submit" variant="primary" disabled={creating}>
                    {creating ? 'Creating...' : 'Create batch'}
                  </Button>
                </div>
              </form>
            </div>
          ) : null}

          {!loading && batches.length === 0 ? (
            <p className="admin-batches-empty">No batches</p>
          ) : null}

          {!loading && batches.length > 0 ? (
            <div className="admin-batches-list">
              {batches.map((batch) => (
                <div
                  key={batch.id}
                  className={`admin-batches-item${selectedId === batch.id ? ' admin-batches-item--selected' : ''}`}
                >
                  <div className="admin-batches-item-main">
                    <p className="admin-batches-item-name">{batch.name}</p>
                    <p className="admin-batches-item-text">
                      Level: {batch.levelName || '—'} | Mode:{' '}
                      {batch.classMode === 'one_to_one' ? '1-to-1' : 'Group'} | Status: {batch.status}
                    </p>
                    <p className="admin-batches-item-text">
                      Schedule: {formatDays(batch.schedule?.daysOfWeek)} ·{' '}
                      {batch.schedule
                        ? `${formatTime12(batch.schedule.startTime)} – ${formatTime12(batch.schedule.endTime)}`
                        : '—'} ·{' '}
                      {batch.schedule?.timezone || '—'}
                    </p>
                    {(batch.cancelledDates || []).length > 0 ? (
                      <div className="admin-batches-chips">
                        <span className="admin-batches-chips-label">Cancelled:</span>
                        {batch.cancelledDates.map((date) => (
                          <span key={date} className="admin-batches-chip admin-batches-chip--cancelled">
                            {formatDateOnly(date)}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <Button
                    variant={selectedId === batch.id ? 'primary' : 'ghost'}
                    onClick={() => setSelectedId(selectedId === batch.id ? '' : batch.id)}
                  >
                    {selectedId === batch.id ? 'Close' : 'Edit'}
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

          {selectedBatch ? (
            <div className="admin-batches-panel">
              <h2 className="admin-batches-panel-title">
                Schedule – {selectedBatch.name}
                {fieldErrors._server ? (
                  <span className="admin-batches-field-error"> {fieldErrors._server}</span>
                ) : null}
              </h2>

              {selectedBatch.classMode === 'one_to_one' ? (
                <form className="admin-batches-form" onSubmit={handleSaveName}>
                  <div className="admin-batches-field-row">
                    <div className="admin-batches-field">
                      <label className="admin-batches-label" htmlFor="batch-name">Name</label>
                      <input
                        id="batch-name"
                        className="admin-batches-input"
                        type="text"
                        value={name}
                        onChange={(event) => {
                          setName(event.target.value);
                          setFieldErrors((prev) => ({ ...prev, name: undefined }));
                        }}
                        required
                      />
                      {fieldErrors.name ? (
                        <p className="admin-batches-field-error">{fieldErrors.name}</p>
                      ) : null}
                    </div>
                    <div className="admin-batches-field admin-batches-field--action">
                      <Button type="submit" variant="primary" disabled={renaming}>
                        {renaming ? 'Saving...' : 'Save name'}
                      </Button>
                    </div>
                  </div>
                </form>
              ) : null}

              {/* OVL-S1 – student overlap warnings for the schedule save (never blocks) */}
              {scheduleWarnings.length > 0 ? (
                <Banner type="warning">
                  <ul className="admin-batches-warnings">
                    {scheduleWarnings.map((warning, index) => (
                      <li key={`${warning.code}-${warning.batchId}-${index}`}>
                        {warning.message}
                      </li>
                    ))}
                  </ul>
                </Banner>
              ) : null}

              <form className="admin-batches-form" onSubmit={handleSaveSchedule}>
                <fieldset className="admin-batches-fieldset">
                  <legend className="admin-batches-label">Days</legend>
                  <div className="admin-batches-days">
                    {DAY_LABELS.map((label, index) => (
                      <label key={label} className="admin-batches-day">
                        <input
                          type="checkbox"
                          checked={days.includes(index)}
                          onChange={() => toggleDay(index)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {fieldErrors.daysOfWeek ? (
                    <p className="admin-batches-field-error">{fieldErrors.daysOfWeek}</p>
                  ) : null}
                </fieldset>

                <div className="admin-batches-field-row">
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="batch-start-time">Start Time</label>
                    <input
                      id="batch-start-time"
                      className="admin-batches-input"
                      type="time"
                      value={startTime}
                      onChange={(event) => {
                        setStartTime(event.target.value);
                        setFieldErrors((prev) => ({ ...prev, startTime: undefined, endTime: undefined }));
                      }}
                      required
                    />
                    {fieldErrors.startTime ? (
                      <p className="admin-batches-field-error">{fieldErrors.startTime}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="batch-end-time">End Time</label>
                    <input
                      id="batch-end-time"
                      className="admin-batches-input"
                      type="time"
                      value={endTime}
                      onChange={(event) => {
                        setEndTime(event.target.value);
                        setFieldErrors((prev) => ({ ...prev, endTime: undefined }));
                      }}
                      required
                    />
                    {fieldErrors.endTime ? (
                      <p className="admin-batches-field-error">{fieldErrors.endTime}</p>
                    ) : null}
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="batch-timezone">Timezone</label>
                    <select
                      id="batch-timezone"
                      className="admin-batches-input"
                      value={timezone}
                      onChange={(event) => setTimezone(event.target.value)}
                    >
                      {TIMEZONES.map((zone) => (
                        <option key={zone} value={zone}>{zone}</option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="batch-class-mode">Class Mode</label>
                    <select
                      id="batch-class-mode"
                      className="admin-batches-input"
                      value={classMode}
                      onChange={(event) => setClassMode(event.target.value)}
                    >
                      <option value="group">Group</option>
                      <option value="one_to_one">1-to-1</option>
                    </select>
                  </div>
                </div>

                <div className="admin-batches-actions">
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save schedule'}
                  </Button>
                </div>
              </form>

              {/* BT-C1 – teacher + students assignment (schedule/name se alag save) */}
              <div className="admin-batches-subpanel">
                <h3 className="admin-batches-subpanel-title">Teacher &amp; Students</h3>

                {assignWarnings.length > 0 ? (
                  <Banner type="warning">
                    <ul className="admin-batches-warnings">
                      {assignWarnings.map((warning, index) => (
                        <li key={`${warning.code}-${warning.batchId}-${index}`}>
                          {warning.message}
                        </li>
                      ))}
                    </ul>
                  </Banner>
                ) : null}

                <form className="admin-batches-form" onSubmit={handleSaveAssignment}>
                  <div className="admin-batches-field-row">
                    <div className="admin-batches-field">
                      <label className="admin-batches-label" htmlFor="assign-teacher">Teacher</label>
                      <select
                        id="assign-teacher"
                        className="admin-batches-input"
                        value={assignTeacherId}
                        onChange={(event) => {
                          setAssignTeacherId(event.target.value);
                          setFieldErrors((prev) => ({ ...prev, teacherId: undefined }));
                        }}
                      >
                        <option value="">Select teacher</option>
                        {teachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                        ))}
                      </select>
                      {fieldErrors.teacherId ? (
                        <p className="admin-batches-field-error">{fieldErrors.teacherId}</p>
                      ) : null}
                    </div>
                  </div>

                  <fieldset className="admin-batches-fieldset">
                    <legend className="admin-batches-label">Students</legend>
                    {selectedBatch.classMode === 'one_to_one' ? (
                      <select
                        id="assign-students"
                        className="admin-batches-input"
                        value={assignStudents[0] || ''}
                        onChange={(event) => {
                          setAssignStudents(event.target.value ? [event.target.value] : []);
                          setFieldErrors((prev) => ({ ...prev, students: undefined }));
                        }}
                      >
                        <option value="">Select student</option>
                        {studentOptions.map((student) => (
                          <option key={student.id} value={student.id}>{student.name}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="admin-batches-days">
                        {studentOptions.map((student) => (
                          <label key={student.id} className="admin-batches-day">
                            <input
                              type="checkbox"
                              checked={assignStudents.includes(student.id)}
                              onChange={() => toggleAssignStudent(student.id)}
                            />
                            {student.name}
                          </label>
                        ))}
                      </div>
                    )}
                    {fieldErrors.students ? (
                      <p className="admin-batches-field-error">{fieldErrors.students}</p>
                    ) : null}
                  </fieldset>

                  <div className="admin-batches-actions">
                    <Button type="submit" variant="primary" disabled={assigning}>
                      {assigning ? 'Saving...' : 'Save assignment'}
                    </Button>
                  </div>
                </form>
              </div>

              <div className="admin-batches-subpanel">
                <h3 className="admin-batches-subpanel-title">Cancel a class date</h3>
                <div className="admin-batches-field-row">
                  <div className="admin-batches-field">
                    <label className="admin-batches-label" htmlFor="cancelled-date">Date</label>
                    <input
                      id="cancelled-date"
                      className="admin-batches-input"
                      type="date"
                      value={cancelledDate}
                      onChange={(event) => setCancelledDate(event.target.value)}
                    />
                  </div>
                  <div className="admin-batches-field admin-batches-field--action">
                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleCancelDate}
                      disabled={cancelling || !cancelledDate}
                    >
                      {cancelling ? 'Cancelling...' : 'Cancel class'}
                    </Button>
                  </div>
                </div>
                {(selectedBatch.cancelledDates || []).length > 0 ? (
                  <div className="admin-batches-chips">
                    {selectedBatch.cancelledDates.map((date) => (
                      <span key={date} className="admin-batches-chip admin-batches-chip--cancelled">
                        {formatDateOnly(date)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="admin-batches-empty">No cancelled dates</p>
                )}
              </div>

              <div className="admin-batches-subpanel">
                <h3 className="admin-batches-subpanel-title">Assign substitute teacher</h3>
                <form onSubmit={handleAssignSubstitute}>
                  <div className="admin-batches-field-row">
                    <div className="admin-batches-field">
                      <label className="admin-batches-label" htmlFor="sub-date">Date</label>
                      <input
                        id="sub-date"
                        className="admin-batches-input"
                        type="date"
                        value={subDate}
                        onChange={(event) => setSubDate(event.target.value)}
                        required
                      />
                    </div>
                    <div className="admin-batches-field">
                      <label className="admin-batches-label" htmlFor="sub-teacher">Teacher</label>
                      <select
                        id="sub-teacher"
                        className="admin-batches-input"
                        value={subTeacherId}
                        onChange={(event) => setSubTeacherId(event.target.value)}
                        required
                      >
                        <option value="">Select teacher</option>
                        {teachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="admin-batches-field admin-batches-field--action">
                      <Button type="submit" variant="primary" disabled={assigningSub}>
                        {assigningSub ? 'Assigning...' : 'Assign'}
                      </Button>
                    </div>
                  </div>
                </form>
                {substitutionsByDate.length > 0 ? (
                  substitutionsByDate.map(([date, entries]) => (
                    <div key={date} className="admin-batches-chips">
                      <span className="admin-batches-chips-label">{date}:</span>
                      {entries.map((entry) => (
                        <span key={`${date}-${entry.substituteTeacherId}`} className="admin-batches-chip">
                          {teacherNameById[entry.substituteTeacherId] || 'Unknown teacher'}
                        </span>
                      ))}
                    </div>
                  ))
                ) : (
                  <p className="admin-batches-empty">No substitutions</p>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminBatches };
export default AdminBatches;
