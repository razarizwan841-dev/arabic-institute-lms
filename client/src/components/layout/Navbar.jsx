import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../common/Button';
import { NotificationBell } from '../notifications/NotificationBell';
import { AuthContext } from '../../context/AuthContext';
import { useLanguageContext } from '../../context/LanguageContext';
import { useThemeContext } from '../../context/ThemeContext';
import { useTranslate } from '../../hooks/useTranslate';
import './Navbar.css';

const NAV_LINKS = [
  { key: 'menu.home', to: '/' },
  { key: 'menu.aboutUs', to: '/about' },
  { key: 'menu.courses', to: '/courses' },
  { key: 'menu.sampleLectures', to: '/sample-lectures' },
  { key: 'term.studentSuccess', to: '/student-success' },
  { key: 'term.contactUs', to: '/contact' },
  { key: 'action.admissionNow', to: '/admission' },
];

const DASHBOARD_ROUTES = {
  student: '/student',
  teacher: '/teacher',
  admin: '/admin',
  founder: '/founder',
};

// UX-S1 portal navigation (UI_DECISIONS.md section 2)
// Mobile: neeche 4 buttons + "More"; Laptop (1024+): left sidebar, collapse state localStorage mein.
const PORTAL_PREFIXES = ['/student', '/teacher', '/admin', '/founder'];

const PORTAL_NAV = {
  student: {
    root: '/student',
    main: [
      { label: 'Dashboard', to: '/student', icon: 'dashboard' },
      { label: 'Attendance', to: '/student/attendance', icon: 'classes' },
      { label: 'Assignments', to: '/student/assignments', icon: 'assignments' },
      { label: 'Recordings', to: '/student/lectures', icon: 'recordings' },
    ],
    more: [
      { label: 'Fees', to: '/student/fees', icon: 'fees' },
      { label: 'Leaves', to: '/student/leaves', icon: 'leaves' },
      { label: 'Books', to: '/student/books', icon: 'books' },
    ],
  },
  teacher: {
    root: '/teacher',
    main: [
      { label: 'Dashboard', to: '/teacher', icon: 'dashboard' },
      { label: 'Attendance', to: '/teacher/my-attendance', icon: 'classes' },
      { label: 'Assignments', to: '/teacher/assignments', icon: 'assignments' },
      { label: 'Batches', to: '/teacher/batches', icon: 'batches' },
    ],
    more: [
      { label: 'Class Attendance', to: '/teacher/attendance', icon: 'attendance' },
      { label: 'Salary', to: '/teacher/salary', icon: 'payroll' },
      { label: 'Books', to: '/teacher/books', icon: 'books' },
      { label: 'Leaves', to: '/teacher/leaves', icon: 'leaves' },
      { label: 'Recordings', to: '/teacher/recordings', icon: 'recordings' },
      { label: 'Send Notification', to: '/teacher/notify', icon: 'notify' },
    ],
  },
  admin: {
    root: '/admin',
    main: [
      { label: 'Dashboard', to: '/admin', icon: 'dashboard' },
      { label: 'Payments', to: '/admin/payments', icon: 'fees' },
      { label: 'Students', to: '/admin/students', icon: 'students' },
      { label: 'Teachers', to: '/admin/teachers', icon: 'staff' },
    ],
    more: [
      { label: 'Batches', to: '/admin/batches', icon: 'batches' },
      { label: 'Notifications', to: '/admin/notifications', icon: 'notify' },
      { label: 'Upcoming Batches', to: '/admin/upcoming-batches', icon: 'batches' },
      { label: 'Team Members', to: '/admin/team-members', icon: 'team' },
      { label: 'Books', to: '/admin/books', icon: 'books' },
      { label: 'Reviews', to: '/admin/reviews', icon: 'reviews' },
      { label: 'Leaves', to: '/admin/leaves', icon: 'leaves' },
      { label: 'Attendance', to: '/admin/attendance', icon: 'attendance' },
      { label: 'Recordings', to: '/admin/recordings', icon: 'recordings' },
      { label: 'Contact', to: '/admin/contact-messages', icon: 'contact' },
      { label: 'Inquiries', to: '/admin/admission-inquiries', icon: 'inquiries' },
      { label: 'Settings', to: '/admin/settings', icon: 'settings' },
    ],
  },
  founder: {
    root: '/founder',
    main: [
      { label: 'Dashboard', to: '/founder', icon: 'dashboard' },
      { label: 'Payroll', to: '/founder/payroll', icon: 'payroll' },
      { label: 'Staff', to: '/founder/admins', icon: 'staff' },
      { label: 'Payments', to: '/admin/payments', icon: 'fees' },
    ],
    more: [
      { label: 'Settings', to: '/admin/settings', icon: 'settings' },
      { label: 'Students', to: '/admin/students', icon: 'students' },
      { label: 'Leaves', to: '/admin/leaves', icon: 'leaves' },
      { label: 'Attendance', to: '/admin/attendance', icon: 'attendance' },
      { label: 'Batches', to: '/admin/batches', icon: 'batches' },
      { label: 'Books', to: '/admin/books', icon: 'books' },
    ],
  },
};

