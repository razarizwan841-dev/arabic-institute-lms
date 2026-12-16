import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { formatTime12 } from '../../utils/formatTime';
import { StudentPicker } from '../../components/common/StudentPicker';
import {
  listActiveBatches,
  listTeacherOptions,
  listStudentOptions,
  listLevels,
  createBatch,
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
  const navigate = useNavigate();
  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [studentOptions, setStudentOptions] = useState([]);
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // BCRUD-C1 – create batch form (list page par create + summary; edit /admin/batches/:id/edit par)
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

  // BCRUD-C1 – toggle a day in the create form's schedule
  const toggleCreateDay = (day) => {
    setCreateDays((prev) => (prev.includes(day) ? prev.filter((value) => value !== day) : [...prev, day]));
    setCreateErrors((prev) => ({ ...prev, daysOfWeek: undefined }));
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
    // BATCH-MIN2 – group batch mein kam az kam 2 students
    if (createClassMode !== 'one_to_one' && createStudents.length < 2) {
      errors.students = 'Group mein kam az kam 2 students chahiye';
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
                  {/* UX-S2-CREATE-PICKER – searchable picker (1-to-1 single / group multi);
                      wahi createStudents state + create validation */}
                  <StudentPicker
                    id="create-students"
                    mode={createClassMode === 'one_to_one' ? 'single' : 'multi'}
                    options={studentOptions}
                    selected={createStudents}
                    invalid={Boolean(createErrors.students)}
                    onChange={(ids) => {
                      setCreateStudents(ids);
                      setCreateErrors((prev) => ({ ...prev, students: undefined }));
                    }}
                  />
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
                <div key={batch.id} className="admin-batches-item">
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
                    variant="ghost"
                    onClick={() => navigate(`/admin/batches/${batch.id}/edit`)}
                  >
                    Edit
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

        </div>
      </div>
    </section>
  );
};

export { AdminBatches };
export default AdminBatches;
