import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { useTranslate } from '../../hooks/useTranslate';
import {
  getAdminDashboard,
  getTeachersSummary,
  listActiveBatches,
  listStudentOptions,
} from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminDashboard.css';

// ATS-S1 – classMode display labels
const CLASS_MODE_LABELS = {
  group: 'Group',
  one_to_one: '1-to-1',
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const translate = useTranslate();
  const { user, logout: logoutUser } = useAuth() || {};

  // ATS-S1 – dashboard counts + teacher-wise summary
  const [counts, setCounts] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ATS-S1 – expanded teacher + batch-wise student NAMES (id -> name map, never email)
  const [expandedId, setExpandedId] = useState('');
  const [roster, setRoster] = useState({});
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [dashboardRes, summaryRes] = await Promise.all([
          getAdminDashboard(),
          getTeachersSummary(),
        ]);
        if (cancelled) return;
        setCounts(dashboardRes?.data || null);
        setTeachers(summaryRes?.data || []);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  // ATS-S1 – expand par student names: /admin/batches (batch id -> student ids) +
  // /admin/students/options (id -> name). Dono sirf id/name dete hain – koi email nahi.
  const handleToggleTeacher = async (teacherId) => {
    if (expandedId === teacherId) {
      setExpandedId('');
      return;
    }
    setExpandedId(teacherId);
    if (rosterLoading || Object.keys(roster).length > 0) return;

    setRosterLoading(true);
    setRosterError(null);
    try {
      const [batchesRes, optionsRes] = await Promise.all([
        listActiveBatches(),
        listStudentOptions(),
      ]);
      const nameById = {};
      (optionsRes?.data || []).forEach((student) => {
        nameById[student.id] = student.name;
      });
      const map = {};
      (batchesRes?.data || []).forEach((batch) => {
        map[batch.id] = (batch.students || [])
          .map((studentId) => nameById[studentId])
          .filter(Boolean);
      });
      setRoster(map);
    } catch (err) {
      setRosterError(err);
    } finally {
      setRosterLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // local user state clear karna hi zaroori hai
    }
    navigate('/');
  };

  return (
    <section className="admin-dashboard">
      <div className="admin-dashboard-container">
        <div className="glass-card admin-dashboard-card">
          <h1 className="admin-dashboard-title">{translate('term.dashboard')}</h1>

          {error ? (
            <Banner type="error">{error?.message || 'Something went wrong. Please try again.'}</Banner>
          ) : null}

          <div className="admin-dashboard-info">
            <p className="admin-dashboard-text">Name: {user?.name}</p>
            <p className="admin-dashboard-text">Email: {user?.email}</p>
            <p className="admin-dashboard-text">Role: {user?.role}</p>
          </div>

          {loading ? <Loader /> : null}

          {/* ATS-S1 / UX-S2 – clickable Teachers / Students count cards */}
          {!loading && counts ? (
            <div className="admin-dashboard-stats">
              <Link to="/admin/teachers" className="admin-dashboard-stat admin-dashboard-stat--link">
                <p className="admin-dashboard-stat-value">{counts.totalTeachers ?? '—'}</p>
                <p className="admin-dashboard-stat-label">Teachers</p>
                <span className="admin-dashboard-stat-hint">dekhein →</span>
              </Link>
              <Link to="/admin/students" className="admin-dashboard-stat admin-dashboard-stat--link">
                <p className="admin-dashboard-stat-value">{counts.totalStudents ?? '—'}</p>
                <p className="admin-dashboard-stat-label">Students</p>
                <span className="admin-dashboard-stat-hint">dekhein →</span>
              </Link>
            </div>
          ) : null}

          {/* ATS-S1 – Teachers section with expandable batches */}
          {!loading && teachers.length > 0 ? (
            <div className="admin-dashboard-teachers">
              <h2 className="admin-dashboard-section-title">Teachers</h2>

              {rosterError ? (
                <Banner type="error">
                  {rosterError?.message || 'Could not load students. Please try again.'}
                </Banner>
              ) : null}

              {teachers.map((teacher) => (
                <div key={teacher.id} className="admin-dashboard-teacher">
                  <button
                    type="button"
                    className="admin-dashboard-teacher-row"
                    onClick={() => handleToggleTeacher(teacher.id)}
                    aria-expanded={expandedId === teacher.id}
                  >
                    <span className="admin-dashboard-teacher-name">{teacher.name}</span>
                    <span className="admin-dashboard-teacher-counts">
                      Batches: {teacher.batchCount} | Group: {teacher.groupCount} | 1-to-1: {teacher.oneToOneCount}
                    </span>
                    <span className="admin-dashboard-teacher-chevron" aria-hidden="true">
                      {expandedId === teacher.id ? '−' : '+'}
                    </span>
                  </button>

                  {expandedId === teacher.id ? (
                    <div className="admin-dashboard-teacher-batches">
                      {rosterLoading ? <Loader /> : null}
                      {!rosterLoading && (teacher.batches || []).length === 0 ? (
                        <p className="admin-dashboard-empty">No active batches</p>
                      ) : null}
                      {(teacher.batches || []).map((batch) => (
                        <div key={batch.id} className="admin-dashboard-batch">
                          <p className="admin-dashboard-batch-text">
                            {batch.name} | {CLASS_MODE_LABELS[batch.classMode] || batch.classMode} | Students:{' '}
                            {batch.studentCount}
                          </p>
                          <p className="admin-dashboard-batch-students">
                            {rosterLoading
                              ? 'Loading students...'
                              : (roster[batch.id] || []).length > 0
                                ? (roster[batch.id] || []).join(', ')
                                : '—'}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {!loading && !error && teachers.length === 0 ? (
            <p className="admin-dashboard-empty">No teachers</p>
          ) : null}

          <Button variant="primary" onClick={() => navigate('/admin/leaves')}>
            Leaves
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/attendance')}>
            Attendance
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/recordings')}>
            Recordings
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/books')}>
            Books
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/contact-messages')}>
            Contact messages
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/reviews')}>
            Reviews
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/settings')}>
            Settings
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/admission-inquiries')}>
            Admission Inquiries
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/batches')}>
            Batches
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/upcoming-batches')}>
            Upcoming Batches
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/team-members')}>
            Team Members
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/notifications')}>
            Notifications
          </Button>
          <Button variant="primary" className="admin-dashboard-logout" onClick={handleLogout}>
            {translate('action.logout')}
          </Button>
        </div>
      </div>
    </section>
  );
};

export { AdminDashboard };
