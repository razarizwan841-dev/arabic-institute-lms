import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { useAuth } from '../../hooks/useAuth';
import { useTranslate } from '../../hooks/useTranslate';
import { getAdminDashboard } from '../../services/adminService';
import { formatTime12 } from '../../utils/formatTime';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './AdminDashboard.css';

// REVIEW: admin dashboard portal strings use t() keys; verify Urdu/Arabic with a native speaker.
const QUICK_LINKS = [
  { labelKey: 'portal.nav.payments', to: '/admin/payments' },
  { labelKey: 'portal.nav.leaves', to: '/admin/leaves' },
  { labelKey: 'portal.nav.attendance', to: '/admin/attendance' },
  { labelKey: 'portal.nav.books', to: '/admin/books' },
  { labelKey: 'portal.nav.notifications', to: '/admin/notifications' },
  { labelKey: 'portal.nav.settings', to: '/admin/settings' },
];

const AdminDashboard = () => {
  const { user } = useAuth() || {};
  const t = useTranslate();

  // ATS-S1 - dashboard counts (Teachers section hata diya - STEP NAV-DASH)
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // STEP SHEET-PATTERN - "Aaj ki classes" card tap -> bottom sheet (list)
  const [todayOpen, setTodayOpen] = useState(false);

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
  const todaysBatches = Array.isArray(counts?.todaysBatches) ? counts.todaysBatches : [];

  // Esc se sheet band (STEP SHEET-PATTERN)
  useEffect(() => {
    if (!todayOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setTodayOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [todayOpen]);

  const formatMode = (mode) => (mode === 'one_to_one' ? '1-to-1' : mode === 'group' ? t('admin.batches.modeGroup') : (mode || '-'));

  return (
    <section className="admin-dashboard">
      <div className="admin-dashboard-container">
        <div className="glass-card admin-dashboard-card">
          {/* ADMIN-DASH-UI - welcome line (naam auth context se, jaise pehle) */}
          <h1 className="admin-dashboard-welcome">{t('admin.dashboard.welcome', { name: user?.name || '' })}</h1>

          {error ? (
            <Banner type="error">{error?.message || t('portal.common.errorGeneric')}</Banner>
          ) : null}

          {loading ? <Loader /> : null}

          {/* ATS-S1 / UX-S2 - clickable Teachers / Students count cards */}
          {!loading && counts ? (
            <div className="admin-dashboard-stats">
              <Link to="/admin/teachers" className="admin-dashboard-stat admin-dashboard-stat--link">
                <p className="admin-dashboard-stat-value">{counts.totalTeachers ?? '-'}</p>
                <p className="admin-dashboard-stat-label">{t('admin.dashboard.teachersLabel')}</p>
                <span className="admin-dashboard-stat-hint">{t('admin.dashboard.viewHint')}</span>
              </Link>
              <Link to="/admin/students" className="admin-dashboard-stat admin-dashboard-stat--link">
                <p className="admin-dashboard-stat-value">{counts.totalStudents ?? '-'}</p>
                <p className="admin-dashboard-stat-label">{t('admin.dashboard.studentsLabel')}</p>
                <span className="admin-dashboard-stat-hint">{t('admin.dashboard.viewHint')}</span>
              </Link>
            </div>
          ) : null}

          {/* ADMIN-DASH-UI - Aaj ki classes (STEP SHEET-PATTERN: card tap -> sheet) */}
          {!loading && !error ? (
            <div className="admin-dashboard-row">
              <button
                type="button"
                className="admin-dashboard-today admin-dashboard-today--tap"
                onClick={() => setTodayOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={todayOpen}
                aria-label={t('admin.dashboard.todayClassesAria')}
              >
                <h2 className="admin-dashboard-section-title">{t('admin.dashboard.todayClassesTitle')}</h2>
                {todaysClasses > 0 ? (
                  <p className="admin-dashboard-today-count">
                    {todaysClasses === 1
                      ? t('admin.dashboard.todayOneClass')
                      : t('admin.dashboard.todayManyClasses', { count: todaysClasses })}
                  </p>
                ) : (
                  <p className="admin-dashboard-empty">{t('admin.dashboard.noClassesToday')}</p>
                )}
                <span className="admin-dashboard-today-hint">{t('admin.dashboard.viewHint')}</span>
              </button>
            </div>
          ) : null}

          {/* ADMIN-DASH-UI - quick links grid (2 column mobile, 3 column laptop) */}
          <nav className="admin-dashboard-quick" aria-label={t('admin.dashboard.quickLinksAria')}>
            {QUICK_LINKS.map((link) => (
              <Link key={link.to} to={link.to} className="admin-dashboard-quick-link">
                <span className="admin-dashboard-quick-label">{t(link.labelKey)}</span>
                <span className="admin-dashboard-quick-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </nav>
        </div>

        {/* STEP SHEET-PATTERN - "Aaj ki classes" bottom sheet (section-relative, no fixed) */}
        {todayOpen ? (
          <div className="admin-dashboard-sheet-overlay" role="dialog" aria-modal="true" aria-label={t('admin.dashboard.todayClassesTitle')}>
            <button
              type="button"
              className="admin-dashboard-sheet-backdrop"
              aria-label={t('portal.common.close')}
              onClick={() => setTodayOpen(false)}
            />
            <div className="admin-dashboard-sheet glass-card">
              <div className="admin-dashboard-sheet-handle" aria-hidden="true" />
              <div className="admin-dashboard-sheet-head">
                <div>
                  <h2 className="admin-dashboard-sheet-title">{t('admin.dashboard.todayClassesTitle')}</h2>
                  <p className="admin-dashboard-sheet-sub">
                    {todaysClasses === 1
                      ? t('admin.dashboard.oneClass')
                      : t('admin.dashboard.manyClasses', { count: todaysClasses })}
                  </p>
                </div>
                <button
                  type="button"
                  className="admin-dashboard-sheet-close"
                  aria-label={t('portal.common.close')}
                  onClick={() => setTodayOpen(false)}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              <div className="admin-dashboard-sheet-body">
                {todaysBatches.length === 0 ? (
                  <p className="admin-dashboard-empty">{t('admin.dashboard.noClassesToday')}</p>
                ) : (
                  <ul className="admin-dashboard-today-list">
                    {todaysBatches.map((batch) => (
                      <li key={batch.id} className="admin-dashboard-today-item">
                        <p className="admin-dashboard-today-name">{batch.name}</p>
                        <p className="admin-dashboard-today-meta">
                          <span>{formatTime12(batch.startTime)} - {formatTime12(batch.endTime)}</span>
                          <span className="admin-dashboard-today-dot" aria-hidden="true">•</span>
                          <span>{formatMode(batch.classMode)}</span>
                          <span className="admin-dashboard-today-dot" aria-hidden="true">•</span>
                          <span>{t('admin.dashboard.studentCount', { count: batch.studentCount ?? 0 })}</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { AdminDashboard };
