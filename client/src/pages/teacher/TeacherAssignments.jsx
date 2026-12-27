import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { TargetPicker } from '../../components/teacher/TargetPicker';
import { useTranslate } from '../../hooks/useTranslate';
import { createAssignment, listAssignments } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import '../../components/teacher/TargetPicker.css';
import './TeacherAssignments.css';

const ASSIGNMENT_TARGET_TYPES = [
  { value: 'student', key: 'teacher.assignments.targetStudent' },
  { value: 'batch', key: 'teacher.assignments.targetBatch' },
];

const formatDate = (value, lang) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat(lang || 'en', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
};

const TeacherAssignments = () => {
  const t = useTranslate();
  const lang = t.lang;
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [panelOpen, setPanelOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [targetType, setTargetType] = useState('student');
  const [selectedTarget, setSelectedTarget] = useState(null);
  const [dueDate, setDueDate] = useState('');
  const [fileKey, setFileKey] = useState('');

  const loadAssignments = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listAssignments();
      setAssignments(Array.isArray(response?.data) ? response.data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await listAssignments();
        if (cancelled) return;
        setAssignments(Array.isArray(response?.data) ? response.data : []);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!panelOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setPanelOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [panelOpen]);

  const resetForm = () => {
    setTitle('');
    setDetails('');
    setTargetType('student');
    setSelectedTarget(null);
    setDueDate('');
    setFileKey('');
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      await createAssignment({
        title,
        details,
        targetType,
        targetId: selectedTarget?.id,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        fileKey: fileKey || undefined,
      });
      resetForm();
      setPanelOpen(false);
      setSuccess(t('teacher.assignments.created'));
      await loadAssignments();
    } catch (err) {
      setError(err);
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="teacher-assignments">
      <div className="teacher-assignments-container">
        <div className="teacher-assignments-shell">
          <header className="teacher-assignments-head">
            <h1 className="teacher-assignments-title">{t('term.assignment')}</h1>
            <Button variant="primary" className="teacher-assignments-create" onClick={() => setPanelOpen(true)}>
              {t('teacher.assignments.createCta')}
            </Button>
          </header>

          {error ? (
            <Banner type="error">{error?.message || t('teacher.assignments.loadError')}</Banner>
          ) : null}
          {success ? <Banner type="success">{success}</Banner> : null}
          {loading ? <Loader /> : null}

          {!loading ? (
            assignments.length === 0 ? (
              <div className="teacher-assignments-card">
                <p className="teacher-assignments-empty">{t('teacher.assignments.empty')}</p>
              </div>
            ) : (
              <div className="teacher-assignments-list">
                {assignments.map((assignment) => {
                  const id = assignment._id || assignment.id;
                  const submitted = assignment.submissionCount ?? assignment.submittedCount ?? assignment.submissionsCount ?? 0;
                  const targetLabel = assignment.targetName || assignment.target?.name || assignment.targetType || '-';
                  return (
                    <div key={id} className="teacher-assignments-card">
                      <div className="teacher-assignments-card-top">
                        <p className="teacher-assignments-item-title">{assignment.title}</p>
                        <span className="teacher-assignments-count">{t('teacher.assignments.submittedCount', { count: new Intl.NumberFormat(lang || 'en').format(submitted) })}</span>
                      </div>
                      <div className="teacher-assignments-meta">
                        <span className="teacher-assignments-target">{targetLabel}</span>
                        <span className="teacher-assignments-due">{t('teacher.assignments.dueLabel', { date: formatDate(assignment.dueDate, lang) })}</span>
                      </div>
                      <div className="teacher-assignments-card-actions">
                        <Button
                          variant="ghost"
                          className="teacher-assignments-view"
                          onClick={() => navigate(`/teacher/assignments/${id}`)}
                        >
                          {t('teacher.assignments.viewSubmissions')}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : null}
        </div>

        {panelOpen ? (
          <div className="teacher-assignments-sheet-overlay" role="dialog" aria-modal="true" aria-label={t('teacher.assignments.sheetTitle')}>
            <button
              type="button"
              className="teacher-assignments-sheet-backdrop"
              aria-label={t('common.close')}
              onClick={() => setPanelOpen(false)}
            />
            <div className="teacher-assignments-sheet">
              <div className="teacher-assignments-sheet-head">
                <div>
                  <p className="teacher-assignments-sheet-title">{t('teacher.assignments.sheetTitle')}</p>
                  <p className="teacher-assignments-sheet-sub">{t('teacher.assignments.sheetSub')}</p>
                </div>
                <button
                  type="button"
                  className="teacher-assignments-sheet-close"
                  onClick={() => setPanelOpen(false)}
                  aria-label={t('common.close')}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <form className="teacher-assignments-form" onSubmit={handleCreate}>
                <div className="teacher-assignments-sheet-body">
                  <div className="teacher-assignments-field">
                    <label className="teacher-assignments-label" htmlFor="teacher-assignment-title">{t('teacher.assignments.titleLabel')}</label>
                    <input
                      id="teacher-assignment-title"
                      className="teacher-assignments-input"
                      type="text"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      required
                    />
                  </div>
                  <div className="teacher-assignments-field">
                    <label className="teacher-assignments-label" htmlFor="teacher-assignment-details">{t('teacher.assignments.detailsLabel')}</label>
                    <textarea
                      id="teacher-assignment-details"
                      className="teacher-assignments-input teacher-assignments-input--textarea"
                      rows={3}
                      value={details}
                      onChange={(event) => setDetails(event.target.value)}
                    />
                  </div>
                  <div className="teacher-assignments-field">
                    <label className="teacher-assignments-label" htmlFor="teacher-assignment-target-type">{t('teacher.assignments.targetTypeLabel')}</label>
                    <select
                      id="teacher-assignment-target-type"
                      className="teacher-assignments-input"
                      value={targetType}
                      onChange={(event) => {
                        setTargetType(event.target.value);
                        setSelectedTarget(null);
                      }}
                    >
                      {ASSIGNMENT_TARGET_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>{t(type.key)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="teacher-assignments-field">
                    <label className="teacher-assignments-label" htmlFor="teacher-assignment-target-picker">{t('teacher.assignments.targetLabel')}</label>
                    <div className="teacher-assignments-picker">
                      <TargetPicker
                        targetType={targetType}
                        selected={selectedTarget}
                        onSelect={setSelectedTarget}
                      />
                    </div>
                  </div>
                  <div className="teacher-assignments-field">
                    <label className="teacher-assignments-label" htmlFor="teacher-assignment-due-date">{t('teacher.assignments.dueDateLabel')}</label>
                    <input
                      id="teacher-assignment-due-date"
                      className="teacher-assignments-input"
                      type="date"
                      value={dueDate}
                      onChange={(event) => setDueDate(event.target.value)}
                    />
                  </div>
                  <div className="teacher-assignments-field">
                    <label className="teacher-assignments-label" htmlFor="teacher-assignment-file-key">{t('teacher.assignments.fileKeyLabel')}</label>
                    <input
                      id="teacher-assignment-file-key"
                      className="teacher-assignments-input"
                      type="text"
                      value={fileKey}
                      onChange={(event) => setFileKey(event.target.value)}
                    />
                  </div>
                </div>

                <div className="teacher-assignments-form-actions">
                  <Button type="submit" variant="primary" className="teacher-assignments-submit" disabled={creating || !selectedTarget?.id}>
                    {creating ? t('common.creating') : t('teacher.assignments.createAction')}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { TeacherAssignments };
export default TeacherAssignments;
