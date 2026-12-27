import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { ListSearch } from '../../components/common/ListSearch';
import { useTranslate } from '../../hooks/useTranslate';
import { listAssignments, getSubmissions, reviewSubmission, getRoster, listStudents } from '../../services/teacherService';
import { matchesQuery } from '../../utils/normalizeText';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherSubmissions.css';

const STATUS_KEY = {
  approved: 'status.approved',
  rejected: 'status.rejected',
  submitted: 'status.sent', // fallback-ish; better use specific
  resubmitted: 'status.sent',
  pending: 'status.pending',
};

const getStatusTone = (status) => {
  if (status === 'approved' || status === 'Approved') return 'ok';
  if (status === 'rejected' || status === 'Rejected') return 'danger';
  if (status === 'submitted' || status === 'resubmitted') return 'warn';
  return 'muted';
};

const TeacherSubmissions = () => {
  const t = useTranslate();
  const { id } = useParams();
  const navigate = useNavigate();
  const [assignment, setAssignment] = useState(null);
  const [roster, setRoster] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [rosterError, setRosterError] = useState(null);
  const [query, setQuery] = useState('');
  const [reviewingId, setReviewingId] = useState(null);
  const [feedbackMap, setFeedbackMap] = useState({});

  const statusLabel = (status) => {
    if (!status) return t('teacher.submissions.notSubmitted');
    const normalized = String(status).toLowerCase();
    if (normalized === 'submitted' || normalized === 'resubmitted') return t('teacher.submissions.submitted');
    const key = STATUS_KEY[normalized];
    if (key) return t(key);
    return String(status);
  };

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    setRosterError(null);
    try {
      const [assignmentsRes, submissionsRes] = await Promise.all([
        listAssignments(),
        getSubmissions(id),
      ]);

      const list = Array.isArray(assignmentsRes?.data) ? assignmentsRes.data : [];
      const found = list.find((item) => String(item._id || item.id) === String(id)) || null;
      setAssignment(found);

      const subs = Array.isArray(submissionsRes?.data) ? submissionsRes.data : [];
      setSubmissions(subs);

      const targetId = String(found?.targetId || found?.target?._id || found?.target?.id || '');
      try {
        if (found?.targetType === 'batch' && targetId) {
          const rosterRes = await getRoster(targetId);
          const rosterList = Array.isArray(rosterRes?.data) ? rosterRes.data : [];
          setRoster(rosterList.map((student) => ({
            id: String(student.id || student._id || ''),
            name: student.name || '-',
          })));
        } else if (found?.targetType === 'student' && targetId) {
          try {
            const studentsRes = await listStudents({ limit: 100 });
            const students = Array.isArray(studentsRes?.data) ? studentsRes.data : [];
            const match = students.find((s) => String(s.id || s._id) === targetId);
            if (match) {
              setRoster([{ id: targetId, name: match.name || t('common.student') }]);
            } else {
              setRoster([{ id: targetId, name: found?.targetName || found?.target?.name || t('common.student') }]);
            }
          } catch {
            setRoster([{ id: targetId, name: found?.targetName || found?.target?.name || t('common.student') }]);
          }
        } else {
          const derived = subs.map((sub) => ({
            id: String(sub.studentId || sub.student?._id || sub.student?.id || ''),
            name: sub.studentName || sub.student?.name || sub.name || t('common.student'),
          })).filter((s) => s.id);
          const seen = new Set();
          setRoster(derived.filter((s) => {
            if (seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
          }));
        }
      } catch (rErr) {
        setRosterError(rErr);
        setRoster([]);
      }
    } catch (err) {
      setError(err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setRosterError(null);
      try {
        const [assignmentsRes, submissionsRes] = await Promise.all([
          listAssignments(),
          getSubmissions(id),
        ]);
        if (cancelled) return;
        const list = Array.isArray(assignmentsRes?.data) ? assignmentsRes.data : [];
        const found = list.find((item) => String(item._id || item.id) === String(id)) || null;
        setAssignment(found);

        const subs = Array.isArray(submissionsRes?.data) ? submissionsRes.data : [];
        setSubmissions(subs);

        const targetId = String(found?.targetId || found?.target?._id || found?.target?.id || '');
        try {
          if (found?.targetType === 'batch' && targetId) {
            const rosterRes = await getRoster(targetId);
            if (cancelled) return;
            const rosterList = Array.isArray(rosterRes?.data) ? rosterRes.data : [];
            setRoster(rosterList.map((student) => ({
              id: String(student.id || student._id || ''),
              name: student.name || '-',
            })));
          } else if (found?.targetType === 'student' && targetId) {
            try {
              const studentsRes = await listStudents({ limit: 100 });
              if (cancelled) return;
              const students = Array.isArray(studentsRes?.data) ? studentsRes.data : [];
              const match = students.find((s) => String(s.id || s._id) === targetId);
              setRoster([{ id: targetId, name: match?.name || found?.targetName || found?.target?.name || t('common.student') }]);
            } catch {
              if (!cancelled) setRoster([{ id: targetId, name: found?.targetName || found?.target?.name || t('common.student') }]);
            }
          } else {
            const derived = subs.map((sub) => ({
              id: String(sub.studentId || sub.student?._id || sub.student?.id || ''),
              name: sub.studentName || sub.student?.name || sub.name || t('common.student'),
            })).filter((s) => s.id);
            const seen = new Set();
            setRoster(derived.filter((s) => {
              if (seen.has(s.id)) return false;
              seen.add(s.id);
              return true;
            }));
          }
        } catch (rErr) {
          if (!cancelled) {
            setRosterError(rErr);
            setRoster([]);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, t]);

  const merged = useMemo(() => {
    const subByStudent = new Map();
    submissions.forEach((sub) => {
      const sid = String(sub.studentId || sub.student?._id || sub.student?.id || '');
      if (sid) subByStudent.set(sid, sub);
    });

    const rows = roster.map((student) => {
      const sub = subByStudent.get(student.id);
      return {
        studentId: student.id,
        name: student.name,
        submission: sub || null,
      };
    });

    submissions.forEach((sub) => {
      const sid = String(sub.studentId || sub.student?._id || sub.student?.id || '');
      if (!sid) return;
      if (rows.some((r) => r.studentId === sid)) return;
      rows.push({
        studentId: sid,
        name: sub.studentName || sub.student?.name || sub.name || t('common.student'),
        submission: sub,
      });
    });

    return rows;
  }, [roster, submissions, t]);

  const filtered = useMemo(
    () => merged.filter((row) => matchesQuery(row.name, query)),
    [merged, query],
  );

  const submittedRows = filtered.filter((row) => row.submission);
  const notSubmittedRows = filtered.filter((row) => !row.submission);

  const handleReview = async (row, decision) => {
    if (!id || !row.studentId) return;
    setReviewingId(row.studentId);
    setError(null);
    try {
      await reviewSubmission(id, row.studentId, {
        decision: decision === 'approved' ? 'Approved' : 'Rejected',
        feedback: feedbackMap[row.studentId] ?? row.submission?.feedback ?? '',
      });
      await load({ silent: true });
    } catch (err) {
      setError(err);
    } finally {
      setReviewingId(null);
    }
  };

  const title = assignment?.title || t('term.assignment');

  return (
    <section className="teacher-submissions">
      <div className="teacher-submissions-container">
        <div className="teacher-submissions-shell">
          <div className="teacher-submissions-head">
            <button type="button" className="teacher-submissions-back" onClick={() => navigate('/teacher/assignments')}>
              ← {t('teacher.submissions.back')}
            </button>
            <h1 className="teacher-submissions-title">{title}</h1>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('teacher.submissions.loadError')}</Banner>
          ) : null}

          {!loading && !error && rosterError ? (
            <div className="teacher-submissions-card teacher-submissions-card--state">
              <p className="teacher-submissions-empty">{t('teacher.submissions.rosterError')}</p>
              <div className="teacher-submissions-actions">
                <Button variant="ghost" onClick={() => navigate('/teacher/assignments')}>{t('teacher.submissions.backToAssignments')}</Button>
              </div>
            </div>
          ) : null}

          {!loading && !error && !rosterError ? (
            <>
              <div className="teacher-submissions-tools">
                <ListSearch
                  id="teacher-submissions-search"
                  value={query}
                  onChange={setQuery}
                  placeholder={t('teacher.submissions.searchPlaceholder')}
                  ariaLabel={t('teacher.submissions.searchAria')}
                />
              </div>

              <div className="teacher-submissions-section">
                <div className="teacher-submissions-section-head">
                  <h2 className="teacher-submissions-section-title">{t('teacher.submissions.submitted')}</h2>
                  <span className="teacher-submissions-count">{new Intl.NumberFormat(t.lang || 'en').format(submittedRows.length)}</span>
                </div>

                {submittedRows.length === 0 ? (
                  <div className="teacher-submissions-card">
                    <p className="teacher-submissions-empty">{t('teacher.submissions.empty')}</p>
                  </div>
                ) : (
                  <div className="teacher-submissions-list">
                    {submittedRows.map((row) => {
                      const sub = row.submission;
                      const status = sub?.status || 'submitted';
                      const isReviewable = status === 'submitted' || status === 'resubmitted';
                      return (
                        <div key={row.studentId} className="teacher-submissions-card">
                          <div className="teacher-submissions-card-top">
                            <p className="teacher-submissions-name">{row.name}</p>
                            <span className={`teacher-submissions-pill teacher-submissions-pill--${getStatusTone(status)}`}>
                              {statusLabel(status)}
                            </span>
                          </div>

                          {sub?.text ? <p className="teacher-submissions-text">{sub.text}</p> : null}
                          {sub?.feedback ? <p className="teacher-submissions-meta">{t('teacher.submissions.feedbackPrefix', { feedback: sub.feedback })}</p> : null}

                          {isReviewable ? (
                            <>
                              <div className="teacher-submissions-field">
                                <label className="teacher-submissions-label" htmlFor={`feedback-${row.studentId}`}>{t('teacher.submissions.feedbackLabel')}</label>
                                <input
                                  id={`feedback-${row.studentId}`}
                                  className="teacher-submissions-input"
                                  type="text"
                                  value={feedbackMap[row.studentId] ?? sub?.feedback ?? ''}
                                  onChange={(event) => setFeedbackMap((prev) => ({ ...prev, [row.studentId]: event.target.value }))}
                                  placeholder={t('teacher.submissions.feedbackPlaceholder')}
                                />
                              </div>
                              <div className="teacher-submissions-actions">
                                <Button
                                  variant="primary"
                                  disabled={reviewingId === row.studentId}
                                  onClick={() => handleReview(row, 'approved')}
                                >
                                  {reviewingId === row.studentId ? t('common.saving') : t('common.approve')}
                                </Button>
                                <Button
                                  variant="ghost"
                                  disabled={reviewingId === row.studentId}
                                  onClick={() => handleReview(row, 'rejected')}
                                >
                                  {t('common.reject')}
                                </Button>
                              </div>
                            </>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="teacher-submissions-section">
                <div className="teacher-submissions-section-head">
                  <h2 className="teacher-submissions-section-title">{t('teacher.submissions.notSubmitted')}</h2>
                  <span className="teacher-submissions-count">{new Intl.NumberFormat(t.lang || 'en').format(notSubmittedRows.length)}</span>
                </div>

                {notSubmittedRows.length === 0 ? (
                  <div className="teacher-submissions-card">
                    <p className="teacher-submissions-empty">{t('teacher.submissions.allSubmitted')}</p>
                  </div>
                ) : (
                  <div className="teacher-submissions-list">
                    {notSubmittedRows.map((row) => (
                      <div key={row.studentId} className="teacher-submissions-card">
                        <div className="teacher-submissions-card-top">
                          <p className="teacher-submissions-name">{row.name}</p>
                          <span className="teacher-submissions-pill teacher-submissions-pill--muted">{t('teacher.submissions.notSubmitted')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherSubmissions };
export default TeacherSubmissions;
