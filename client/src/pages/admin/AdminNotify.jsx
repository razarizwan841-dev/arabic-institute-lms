import { useEffect, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { sendAdminNotification } from '../../services/notificationService';
import { listActiveBatches, listStudentOptions, listTeacherOptions } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminNotify.css';

// REVIEW: Portal i18n strings - verify Urdu/Arabic with native review.
const AdminNotify = () => {
  const t = useTranslate();
  const [targetType, setTargetType] = useState('student');
  const [studentId, setStudentId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState(null);
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadOptions = async () => {
      setOptionsLoading(true);
      setOptionsError(null);
      try {
        const [batchesRes, studentsRes, teachersRes] = await Promise.all([
          listActiveBatches(),
          listStudentOptions(),
          listTeacherOptions(),
        ]);
        if (cancelled) return;
        setBatches(batchesRes?.data || []);
        setStudents(studentsRes?.data || []);
        setTeachers(teachersRes?.data || []);
      } catch (err) {
        if (cancelled) return;
        setOptionsError(err);
      } finally {
        if (!cancelled) setOptionsLoading(false);
      }
    };

    loadOptions();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSending(true);
    setError(null);
    setSuccess(null);
    try {
      const body = {
        target: {
          type: targetType,
          studentId: targetType === 'student' ? studentId.trim() : undefined,
          batchId: targetType === 'batch' ? batchId.trim() : undefined,
          teacherId: targetType === 'teacher' ? teacherId.trim() : undefined,
        },
        title: title.trim(),
        message: message.trim(),
      };

      const response = await sendAdminNotification(body);
      const sentCount = response?.data?.sentCount;
      setSuccess(t('admin.notify.sentSuccess', { count: sentCount ?? 0 }));
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="admin-notify">
      <div className="admin-notify-container">
        <div className="glass-card admin-notify-card">
          <h1 className="admin-notify-title">{t('admin.notify.title')}</h1>

          {error ? (
            <Banner type="error">{error?.message || t('admin.notify.sendError')}</Banner>
          ) : null}

          {success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          {optionsError ? (
            <Banner type="error">{optionsError?.message || t('admin.notify.loadOptionsError')}</Banner>
          ) : null}

          {optionsLoading ? <Loader /> : null}

          <form className="admin-notify-form" onSubmit={handleSubmit}>
            <div className="admin-notify-field">
              <label className="admin-notify-label" htmlFor="target-type">{t('admin.notify.target')}</label>
              <select
                id="target-type"
                className="admin-notify-input"
                value={targetType}
                onChange={(e) => {
                  setTargetType(e.target.value);
                  setStudentId('');
                  setBatchId('');
                  setTeacherId('');
                }}
                required
              >
                <option value="student">{t('admin.notify.student')}</option>
                <option value="batch">{t('admin.notify.batch')}</option>
                <option value="teacher">{t('admin.notify.teacher')}</option>
                <option value="all">{t('admin.notify.all')}</option>
              </select>
            </div>

            {targetType === 'student' ? (
              <div className="admin-notify-field">
                <label className="admin-notify-label" htmlFor="student-id">{t('admin.notify.studentId')}</label>
                <select
                  id="student-id"
                  className="admin-notify-input"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                >
                  <option value="">{t('admin.notify.selectStudent')}</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>{student.name}</option>
                  ))}
                </select>
              </div>
            ) : null}

            {targetType === 'batch' ? (
              <div className="admin-notify-field">
                <label className="admin-notify-label" htmlFor="batch-id">{t('admin.notify.batchId')}</label>
                <select
                  id="batch-id"
                  className="admin-notify-input"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  required
                >
                  <option value="">{t('admin.notify.selectBatch')}</option>
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>{`${batch.name} - ${batch.levelName || ''}`}</option>
                  ))}
                </select>
              </div>
            ) : null}

            {targetType === 'teacher' ? (
              <div className="admin-notify-field">
                <label className="admin-notify-label" htmlFor="teacher-id">{t('admin.notify.teacher')}</label>
                <select
                  id="teacher-id"
                  className="admin-notify-input"
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  required
                >
                  <option value="">{t('admin.notify.selectTeacher')}</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="admin-notify-field">
              <label className="admin-notify-label" htmlFor="title">{t('admin.notify.titleLabel')}</label>
              <input
                id="title"
                className="admin-notify-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={100}
              />
            </div>

            <div className="admin-notify-field">
              <label className="admin-notify-label" htmlFor="message">{t('admin.notify.messageLabel')}</label>
              <textarea
                id="message"
                className="admin-notify-input"
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                maxLength={1000}
              />
            </div>

            <div className="admin-notify-actions">
              <Button type="submit" variant="primary" disabled={sending}>
                {sending ? t('admin.notify.sending') : t('admin.notify.send')}
              </Button>
            </div>
          </form>

          {sending ? <Loader /> : null}
        </div>
      </div>
    </section>
  );
};

export { AdminNotify };
export default AdminNotify;
