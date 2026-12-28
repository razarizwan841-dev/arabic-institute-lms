import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { useTranslate } from '../../hooks/useTranslate';
import { listAssignments, submitAssignment } from '../../services/studentService';
import { formatDate } from '../../utils/formatDate';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './StudentAssignments.css';

const STATUS_OPTIONS = ['all', 'pending', 'submitted', 'approved', 'rejected'];

const STATUS_KEY = {
  pending: 'status.pending',
  submitted: 'status.submitted',
  approved: 'status.approved',
  rejected: 'status.rejected',
};

const getStatusKey = (status) => STATUS_KEY[String(status || '').toLowerCase()] || 'status.unknown';

const StudentAssignments = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [submitting, setSubmitting] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);

  const loadAssignments = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listAssignments(statusFilter);
      setAssignments(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await listAssignments(statusFilter);
        if (!cancelled) {
          setAssignments(response?.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [statusFilter]);

  const handleSubmit = async (event, assignmentId) => {
    event.preventDefault();
    const formData = new FormData();
    if (text.trim()) {
      formData.append('text', text.trim());
    }
    if (file) {
      formData.append('file', file);
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitAssignment(assignmentId, formData);
      setText('');
      setFile(null);
      await loadAssignments();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const filterLabel = (status) => {
    if (status === 'all') return t('student.assignments.filter.all');
    return t(`student.assignments.filter.${status}`);
  };

  return (
    <section className="student-assignments">
      <div className="student-assignments-container">
        <div className="glass-card student-assignments-card">
          <h1 className="student-assignments-title">{t('student.assignments.title')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('student.assignments.loadError')}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="student-assignments-filters">
                {STATUS_OPTIONS.map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={`student-assignments-filter-btn${statusFilter === status ? ' student-assignments-filter-btn-active' : ''}`}
                    onClick={() => setStatusFilter(status)}
                  >
                    {filterLabel(status)}
                  </button>
                ))}
              </div>

              <div className="student-assignments-list">
                {assignments.length === 0 ? (
                  <p className="student-assignments-empty">{t('student.assignments.empty')}</p>
                ) : (
                  assignments.map((assignment) => {
                    const submissionStatus = assignment.submission?.status || 'pending';
                    const canSubmit = !assignment.submission || assignment.submission.status === 'rejected';
                    return (
                      <div key={assignment.id} className="student-assignments-item">
                        <p className="student-assignments-item-title">{assignment.title}</p>
                        <p className="student-assignments-item-text">{assignment.details}</p>
                        <p className="student-assignments-item-text">{t('student.assignments.due')}: {formatDate(assignment.dueDate, lang) || '-'}</p>
                        <p className="student-assignments-item-text">{t('student.assignments.status')}: {t(getStatusKey(submissionStatus))}</p>
                        {assignment.submission?.feedback ? <p className="student-assignments-item-text">{t('student.assignments.feedback')}: {assignment.submission.feedback}</p> : null}

                        {canSubmit ? (
                          <form className="student-assignments-submit" onSubmit={(event) => handleSubmit(event, assignment.id)}>
                            <div className="student-assignments-submit-field">
                              <label className="student-assignments-label" htmlFor={`student-assignment-text-${assignment.id}`}>{t('student.assignments.textOptional')}</label>
                              <textarea
                                id={`student-assignment-text-${assignment.id}`}
                                className="student-assignments-input"
                                rows={3}
                                value={text}
                                onChange={(event) => setText(event.target.value)}
                              />
                            </div>
                            <div className="student-assignments-submit-field">
                              <label className="student-assignments-label" htmlFor={`student-assignment-file-${assignment.id}`}>{t('student.assignments.fileLabel')}</label>
                              <input
                                id={`student-assignment-file-${assignment.id}`}
                                className="student-assignments-input"
                                type="file"
                                accept="image/jpeg,image/png,application/pdf"
                                onChange={(event) => setFile(event.target.files?.[0] || null)}
                              />
                            </div>
                            <Button type="submit" variant="primary" className="student-assignments-submit-btn" disabled={submitting || (!text.trim() && !file)}>
                              {submitting ? t('common.submitting') : t('student.assignments.submit')}
                            </Button>
                          </form>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { StudentAssignments };