const ICONS = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
    </>
  ),
  classes: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </>
  ),
  assignments: (
    <>
      <path d="M9 4h6v2H9z" />
      <path d="M16 5h2a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h2" />
      <path d="M9 11h6M9 15h4" />
    </>
  ),
  recordings: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 9.5v5l4.5-2.5z" />
    </>
  ),
  fees: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  students: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19c.7-3 3-4.6 5.5-4.6S13.8 16 14.5 19" />
      <path d="M16 6.6a3 3 0 0 1 0 5.8M17.6 19c-.3-1.5-1-2.7-2-3.5" />
    </>
  ),
  leaves: <path d="M5 13l4 4L19 7" />,
  attendance: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </>
  ),
  payroll: <path d="M12 3v18M8.5 7H15a2.5 2.5 0 0 1 0 5H9a2.5 2.5 0 0 0 0 5h6.5" />,
  staff: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19c.7-3 3-4.6 5.5-4.6S13.8 16 14.5 19" />
      <path d="M16 6.6a3 3 0 0 1 0 5.8" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
    </>
  ),
  books: (
    <>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
      <path d="M5 19.5A1.5 1.5 0 0 1 6.5 18H19v3H6.5A1.5 1.5 0 0 1 5 19.5z" />
    </>
  ),
  notify: (
    <>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  batches: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 11h18" />
    </>
  ),
  contact: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 6.5 8.5 6 8.5-6" />
    </>
  ),
  reviews: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />,
  team: (
    <>
      <circle cx="8" cy="9" r="3" />
      <circle cx="17" cy="10" r="2.5" />
      <path d="M2.5 19c.7-2.8 2.8-4.3 5.5-4.3S12.8 16.2 13.5 19M15 14.7c2.2.2 3.8 1.6 4.5 4.3" />
    </>
  ),
  inquiries: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4.5V3h6v1.5M9 10h6M9 14h4" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  chevronLeft: <path d="m14 6-6 6 6 6" />,
  chevronRight: <path d="m10 6 6 6-6 6" />,
};

// ADMIN-DASH-UI portal header ka theme toggle: Moon/Sun icon
const THEME_ICONS = {
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
    </>
  ),
};

const Icon = ({ name }) => (
  <svg
    className="portal-ico"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {ICONS[name] || ICONS.dashboard}
  </svg>
);

// UX-S1 public website: floating WhatsApp button (UI_DECISIONS.md section 3)
const WHATSAPP_NUMBER = '923702062229';
const WHATSAPP_MESSAGE =
  'Assalam-o-Alaikum! I would like to know more about admissions at the Arabic Language Institute.';

const getFocusable = (root) => {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true');
};

