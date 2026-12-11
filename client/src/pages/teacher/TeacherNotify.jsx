import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { sendTeacherNotification, listMySentNotifications, recallNotification } from '../../services/notificationService';
import { listStudents, listBatches } from '../../services/teacherService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './TeacherNotify.css';

const TeacherNotify = () => {
  const [targetType, setTargetType] = useState('student');
  const [studentId, setStudentId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState(null);
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState(null);
  const [sentNotifications, setSentNotifications] = useState([]);
  const [sentLoading, setSentLoading] = useState(false);
  const [sentError, setSentError] = useState(null);
  const [sentSuccess, setSentSuccess] = useState(null);
  const [sentActionId, setSentActionId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadOptions = async () => {
      setOptionsLoading(true);
      setOptionsError(null);
      try {
        const [batchesRes, studentsRes] = await Promise.all([
          listBatches({ limit: 100 }),
          listStudents({ limit: 100 })
        ]);
        if (cancelled) return;
        setBatches(batchesRes?.data || []);
        setStudents(studentsRes?.data || []);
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

  useEffect(() => {
    let cancelled = false;

    const loadSent = async () => {
      setSentLoading(true);
      setSentError(null);
      try {
        const response = await listMySentNotifications({ limit: 20 });
        if (cancelled) return;
        setSentNotifications(response?.data || []);
      } catch (err) {
        if (cancelled) return;
        setSentError(err);
      } finally {
        if (!cancelled) setSentLoading(false);
      }
    };

    loadSent();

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
        },
        title: title.trim(),
        message: message.trim(),
      };

      const response = await sendTeacherNotification(body);
      const sentCount = response?.data?.sentCount;
      setSuccess(`Notification sent to ${sentCount}.`);
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  };

  const handleRecall = async (notification) => {
    if (!window.confirm('Recall this message?')) {
      return;
    }
    setSentActionId(notification.id);
    setSentError(null);
    setSentSuccess(null);
    try {
      await recallNotification(notification.id);
      setSentSuccess('Message recalled.');
      const response = await listMySentNotifications({ limit: 20 });
      setSentNotifications(response?.data || []);
    } catch (err) {
      setSentError(err);
    } finally {
      setSentActionId(null);
    }
  };

  return (
    <section className="teacher-notify">
      <div className="teacher-notify-container">
        <div className="glass-card teacher-notify-card">
          <h1 className="teacher-notify-title">Notify</h1>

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

          <form className="teacher-notify-form" onSubmit={handleSubmit}>
            <div className="teacher-notify-field">
              <label className="teacher-notify-label" htmlFor="target-type">Target</label>
              <select
                id="target-type"
                className="teacher-notify-input"
                value={targetType}
                onChange={(e) => setTargetType(e.target.value)}
                required
              >
                <option value="student">Student</option>
                <option value="batch">Batch</option>
              </select>
            </div>

            {targetType === 'student' ? (
              <div className="teacher-notify-field">
                <label className="teacher-notify-label" htmlFor="student-id">Student ID</label>
                <select
                  id="student-id"
                  className="teacher-notify-input"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                >
                  <option value="">Student chunein</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>{`${student.name} - ${student.batchName || ''}`}</option>
                  ))}
                </select>
              </div>
            ) : null}

            {targetType === 'batch' ? (
              <div className="teacher-notify-field">
                <label className="teacher-notify-label" htmlFor="batch-id">Batch ID</label>
                <select
                  id="batch-id"
                  className="teacher-notify-input"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  required
                >
                  <option value="">Batch chunein</option>
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>{batch.name}</option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="teacher-notify-field">
              <label className="teacher-notify-label" htmlFor="title">Title</label>
              <input
                id="title"
                className="teacher-notify-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={100}
              />
            </div>

            <div className="teacher-notify-field">
              <label className="teacher-notify-label" htmlFor="message">Message</label>
              <textarea
                id="message"
                className="teacher-notify-input"
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                maxLength={1000}
              />
            </div>

            <div className="teacher-notify-actions">
              <Button type="submit" variant="primary" disabled={sending}>
                {sending ? 'Sending...' : 'Send notification'}
              </Button>
            </div>
          </form>

          <div className="teacher-notify-sent">
            <h2 className="teacher-notify-sent-title">Apne bheje hue messages</h2>

            {sentLoading ? <Loader /> : null}

            {!sentLoading && sentError ? (
              <Banner type="error">{sentError?.message || 'We could not load sent messages. Please try again.'}</Banner>
            ) : null}

            {sentSuccess ? <Banner type="success">{sentSuccess}</Banner> : null}

            {!sentLoading && !sentError && sentNotifications.length === 0 ? (
              <p className="teacher-notify-sent-empty">No messages sent yet</p>
            ) : null}

            {!sentLoading && !sentError && sentNotifications.length > 0 ? (
              <div className="teacher-notify-sent-list">
                {sentNotifications.map((notification) => {
                  const id = notification.id || notification._id;
                  return (
                    <div key={id} className="teacher-notify-sent-item">
                      <p className="teacher-notify-sent-item-title">{notification.title}</p>
                      {notification.targetLabel ? (
                        <p className="teacher-notify-sent-item-text">To: {notification.targetLabel}</p>
                      ) : null}
                      <p className="teacher-notify-sent-item-text">Sent to {notification.recipientCount}</p>
                      <p className="teacher-notify-sent-item-text">Sent at: {notification.createdAt ? new Date(notification.createdAt).toLocaleString() : '—'}</p>
                      {notification.isHidden ? (
                        <p className="teacher-notify-sent-item-recall">Recalled</p>
                      ) : (
                        <Button variant="primary" disabled={sentActionId === id} onClick={() => handleRecall(notification)}>
                          {sentActionId === id ? 'Recalling...' : 'Recall'}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>

          {sending ? <Loader /> : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherNotify };
export default TeacherNotify;
