import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { getTeachers, createTeacher } from '../../services/adminService';
import { useTranslate } from '../../hooks/useTranslate';
import { emailValidationError, emailTypoSuggestion } from '../../utils/validators';
import { EmailFieldError } from '../../components/common/EmailFieldError';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminTeachers.css';

const AdminTeachers = () => {
  const translate = useTranslate();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [teacherName, setTeacherName] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherEmailError, setTeacherEmailError] = useState('');
  const [teacherEmailSuggestion, setTeacherEmailSuggestion] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherGender, setTeacherGender] = useState('male');
  const [submitLoading, setSubmitLoading] = useState(false);

  const loadTeachers = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getTeachers();
      setTeachers(response?.data || []);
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
        const response = await getTeachers();
        if (!cancelled) {
          setTeachers(response?.data || []);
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

  // STEP EMAIL-S2: typo suggestion ko ek click mein accept karo (email field update)
  const handleAcceptEmailSuggestion = () => {
    setTeacherEmail(teacherEmailSuggestion);
    setTeacherEmailError('');
    setTeacherEmailSuggestion('');
  };

  const handleCreateTeacher = async (event) => {
    event.preventDefault();
    if (!teacherName.trim() || !teacherEmail.trim()) {
      setError({ message: 'Teacher name and email are required' });
      return;
    }
    const invalidEmail = emailValidationError(teacherEmail);
    if (invalidEmail) {
      setTeacherEmailError(invalidEmail);
      setTeacherEmailSuggestion(emailTypoSuggestion(teacherEmail) || '');
      return;
    }
    setTeacherEmailError('');
    setTeacherEmailSuggestion('');
    setSubmitLoading(true);
    setError(null);
    try {
      await createTeacher({
        name: teacherName.trim(),
        email: teacherEmail.trim(),
        phone: teacherPhone.trim(),
      });
      setTeacherName('');
      setTeacherEmail('');
      setTeacherEmailError('');
      setTeacherEmailSuggestion('');
      setTeacherPhone('');
      setTeacherGender('male');
      await loadTeachers();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <section className="admin-teachers">
      <div className="admin-teachers-container">
        <div className="glass-card admin-teachers-card">
          <h1 className="admin-teachers-title">{translate('term.teacher')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load teachers. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && teachers.length === 0 ? (
            <p className="admin-teachers-empty">No teachers found</p>
          ) : null}

          {!loading && !error && teachers.length > 0 ? (
            <div className="admin-teachers-list">
              {teachers.map((teacher) => (
                <div key={teacher._id} className="admin-teachers-item">
                  <div className="admin-teachers-item-header">
                    <h3 className="admin-teachers-item-name">{teacher?.name || '—'}</h3>
                    <span className={`admin-teachers-status admin-teachers-status-${teacher?.accountStatus || 'unknown'}`}>{teacher?.accountStatus}</span>
                  </div>
                  <p className="admin-teachers-item-text">Email: {teacher?.email}</p>
                  <p className="admin-teachers-item-text">Status: {teacher?.accountStatus}</p>
                </div>
              ))}
            </div>
          ) : null}

          <form className="admin-teachers-form" onSubmit={handleCreateTeacher} noValidate>
            <h2 className="admin-teachers-form-title">Add Teacher</h2>
            <div className="admin-teachers-form-field">
              <label className="admin-teachers-form-label" htmlFor="admin-teacher-name">
                Name
              </label>
              <input
                id="admin-teacher-name"
                className="admin-teachers-form-input"
                type="text"
                value={teacherName}
                onChange={(event) => setTeacherName(event.target.value)}
                placeholder="Teacher name"
              />
            </div>
            <div className="admin-teachers-form-field">
              <label className="admin-teachers-form-label" htmlFor="admin-teacher-email">
                Email
              </label>
              <input
                id="admin-teacher-email"
                className="admin-teachers-form-input"
                type="email"
                value={teacherEmail}
                onChange={(event) => {
                  setTeacherEmail(event.target.value);
                  setTeacherEmailError('');
                  setTeacherEmailSuggestion('');
                }}
                placeholder="teacher@example.com"
                autoComplete="email"
                aria-invalid={Boolean(teacherEmailError)}
              />
              <EmailFieldError
                error={teacherEmailError}
                suggestion={teacherEmailSuggestion}
                onAccept={handleAcceptEmailSuggestion}
                className="admin-teachers-form-error"
              />
            </div>
            <div className="admin-teachers-form-field">
              <label className="admin-teachers-form-label" htmlFor="admin-teacher-phone">
                Phone
              </label>
              <input
                id="admin-teacher-phone"
                className="admin-teachers-form-input"
                type="text"
                value={teacherPhone}
                onChange={(event) => setTeacherPhone(event.target.value)}
                placeholder="Phone number"
              />
            </div>
            <div className="admin-teachers-form-field">
              <label className="admin-teachers-form-label" htmlFor="admin-teacher-gender">
                Gender
              </label>
              <select
                id="admin-teacher-gender"
                className="admin-teachers-form-input"
                value={teacherGender}
                onChange={(event) => setTeacherGender(event.target.value)}
              >
                <option value="male">male</option>
                <option value="female">female</option>
              </select>
            </div>
            <Button type="submit" variant="primary" className="admin-teachers-form-submit" disabled={submitLoading}>
              {submitLoading ? 'Creating...' : 'Create Teacher'}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
};

export { AdminTeachers };
