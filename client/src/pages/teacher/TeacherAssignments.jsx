import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { TargetPicker } from '../../components/teacher/TargetPicker';
import { useTranslate } from '../../hooks/useTranslate';
import { createAssignment, listAssignments, getSubmissions, reviewSubmission } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherAssignments.css';
import '../../components/teacher/TargetPicker.css';

const ASSIGNMENT_TARGET_TYPES = [
  { value: 'student', label: 'Student' },
  { value: 'batch', label: 'Batch' }
];

const TeacherAssignments = () => {
  const translate = useTranslate();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [targetType, setTargetType] = useState('student');
  const [selectedTarget, setSelectedTarget] = useState(null);
  const [dueDate, setDueDate] = useState('');
  const [fileKey, setFileKey] = useState('');

  const [submissionsForId, setSubmissionsForId] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [reviewingId, setReviewingId] = useState(null);
  const [feedbackMap, setFeedbackMap] = useState({});

  const loadAssignments = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listAssignments();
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
        const response = await listAssignments();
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
  }, []);

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await createAssignment({
        title,
        details,
        targetType,
        targetId: selectedTarget?.id,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        fileKey: fileKey || undefined
      });
      setTitle('');
      setDetails('');
      setSelectedTarget(null);
      setDueDate('');
      setFileKey('');
      await loadAssignments();
    } catch (err) {
      setError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleViewSubmissions = async (assignmentId) => {
    setSubmissionsForId(assignmentId);
    setSubmissionsLoading(true);
    setError(null);
    try {
      const response = await getSubmissions(assignmentId);
      setSubmissions(response?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setSubmissionsLoading(false);
    }
  };

  const handleReview = async (submission, decision) => {
    if (!submissionsForId) {
      return;
    }
    setReviewingId(submission.studentId);
    setError(null);
    try {
      await reviewSubmission(submissionsForId, submission.studentId, {
        decision: decision === 'approved' ? 'Approved' : 'Rejected',
        feedback: feedbackMap[submission.studentId] ?? submission.feedback ?? ''
      });
      const res = await getSubmissions(submissionsForId);
      setSubmissions(res?.data || []);
    } catch (err) {
      setError(err);
    } finally {
      setReviewingId(null);
    }
  };

  const handleBackToList = () => {
    setSubmissionsForId(null);
    setSubmissions([]);
  };

  return (
    <section className="teacher-assignments">
      <div className="teacher-assignments-container">
        <div className="glass-card teacher-assignments-card">
          <h1 className="teacher-assignments-title">{translate('term.assignment')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load assignments. Please try again.'}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <form className="teacher-assignments-form" onSubmit={handleCreate}>
                <div className="teacher-assignments-field">
                  <label className="teacher-assignments-label" htmlFor="teacher-assignment-title">Title</label>
                  <input
                    id="teacher-assignment-title"
                    className="teacher-assignments-input"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </div>
                <div className="teacher-assignments-field">
                  <label className="teacher-assignments-label" htmlFor="teacher-assignment-details">Details</label>
                  <textarea
                    id="teacher-assignment-details"
                    className="teacher-assignments-input"
                    rows={3}
                    value={details}
                    onChange={(event) => setDetails(event.target.value)}
                  />
                </div>
                <div className="teacher-assignments-field">
                  <label className="teacher-assignments-label" htmlFor="teacher-assignment-target-type">Target Type</label>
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
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>
                <div className="teacher-assignments-field">
                  <label className="teacher-assignments-label" htmlFor="teacher-assignment-target-picker">Target</label>
                  <div className="teacher-assignments-picker">
                    <TargetPicker
                      targetType={targetType}
                      selected={selectedTarget}
                      onSelect={setSelectedTarget}
                    />
                  </div>
                </div>
                <div className="teacher-assignments-field">
                  <label className="teacher-assignments-label" htmlFor="teacher-assignment-due-date">Due Date</label>
                  <input
                    id="teacher-assignment-due-date"
                    className="teacher-assignments-input"
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </div>
                <div className="teacher-assignments-field">
                  <label className="teacher-assignments-label" htmlFor="teacher-assignment-file-key">File Key (optional)</label>
                  <input
                    id="teacher-assignment-file-key"
                    className="teacher-assignments-input"
                    type="text"
                    value={fileKey}
                    onChange={(event) => setFileKey(event.target.value)}
                  />
                </div>
                <Button type="submit" variant="primary" className="teacher-assignments-submit" disabled={creating || !selectedTarget?.id}>
                  {creating ? 'Creating...' : 'Create Assignment'}
                </Button>
              </form>

              <div className="teacher-assignments-list">
                {assignments.length === 0 ? (
                  <p className="teacher-assignments-empty">No assignments yet</p>
                ) : (
                  assignments.map((assignment) => (
                    <div key={assignment._id} className="teacher-assignments-item">
                      <p className="teacher-assignments-item-title">{assignment.title}</p>
                      <p className="teacher-assignments-item-text">{assignment.details}</p>
                      <p className="teacher-assignments-item-text">Target: {assignment.targetType}</p>
                      <p className="teacher-assignments-item-text">Due: {new Date(assignment.dueDate).toISOString()}</p>
                      <Button variant="primary" className="teacher-assignments-view" onClick={() => handleViewSubmissions(assignment._id)}>
                        View submissions
                      </Button>
                    </div>
                  ))
                )}
              </div>

              {submissionsForId ? (
                <div className="teacher-assignments-submissions">
                  <h2 className="teacher-assignments-submissions-title">Submissions</h2>
                  {submissionsLoading ? <Loader /> : null}
                  {!submissionsLoading && submissions.length === 0 ? (
                    <p className="teacher-assignments-empty">No submissions yet</p>
                  ) : null}
                  <div className="teacher-assignments-submissions-list">
                    {submissions.map((submission) => (
                      <div key={submission.studentId} className="teacher-assignments-submission">
                        <p className="teacher-assignments-item-text">Student: {submission.studentId}</p>
                        <p className="teacher-assignments-item-text">Status: {submission.status}</p>
                        {submission.text ? <p className="teacher-assignments-item-text">{submission.text}</p> : null}
                        {submission.feedback ? <p className="teacher-assignments-item-text">Feedback: {submission.feedback}</p> : null}
                        {submission.status === 'submitted' ? (
                          <div className="teacher-assignments-submission-actions">
                            <Button variant="primary" className="teacher-assignments-approve" disabled={reviewingId === submission.studentId} onClick={() => handleReview(submission, 'approved')}>
                              {reviewingId === submission.studentId ? 'Approving...' : 'Approve'}
                            </Button>
                            <Button variant="ghost" className="teacher-assignments-reject" disabled={reviewingId === submission.studentId} onClick={() => handleReview(submission, 'rejected')}>
                              Reject
                            </Button>
                          </div>
                        ) : null}
                        {submission.status === 'submitted' ? (
                          <div className="teacher-assignments-feedback-field">
                            <label className="teacher-assignments-label" htmlFor={`teacher-assignment-feedback-${submission.studentId}`}>Feedback</label>
                            <input
                              id={`teacher-assignment-feedback-${submission.studentId}`}
                              className="teacher-assignments-input"
                              type="text"
                              value={feedbackMap[submission.studentId] ?? submission.feedback ?? ''}
                              onChange={(event) => setFeedbackMap((prev) => ({ ...prev, [submission.studentId]: event.target.value }))}
                            />
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                  <Button variant="ghost" className="teacher-assignments-back" onClick={handleBackToList}>Back</Button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherAssignments };
