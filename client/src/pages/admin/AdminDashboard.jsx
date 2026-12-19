import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useAuth } from '../../hooks/useAuth';
import { getAdminDashboard } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './AdminDashboard.css';

// ADMIN-DASH-UI – quick links grid (routes wahi jo AppRoutes mein hain)
const QUICK_LINKS = [
  { label: 'Payments', to: '/admin/payments' },
  { label: 'Leaves', to: '/admin/leaves' },
  { label: 'Attendance', to: '/admin/attendance' },
  { label: 'Books', to: '/admin/books' },
  { label: 'Notifications', to: '/admin/notifications' },
  { label: 'Settings', to: '/admin/settings' },
];

const AdminDashboard = () => {
  const { user } = useAuth() || {};

  // ATS-S1 – dashboard counts (Teachers section hata diya – STEP NAV-DASH)
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const dashboardRes = await getAdminDashboard();
        if (cancelled) return;
        setCounts(dashboardRes?.data || null);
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

  const todaysClasses = counts?.todaysClasses ?? 0;

  return (
    <section className="admin-dashboard">
      <div className="admin-dashboard-container">
        <div className="glass-card admin-dashboard-card">
          {/* ADMIN-DASH-UI – welcome line (naam auth context se, jaise pehle) */}
          <h1 className="admin-dashboard-welcome">Assalam o alaikum, {user?.name}</h1>

          {error ? (
            <Banner type="error">{error?.message || 'Something went wrong. Please try again.'}</Banner>
          ) : null}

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

          {/* ADMIN-DASH-UI – Aaj ki classes (Teachers section hata diya – STEP NAV-DASH) */}
          {!loading && !error ? (
            <div className="admin-dashboard-row">
              <section className="admin-dashboard-today">
                <h2 className="admin-dashboard-section-title">Aaj ki classes</h2>
                {/* Dashboard API sirf todaysClasses count deti hai (batch list nahi) – koi naya API nahi */}
                {todaysClasses > 0 ? (
                  <p className="admin-dashboard-today-count">
                    {todaysClasses === 1
                      ? 'Aaj 1 class hai'
                      : `Aaj ${todaysClasses} classes hain`}
                  </p>
                ) : (
                  <p className="admin-dashboard-empty">Aaj koi class nahi</p>
                )}
              </section>
            </div>
          ) : null}

          {/* ADMIN-DASH-UI – quick links grid (2 column mobile, 3 column laptop) */}
          <nav className="admin-dashboard-quick" aria-label="Quick links">
            {QUICK_LINKS.map((link) => (
              <Link key={link.to} to={link.to} className="admin-dashboard-quick-link">
                <span className="admin-dashboard-quick-label">{link.label}</span>
                <span className="admin-dashboard-quick-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
};

export { AdminDashboard };
