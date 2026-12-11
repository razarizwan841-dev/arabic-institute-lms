import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { sendAdminNotification } from '../../services/notificationService';
import { listActiveBatches, listStudentOptions, listTeacherOptions } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminNotify.css';

const AdminNotify = () => {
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
      setSuccess(`Notification sent to ${sentCount}.`);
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
          <h1 className="admin-notify-title">Notify</h1>

          {error ? (
            <Banner type="error">{error?.message || 'We could not send the notification. Please try again.'}</Banner>
          ) : null}

          {success ? (
            <Banner type="success">{success}</Banner>
          ) : null}

          {optionsError ? (
            <Banner type="error">{optionsError?.message || 'We could not load the options. Please try again.'}</Banner>
          ) : null}

          {optionsLoading ? <Loader /> : null}

          <form className="admin-notify-form" onSubmit={handleSubmit}>
            <div className="admin-notify-field">
              <label className="admin-notify-label" htmlFor="target-type">Target</label>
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
                <option value="student">Student</option>
                <option value="batch">Batch</option>
                <option value="teacher">Teacher</option>
                <option value="all">All</option>
              </select>
            </div>

            {targetType === 'student' ? (
              <div className="admin-notify-field">
                <label className="admin-notify-label" htmlFor="student-id">Student ID</label>
                <select
                  id="student-id"
                  className="admin-notify-input"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                >
                  <option value="">Student chunein</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>{student.name}</option>
                  ))}
                </select>
              </div>
            ) : null}

            {targetType === 'batch' ? (
              <div className="admin-notify-field">
                <label className="admin-notify-label" htmlFor="batch-id">Batch ID</label>
                <select
                  id="batch-id"
                  className="admin-notify-input"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  required
                >
                  <option value="">Batch chunein</option>
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>{`${batch.name} - ${batch.levelName || ''}`}</option>
                  ))}
                </select>
              </div>
            ) : null}

            {targetType === 'teacher' ? (
              <div className="admin-notify-field">
                <label className="admin-notify-label" htmlFor="teacher-id">Teacher</label>
                <select
                  id="teacher-id"
                  className="admin-notify-input"
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  required
                >
                  <option value="">Teacher chunein</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="admin-notify-field">
              <label className="admin-notify-label" htmlFor="title">Title</label>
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
              <label className="admin-notify-label" htmlFor="message">Message</label>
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
                {sending ? 'Sending...' : 'Send notification'}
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