const Navbar = () => {
  const { lang, setLang } = useLanguageContext();
  const { theme, toggleTheme } = useThemeContext();
  const translate = useTranslate();
  const { user, loading, logout } = useContext(AuthContext) || {};
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [sideCollapsed, setSideCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('lms.portalSidebar') === 'collapsed';
    } catch {
      return false;
    }
  });

  const drawerRef = useRef(null);
  const toggleRef = useRef(null);

  const portalPrefix = PORTAL_PREFIXES.find((p) => pathname === p || pathname.startsWith(`${p}/`));
  const portalNav = user ? PORTAL_NAV[user.role] : null;
  const isPortal = Boolean(portalPrefix && portalNav);
  const isPortalHome = Boolean(isPortal && portalNav && pathname === portalNav.root);

  const toggleMenu = () => setMenuOpen((open) => !open);

  const handleProfile = () => {
    navigate(DASHBOARD_ROUTES[user?.role] || '/');
  };

  const handleLogout = async () => {
    if (logout) {
      await logout();
    }
    navigate('/');
  };

  const handleBack = () => navigate(-1);

  const toggleSidebar = () =>
    setSideCollapsed((collapsed) => {
      const next = !collapsed;
      try {
        window.localStorage.setItem('lms.portalSidebar', next ? 'collapsed' : 'open');
      } catch {
        // localStorage unavailable (private mode)
      }
      return next;
    });

  useEffect(() => {
    document.body.classList.toggle('portal-nav', isPortal);
    document.body.classList.toggle('portal-nav-collapsed', isPortal && sideCollapsed);
    return () => {
      document.body.classList.remove('portal-nav', 'portal-nav-collapsed');
    };
  }, [isPortal, sideCollapsed]);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moreOpen]);

  // Public drawer: body scroll lock + Esc + focus trap
  useEffect(() => {
    if (isPortal) return undefined;
    if (!menuOpen) return undefined;
    if (window.matchMedia('(min-width: 1024px)').matches) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusables = getFocusable(drawerRef.current);
    if (focusables[0]) focusables[0].focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        if (toggleRef.current) toggleRef.current.focus();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = getFocusable(drawerRef.current);
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !drawerRef.current?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, isPortal]);

  // Close drawer when route changes (render-time adjustment, no effect setState)
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  // Close drawer if viewport becomes desktop
  useEffect(() => {
    if (!menuOpen) return undefined;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e) => {
      if (e.matches) setMenuOpen(false);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [menuOpen]);

  const handleDrawerClose = () => {
    setMenuOpen(false);
    if (toggleRef.current) toggleRef.current.focus();
  };

  const authContent = loading ? (
    <div className="navbar-auth" aria-hidden="true" />
  ) : user ? (
    <div className="navbar-auth">
      <Button variant="ghost" onClick={handleProfile}>
        {translate('term.profile')}
      </Button>
      <Button onClick={handleLogout}>{translate('action.logout')}</Button>
    </div>
  ) : (
    <div className="navbar-auth">
      <Button variant="ghost" onClick={() => navigate('/login')}>
        {translate('action.login')}
      </Button>
      <Button onClick={() => navigate('/signup')}>{translate('action.signUp')}</Button>
    </div>
  );

  const drawerAuth = loading ? (
    <div className="navbar-drawer-auth" aria-hidden="true" />
  ) : user ? (
    <div className="navbar-drawer-auth">
      <Button variant="ghost" className="navbar-drawer-auth-btn" onClick={() => { handleProfile(); handleDrawerClose(); }}>
        {translate('term.profile')}
      </Button>
      <Button className="navbar-drawer-auth-btn" onClick={async () => { await handleLogout(); handleDrawerClose(); }}>
        {translate('action.logout')}
      </Button>
    </div>
  ) : (
    <div className="navbar-drawer-auth">
      <Button variant="ghost" className="navbar-drawer-auth-btn" onClick={() => { navigate('/login'); handleDrawerClose(); }}>
        {translate('action.login')}
      </Button>
      <Button className="navbar-drawer-auth-btn" onClick={() => { navigate('/signup'); handleDrawerClose(); }}>
        {translate('action.signUp')}
      </Button>
    </div>
  );

  // ---------- Portal mode (student / teacher / admin / founder) ----------
  if (isPortal) {
    const isMainActive = (item) => pathname === item.to;
    const isMoreActive = (item) =>
      pathname === item.to && !portalNav.main.some((main) => main.to === item.to);
    const moreSectionActive = portalNav.more.some(isMoreActive);

    return (
      <>
        <header className="portal-head nav-glass">
          <div className="portal-head-inner">
            {isPortalHome ? (
              <Link className="portal-brand" to={portalNav.root} aria-label={translate('term.dashboard')}>
                <img className="navbar-logo" src="/logo.png" alt="" />
                <span className="portal-title">{translate('term.dashboard')}</span>
              </Link>
            ) : (
              <button
                className="portal-back"
                type="button"
                onClick={handleBack}
                aria-label="Go back"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 12H5" />
                  <path d="m12 19-7-7 7-7" />
                </svg>
              </button>
            )}

            <div className="portal-head-actions">
              <NotificationBell />
              <button
                className="navbar-theme-toggle navbar-theme-toggle--icon"
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
              >
                <svg
                  className="navbar-theme-ico"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {theme === 'dark' ? THEME_ICONS.sun : THEME_ICONS.moon}
                </svg>
              </button>
              <button
                className="navbar-theme-toggle navbar-theme-toggle--icon navbar-logout-btn"
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                title="Logout"
              >
                <svg
                  className="navbar-theme-ico"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="m16 17 5-5-5-5" />
                  <path d="M21 12H9" />
                </svg>
              </button>
            </div>
          </div>
        </header>

        <nav className="portal-bottom" aria-label="Portal navigation">
          {portalNav.main.map((item) => (
            <Link
              key={item.label}
              className={`portal-bottom-item${isMainActive(item) ? ' is-active' : ''}`}
              to={item.to}
              aria-current={isMainActive(item) ? 'page' : undefined}
            >
              <Icon name={item.icon} />
              <span className="portal-bottom-label">{item.label}</span>
            </Link>
          ))}
          <button
            className={`portal-bottom-item${moreSectionActive ? ' is-active' : ''}`}
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
          >
            <Icon name="more" />
            <span className="portal-bottom-label">More</span>
          </button>
        </nav>

        {moreOpen ? (
          <div className="portal-more" role="dialog" aria-modal="true" aria-label="More">
            <button
              className="portal-more-backdrop"
              type="button"
              aria-label="Close menu"
              onClick={() => setMoreOpen(false)}
            />
            <div className="portal-more-sheet">
              <p className="portal-more-title">More</p>
              {portalNav.more.map((item) => (
                <Link
                  key={`${item.label}-${item.to}`}
                  className={`portal-more-item${isMoreActive(item) ? ' is-active' : ''}`}
                  to={item.to}
                  onClick={() => setMoreOpen(false)}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <aside className={`portal-side${sideCollapsed ? ' is-collapsed' : ''}`} aria-label="Portal sidebar">
          <div className="portal-side-brand">
            <img className="navbar-logo" src="/logo.png" alt="" />
            {!sideCollapsed ? <span className="portal-side-name">Arabic Institute</span> : null}
          </div>
          <nav className="portal-side-nav">
            {portalNav.main.map((item) => (
              <Link
                key={item.label}
                className={`portal-side-item${isMainActive(item) ? ' is-active' : ''}`}
                to={item.to}
                title={item.label}
                aria-current={isMainActive(item) ? 'page' : undefined}
              >
                <Icon name={item.icon} />
                {!sideCollapsed ? <span className="portal-side-label">{item.label}</span> : null}
              </Link>
            ))}
            <span className="portal-side-sep" aria-hidden="true" />
            {portalNav.more.map((item) => (
              <Link
                key={`${item.label}-${item.to}`}
                className={`portal-side-item${isMoreActive(item) ? ' is-active' : ''}`}
                to={item.to}
                title={item.label}
              >
                <Icon name={item.icon} />
                {!sideCollapsed ? <span className="portal-side-label">{item.label}</span> : null}
              </Link>
            ))}
          </nav>
          <button
            className="portal-side-toggle"
            type="button"
            onClick={toggleSidebar}
            aria-label={sideCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Icon name={sideCollapsed ? 'chevronRight' : 'chevronLeft'} />
          </button>
        </aside>
      </>
    );
  }

  // ---------- Public website ----------
  return (
    <>
      <header className="nav-glass navbar-header">
        <div className="navbar-inner">
          <a className="navbar-brand" href="/">
            <img className="navbar-logo" src="/logo.png" alt="Arabic Institute" />
            <span className="navbar-brand-text">
              <span className="navbar-brand-ar">معهد اللغة العربية والشريعة الإسلامية</span>
              <span className="navbar-brand-en">Arabic Language Institute</span>
            </span>
          </a>

          <div className="navbar-right">
            <div className="navbar-desktop-links" aria-label="Primary navigation">
              {NAV_LINKS.map((link) => {
                const content = translate(link.key);
                const active = link.to === '/' ? pathname === '/' : pathname === link.to || pathname.startsWith(`${link.to}/`);
                return (
                  <Link
                    key={link.key}
                    className={`navbar-desktop-link${active ? ' is-active' : ''}`}
                    to={link.to}
                    aria-current={active ? 'page' : undefined}
                  >
                    {content}
                  </Link>
                );
              })}
            </div>

            <select
              className="navbar-language navbar-language--header"
              value={lang}
              onChange={(event) => setLang(event.target.value)}
              aria-label={translate('term.language')}
            >
              <option value="en">EN</option>
              <option value="ur">UR</option>
              <option value="ar">AR</option>
            </select>

            <button
              className="navbar-theme-toggle navbar-theme-toggle--icon"
              type="button"
              onClick={toggleTheme}
              aria-label={translate('term.darkMode')}
              title={theme === 'dark' ? translate('term.lightMode') : translate('term.darkMode')}
            >
              <svg
                className="navbar-theme-ico"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {theme === 'dark' ? THEME_ICONS.sun : THEME_ICONS.moon}
              </svg>
            </button>

            <div className="navbar-desktop-auth">
              {authContent}
            </div>

            <button
              ref={toggleRef}
              className="navbar-hamburger"
              type="button"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="public-nav-drawer"
              onClick={toggleMenu}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div className={`navbar-drawer${menuOpen ? ' is-open' : ''}`} aria-hidden={!menuOpen}>
        <button
          className="navbar-drawer-backdrop"
          type="button"
          aria-label="Close menu"
          tabIndex={menuOpen ? 0 : -1}
          onClick={handleDrawerClose}
        />
        <aside
          id="public-nav-drawer"
          ref={drawerRef}
          className="navbar-drawer-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
        >
          <div className="navbar-drawer-top">
            <a className="navbar-brand navbar-brand--drawer" href="/" onClick={handleDrawerClose}>
              <img className="navbar-logo" src="/logo.png" alt="Arabic Institute" />
              <span className="navbar-brand-text navbar-brand-text--drawer">
                <span className="navbar-brand-en">Arabic Language Institute</span>
              </span>
            </a>
            <button className="navbar-drawer-close" type="button" aria-label="Close menu" onClick={handleDrawerClose}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <nav className="navbar-drawer-nav" aria-label="Primary navigation">
            {NAV_LINKS.map((link) => {
              const content = translate(link.key);
              const active = link.to === '/' ? pathname === '/' : pathname === link.to || pathname.startsWith(`${link.to}/`);
              return (
                <Link
                  key={link.key}
                  className={`navbar-drawer-link${active ? ' is-active' : ''}`}
                  to={link.to}
                  aria-current={active ? 'page' : undefined}
                  onClick={handleDrawerClose}
                >
                  {content}
                </Link>
              );
            })}
          </nav>

          <div className="navbar-drawer-bottom">
            {drawerAuth}
            <div className="navbar-drawer-lang">
              <label className="navbar-drawer-lang-label" htmlFor="navbar-drawer-language">{translate('term.language')}</label>
              <select
                id="navbar-drawer-language"
                className="navbar-language navbar-language--drawer"
                value={lang}
                onChange={(event) => setLang(event.target.value)}
                aria-label={translate('term.language')}
              >
                <option value="en">English</option>
                <option value="ur">Urdu</option>
                <option value="ar">Arabic</option>
              </select>
            </div>
          </div>
        </aside>
      </div>

      <a
        className="whatsapp-float"
        href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.21 8.21 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.84-.2-.49-.4-.42-.56-.43h-.47c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.9 2.4 1.02 2.56c.12.17 1.75 2.67 4.25 3.74.59.26 1.06.41 1.42.52.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.23-.17-.48-.29z" />
        </svg>
      </a>
    </>
  );
};

export { Navbar };
