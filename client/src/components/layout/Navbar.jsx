import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../common/Button';
import { NotificationBell } from '../notifications/NotificationBell';
import { AuthContext } from '../../context/AuthContext';
import { useLanguageContext } from '../../context/LanguageContext';
import { usePortalLanguageContext } from '../../context/PortalLanguageContext';
import { useThemeContext } from '../../context/ThemeContext';
import { useTranslate } from '../../hooks/useTranslate';
import { getPublicCourses } from '../../services/publicService';
import './Navbar.css';

const pickLang = (v, lang) => {
  if (v && typeof v === 'object') {
    const pick = (x) => (typeof x === 'string' ? x.trim() : (typeof x === 'number' ? x : ''));
    const primary = pick(v[lang]);
    if (primary !== '') return primary;
    const en = pick(v.en);
    if (en !== '') return en;
    const ur = pick(v.ur);
    if (ur !== '') return ur;
    const ar = pick(v.ar);
    if (ar !== '') return ar;
    return '';
  }
  return (typeof v === 'string' || typeof v === 'number') ? v : '';
};

const NAV_LINKS = [
  { key: 'menu.home', to: '/' },
  { key: 'menu.aboutUs', to: '/about' },
  { key: 'menu.courses', to: '/courses' },
  { key: 'menu.sampleLectures', to: '/sample-lectures' },
  { key: 'term.studentSuccess', to: '/student-success' },
  { key: 'term.contactUs', to: '/contact' },
  { key: 'action.admissionNow', to: '/admission' },
];

const ABOUT_SECTION_LINKS = [
  { id: 'founder', key: 'about.nav.founder' },
  { id: 'why', key: 'about.nav.why' },
  { id: 'method', key: 'about.nav.method' },
  { id: 'mission', key: 'about.nav.mission' },
  { id: 'students', key: 'about.nav.students' },
  { id: 'team', key: 'about.nav.team' },
];

// REVIEW: public brand names (short = header, full = drawer)
const PUBLIC_BRAND = {
  short: { en: 'Arabic Institute', ur: 'عربی انسٹی ٹیوٹ', ar: 'المعهد' },
  full: { en: 'Arabic Language Institute', ur: 'عربی لینگویج انسٹی ٹیوٹ', ar: 'معهد اللغة العربية' },
};

const LANG_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'ur', label: 'اردو' },
  { value: 'ar', label: 'العربية' },
];

const PORTAL_LANG_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'ur', label: 'اردو' },
  { value: 'ar', label: 'العربية' },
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
      { labelKey: 'portal.nav.dashboard', to: '/student', icon: 'dashboard' },
      { labelKey: 'portal.nav.attendance', to: '/student/attendance', icon: 'classes' },
      { labelKey: 'portal.nav.assignments', to: '/student/assignments', icon: 'assignments' },
      { labelKey: 'portal.nav.recordings', to: '/student/lectures', icon: 'recordings' },
    ],
    more: [
      { labelKey: 'portal.nav.fees', to: '/student/fees', icon: 'fees' },
      { labelKey: 'portal.nav.leaves', to: '/student/leaves', icon: 'leaves' },
      { labelKey: 'portal.nav.books', to: '/student/books', icon: 'books' },
    ],
  },
  teacher: {
    root: '/teacher',
    main: [
      { labelKey: 'portal.nav.dashboard', to: '/teacher', icon: 'dashboard' },
      { labelKey: 'portal.nav.attendance', to: '/teacher/my-attendance', icon: 'classes' },
      { labelKey: 'portal.nav.assignments', to: '/teacher/assignments', icon: 'assignments' },
      { labelKey: 'portal.nav.batches', to: '/teacher/batches', icon: 'batches' },
    ],
    more: [
      { labelKey: 'portal.nav.classAttendance', to: '/teacher/attendance', icon: 'attendance' },
      { labelKey: 'portal.nav.salary', to: '/teacher/salary', icon: 'payroll' },
      { labelKey: 'portal.nav.books', to: '/teacher/books', icon: 'books' },
      { labelKey: 'portal.nav.leaves', to: '/teacher/leaves', icon: 'leaves' },
      { labelKey: 'portal.nav.recordings', to: '/teacher/recordings', icon: 'recordings' },
      { labelKey: 'portal.nav.sendNotification', to: '/teacher/notify', icon: 'notify' },
    ],
  },
  admin: {
    root: '/admin',
    main: [
      { labelKey: 'portal.nav.dashboard', to: '/admin', icon: 'dashboard' },
      { labelKey: 'portal.nav.payments', to: '/admin/payments', icon: 'fees' },
      { labelKey: 'portal.nav.students', to: '/admin/students', icon: 'students' },
      { labelKey: 'portal.nav.teachers', to: '/admin/teachers', icon: 'staff' },
    ],
    more: [
      { labelKey: 'portal.nav.batches', to: '/admin/batches', icon: 'batches' },
      { labelKey: 'portal.nav.notifications', to: '/admin/notifications', icon: 'notify' },
      { labelKey: 'portal.nav.upcomingBatches', to: '/admin/upcoming-batches', icon: 'batches' },
      { labelKey: 'portal.nav.teamMembers', to: '/admin/team-members', icon: 'team' },
      { labelKey: 'portal.nav.books', to: '/admin/books', icon: 'books' },
      { labelKey: 'portal.nav.reviews', to: '/admin/reviews', icon: 'reviews' },
      { labelKey: 'portal.nav.leaves', to: '/admin/leaves', icon: 'leaves' },
      { labelKey: 'portal.nav.attendance', to: '/admin/attendance', icon: 'attendance' },
      { labelKey: 'portal.nav.recordings', to: '/admin/recordings', icon: 'recordings' },
      { labelKey: 'portal.nav.contact', to: '/admin/contact-messages', icon: 'contact' },
      { labelKey: 'portal.nav.inquiries', to: '/admin/admission-inquiries', icon: 'inquiries' },
      { labelKey: 'portal.nav.settings', to: '/admin/settings', icon: 'settings' },
    ],
  },
  founder: {
    root: '/founder',
    main: [
      { labelKey: 'portal.nav.dashboard', to: '/founder', icon: 'dashboard' },
      { labelKey: 'portal.nav.payroll', to: '/founder/payroll', icon: 'payroll' },
      { labelKey: 'portal.nav.staff', to: '/founder/admins', icon: 'staff' },
      { labelKey: 'portal.nav.payments', to: '/admin/payments', icon: 'fees' },
    ],
    more: [
      { labelKey: 'portal.nav.settings', to: '/admin/settings', icon: 'settings' },
      { labelKey: 'portal.nav.students', to: '/admin/students', icon: 'students' },
      { labelKey: 'portal.nav.leaves', to: '/admin/leaves', icon: 'leaves' },
      { labelKey: 'portal.nav.attendance', to: '/admin/attendance', icon: 'attendance' },
      { labelKey: 'portal.nav.batches', to: '/admin/batches', icon: 'batches' },
      { labelKey: 'portal.nav.books', to: '/admin/books', icon: 'books' },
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


const getFocusable = (root) => {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true');
};

const Navbar = () => {
  const publicLangCtx = useLanguageContext();
  const portalLangCtx = usePortalLanguageContext();
  const { theme, toggleTheme } = useThemeContext();
  const translate = useTranslate();
  const { user, loading, logout } = useContext(AuthContext) || {};
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [aboutHash, setAboutHash] = useState(() => (typeof window !== 'undefined' ? window.location.hash.replace('#', '') : ''));
  const aboutRef = useRef(null);
  const [coursesOpen, setCoursesOpen] = useState(false);
  const [courseLevels, setCourseLevels] = useState([]);
  const coursesRef = useRef(null);
  const coursesCloseTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await getPublicCourses();
        const courses = Array.isArray(res?.data) ? res.data : [];
        const seen = new Set();
        const levels = [];
        courses.forEach((course) => {
          const ln = course?.levelNumber ?? course?.level?.number ?? course?.level?.levelNumber ?? course?.selectedLevel;
          let key = 'other';
          if (typeof ln === 'number' || (typeof ln === 'string' && String(ln).trim() !== '')) {
            key = `n-${String(ln).trim()}`;
          } else {
            const name = pickLang(course?.levelName, 'en') || pickLang(course?.level?.name, 'en') || pickLang(course?.level?.title, 'en');
            if (name && typeof name === 'string') {
              key = `name-${String(name).toLowerCase().trim()}`;
            } else if (course?.level && typeof course.level === 'object' && !Array.isArray(course.level)) {
              const picked = pickLang(course.level, 'en');
              if (picked && typeof picked === 'string' && !/^-?\d+(\.\d+)?$/.test(picked.trim())) key = `name-${picked.toLowerCase().trim()}`;
            } else if (typeof course?.level === 'string' && course.level.trim() && !/^-?\d+(\.\d+)?$/.test(course.level.trim())) {
              key = `name-${course.level.trim().toLowerCase()}`;
            }
          }
          if (seen.has(key)) return;
          seen.add(key);
          const nameObj = course?.levelName ?? course?.level?.name ?? course?.level?.title;
          let labelObj = null;
          if (nameObj && typeof nameObj === 'object') labelObj = nameObj;
          else if (course?.level && typeof course.level === 'object' && !Array.isArray(course.level)) {
            const picked = pickLang(course.level, 'en');
            if (picked && typeof picked === 'string' && !/^-?\d+(\.\d+)?$/.test(picked.trim())) labelObj = course.level;
          }
          const nameStr = (typeof nameObj === 'string' && nameObj.trim()) ? nameObj.trim()
            : (typeof course?.level === 'string' && course.level.trim() && !/^-?\d+(\.\d+)?$/.test(course.level.trim()) ? course.level.trim() : '');
          const num = (typeof ln === 'number' || (typeof ln === 'string' && String(ln).trim() !== '')) ? ln : null;
          levels.push({ key, labelObj, labelStr: nameStr, num });
        });
        if (!cancelled) setCourseLevels(levels);
      } catch {
        if (!cancelled) setCourseLevels([]);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);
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

  const activeLangCtx = isPortal ? (portalLangCtx || publicLangCtx) : publicLangCtx;
  const lang = activeLangCtx?.lang || 'en';
  const setLang = activeLangCtx?.setLang || (() => {});
  const publicBrandShort = PUBLIC_BRAND.short[publicLangCtx?.lang || 'en'] || PUBLIC_BRAND.short.en;
  const publicBrandFull = PUBLIC_BRAND.full[publicLangCtx?.lang || 'en'] || PUBLIC_BRAND.full.en;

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

  // Close drawer / menus when route changes (render-time adjustment, no effect setState)
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (menuOpen) setMenuOpen(false);
    if (aboutOpen) setAboutOpen(false);
    if (coursesOpen) setCoursesOpen(false);
    const nextHash = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
    if (nextHash !== aboutHash) setAboutHash(nextHash);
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

  useEffect(() => {
    const syncHash = () => setAboutHash(window.location.hash.replace('#', ''));
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('about:section', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('about:section', syncHash);
    };
  }, []);

  useEffect(() => {
    if (!aboutOpen) return undefined;
    const onDocMouseDown = (e) => {
      if (aboutRef.current && !aboutRef.current.contains(e.target)) setAboutOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setAboutOpen(false);
        const btn = aboutRef.current?.querySelector('.navbar-about-trigger');
        if (btn) btn.focus();
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [aboutOpen]);

  useEffect(() => {
    if (!coursesOpen) return undefined;
    const onDocMouseDown = (e) => {
      if (coursesRef.current && !coursesRef.current.contains(e.target)) setCoursesOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setCoursesOpen(false);
        const btn = coursesRef.current?.querySelector('.navbar-courses-trigger');
        if (btn) btn.focus();
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [coursesOpen]);

  useEffect(() => () => {
    if (coursesCloseTimerRef.current) window.clearTimeout(coursesCloseTimerRef.current);
  }, []);

  // Hide public side icons while drawer is open
  useEffect(() => {
    if (isPortal) return undefined;
    document.body.classList.toggle('public-drawer-open', menuOpen);
    return () => document.body.classList.remove('public-drawer-open');
  }, [menuOpen, isPortal]);



  const handleDrawerClose = () => {
    setMenuOpen(false);
    if (toggleRef.current) toggleRef.current.focus();
  };

  const scrollToAboutSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
    try {
      window.history.replaceState(null, '', `#${id}`);
      window.dispatchEvent(new Event('about:section'));
    } catch {
      // ignore
    }
    setAboutHash(id);
  };

  const openCoursesMenu = () => {
    if (coursesCloseTimerRef.current) {
      window.clearTimeout(coursesCloseTimerRef.current);
      coursesCloseTimerRef.current = null;
    }
    setCoursesOpen(true);
  };

  const scheduleCloseCoursesMenu = () => {
    if (coursesCloseTimerRef.current) window.clearTimeout(coursesCloseTimerRef.current);
    coursesCloseTimerRef.current = window.setTimeout(() => {
      setCoursesOpen(false);
      coursesCloseTimerRef.current = null;
    }, 180);
  };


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
              <Link className="portal-brand" to={portalNav.root} aria-label={translate('portal.nav.dashboard')}>
                <img className="navbar-logo" src="/logo.png" alt="" />
                <span className="portal-title">{translate('portal.nav.dashboard')}</span>
              </Link>
            ) : (
              <button
                className="portal-back"
                type="button"
                onClick={handleBack}
                aria-label={translate('action.goBack')}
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
                aria-label={translate('public.nav.toggleTheme')}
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
                aria-label={translate('action.logout')}
                title={translate('action.logout')}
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

        <nav className="portal-bottom" aria-label={translate('public.nav.portalNavigation')}>
          {portalNav.main.map((item) => {
            const label = translate(item.labelKey);
            return (
              <Link
                key={item.labelKey}
                className={`portal-bottom-item${isMainActive(item) ? ' is-active' : ''}`}
                to={item.to}
                aria-current={isMainActive(item) ? 'page' : undefined}
              >
                <Icon name={item.icon} />
                <span className="portal-bottom-label">{label}</span>
              </Link>
            );
          })}
          <button
            className={`portal-bottom-item${moreSectionActive ? ' is-active' : ''}`}
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
          >
            <Icon name="more" />
            <span className="portal-bottom-label">{translate('portal.nav.more')}</span>
          </button>
        </nav>

        {moreOpen ? (
          <div className="portal-more" role="dialog" aria-modal="true" aria-label={translate('portal.nav.more')}>
            <button
              className="portal-more-backdrop"
              type="button"
              aria-label={translate('action.close')}
              onClick={() => setMoreOpen(false)}
            />
            <div className="portal-more-sheet">
              <p className="portal-more-title">{translate('portal.nav.more')}</p>
              {portalNav.more.map((item) => {
                const label = translate(item.labelKey);
                return (
                  <Link
                    key={`${item.labelKey}-${item.to}`}
                    className={`portal-more-item${isMoreActive(item) ? ' is-active' : ''}`}
                    to={item.to}
                    onClick={() => setMoreOpen(false)}
                  >
                    <Icon name={item.icon} />
                    <span>{label}</span>
                  </Link>
                );
              })}

              <div className="portal-more-lang" aria-label={translate('portal.language.label')}>
                <p className="portal-more-lang-label">{translate('portal.language.label')}</p>
                <div className="portal-more-lang-row portal-more-lang-row--grid">
                  {PORTAL_LANG_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`portal-more-lang-btn${lang === opt.value ? ' is-active' : ''}`}
                      onClick={() => setLang(opt.value)}
                      aria-pressed={lang === opt.value}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <aside className={`portal-side${sideCollapsed ? ' is-collapsed' : ''}`} aria-label={translate('public.nav.portalSidebar')}>
          <div className="portal-side-brand">
            <img className="navbar-logo" src="/logo.png" alt="" />
            {!sideCollapsed ? <span className="portal-side-name">{PUBLIC_BRAND.short[lang] || PUBLIC_BRAND.short.en}</span> : null}
          </div>
          <nav className="portal-side-nav">
            {portalNav.main.map((item) => {
              const label = translate(item.labelKey);
              return (
                <Link
                  key={item.labelKey}
                  className={`portal-side-item${isMainActive(item) ? ' is-active' : ''}`}
                  to={item.to}
                  title={label}
                  aria-current={isMainActive(item) ? 'page' : undefined}
                >
                  <Icon name={item.icon} />
                  {!sideCollapsed ? <span className="portal-side-label">{label}</span> : null}
                </Link>
              );
            })}
            <span className="portal-side-sep" aria-hidden="true" />
            {portalNav.more.map((item) => {
              const label = translate(item.labelKey);
              return (
                <Link
                  key={`${item.labelKey}-${item.to}`}
                  className={`portal-side-item${isMoreActive(item) ? ' is-active' : ''}`}
                  to={item.to}
                  title={label}
                >
                  <Icon name={item.icon} />
                  {!sideCollapsed ? <span className="portal-side-label">{label}</span> : null}
                </Link>
              );
            })}
          </nav>
          <button
            className="portal-side-toggle"
            type="button"
            onClick={toggleSidebar}
            aria-label={sideCollapsed ? translate('public.nav.expandSidebar') : translate('public.nav.collapseSidebar')}
          >
            <Icon name={sideCollapsed ? 'chevronRight' : 'chevronLeft'} />
          </button>
        </aside>
      </>
    );
  }

  // ---------- Public website ----------
  const desktopAuth = loading ? (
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

  return (
    <>
      <header className="nav-glass navbar-header">
        <div className="navbar-inner navbar-inner--top">
          <a className="navbar-brand" href="/">
            <img className="navbar-logo" src="/logo.png" alt={publicBrandShort} />
            <span className="navbar-brand-name">{publicBrandShort}</span>
          </a>

          <div className="navbar-right">
            <label className="navbar-lang-wrap navbar-lang-wrap--mobile">
              <span className="navbar-sr-only">{translate('term.language')}</span>
              <select
                className="navbar-language navbar-language--header"
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value);
                  setMenuOpen(false);
                }}
                aria-label={translate('term.language')}
              >
                {LANG_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>

            <div className="navbar-desktop-controls">
              <label className="navbar-lang-wrap">
                <span className="navbar-sr-only">{translate('term.language')}</span>
                <select
                  className="navbar-language navbar-language--header"
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  aria-label={translate('term.language')}
                >
                  {LANG_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </label>

              <button
                className="navbar-theme-toggle navbar-theme-toggle--icon"
                type="button"
                onClick={toggleTheme}
                aria-label={translate('public.nav.toggleTheme')}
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
                {desktopAuth}
              </div>
            </div>

            <button
              ref={toggleRef}
              className="navbar-hamburger"
              type="button"
              aria-label={translate('public.nav.openMenu')}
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

        <div className="navbar-inner navbar-inner--nav">
          <nav className="navbar-desktop-links" aria-label={translate('public.nav.primaryNavigation')}>
            {NAV_LINKS.map((link) => {
              const content = translate(link.key);
              const active = link.to === '/' ? pathname === '/' : pathname === link.to || pathname.startsWith(`${link.to}/`);
              if (link.to === '/about') {
                const onAbout = pathname === '/about' || pathname.startsWith('/about/');
                return (
                  <div
                    key={link.key}
                    className={`navbar-about${aboutOpen ? ' is-open' : ''}`}
                    ref={aboutRef}
                    onMouseEnter={() => setAboutOpen(true)}
                    onMouseLeave={() => setAboutOpen(false)}
                  >
                    <Link
                      to="/about"
                      className={`navbar-desktop-link navbar-about-trigger${active ? ' is-active' : ''}`}
                      aria-haspopup="menu"
                      aria-expanded={aboutOpen}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setAboutOpen(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setAboutOpen(true);
                          requestAnimationFrame(() => {
                            const first = aboutRef.current?.querySelector('[role="menuitem"]');
                            if (first) first.focus();
                          });
                        }
                        if (e.key === 'Escape') {
                          setAboutOpen(false);
                        }
                      }}
                    >
                      <span>{content}</span>
                      <svg className="navbar-about-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </Link>

                    <div className="navbar-about-menu" role="menu" aria-label={content}>
                      {ABOUT_SECTION_LINKS.map((s) => (
                        <Link
                          key={s.id}
                          role="menuitem"
                          className={`navbar-about-item${onAbout && (aboutHash === s.id || (!aboutHash && s.id === 'founder')) ? ' is-active' : ''}`}
                          to={`/about#${s.id}`}
                          onClick={(e) => { setAboutOpen(false); if (pathname === '/about') { e.preventDefault(); scrollToAboutSection(s.id); } }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') { setAboutOpen(false); aboutRef.current?.querySelector('.navbar-about-trigger')?.focus(); }
                            if (e.key === 'ArrowDown') { e.preventDefault(); e.currentTarget.nextElementSibling?.focus?.(); }
                            if (e.key === 'ArrowUp') { e.preventDefault(); const prev = e.currentTarget.previousElementSibling; if (prev) prev.focus(); else aboutRef.current?.querySelector('.navbar-about-trigger')?.focus(); }
                          }}
                        >
                          {translate(s.key)}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              }
              if (link.to === '/courses') {
                const onCourses = pathname === '/courses' || pathname.startsWith('/courses/');
                const courseMenuItems = courseLevels.map((lv) => {
                  const label = lv.labelObj
                    ? (pickLang(lv.labelObj, lang) || lv.labelStr)
                    : (lv.labelStr || (lv.num !== null && lv.num !== undefined && lv.num !== ''
                      ? translate('public.courses.level', { level: new Intl.NumberFormat(lang || 'en').format(Number(lv.num)) })
                      : translate('public.courses.levelOther')));
                  return { key: lv.key, label, hash: `course-level-${lv.key}`, kind: 'level' };
                });
                const showCoursesMenu = courseMenuItems.length > 1;
                if (!showCoursesMenu) {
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
                }
                const scrollToCoursesHash = (hash) => {
                  const el = document.getElementById(hash);
                  if (!el) return;
                  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  const isDesktop = window.innerWidth >= 1024;
                  const headerH = isDesktop ? 112 : 60;
                  const chipsH = 56;
                  const top = el.getBoundingClientRect().top + window.scrollY - (headerH + chipsH + 12);
                  window.scrollTo({ top: Math.max(top, 0), behavior: reduce ? 'auto' : 'smooth' });
                };
                return (
                  <div
                    key={link.key}
                    className={`navbar-courses${coursesOpen ? ' is-open' : ''}`}
                    ref={coursesRef}
                    onMouseEnter={openCoursesMenu}
                    onMouseLeave={scheduleCloseCoursesMenu}
                    onFocus={openCoursesMenu}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget)) scheduleCloseCoursesMenu();
                    }}
                  >
                    <Link
                      to="/courses"
                      className={`navbar-desktop-link navbar-courses-trigger${active ? ' is-active' : ''}`}
                      aria-haspopup="menu"
                      aria-expanded={coursesOpen}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setCoursesOpen(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          openCoursesMenu();
                          requestAnimationFrame(() => {
                            const first = coursesRef.current?.querySelector('[role="menuitem"]');
                            if (first) first.focus();
                          });
                        }
                        if (e.key === 'Escape') {
                          setCoursesOpen(false);
                        }
                      }}
                    >
                      <span>{content}</span>
                      <svg className="navbar-about-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </Link>

                    <div className="navbar-courses-menu" role="menu" aria-label={content}>
                      {courseMenuItems.map((item) => (
                        <Link
                          key={item.key}
                          role="menuitem"
                          className="navbar-courses-item"
                          to={`/courses#${item.hash}`}
                          onClick={(e) => {
                            setCoursesOpen(false);
                            if (onCourses) {
                              e.preventDefault();
                              scrollToCoursesHash(item.hash);
                              try { window.history.replaceState(null, '', `#${item.hash}`); } catch { /* ignore */ }
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') { setCoursesOpen(false); coursesRef.current?.querySelector('.navbar-courses-trigger')?.focus(); }
                            if (e.key === 'ArrowDown') { e.preventDefault(); e.currentTarget.nextElementSibling?.focus?.(); }
                            if (e.key === 'ArrowUp') { e.preventDefault(); const prev = e.currentTarget.previousElementSibling; if (prev) prev.focus(); else coursesRef.current?.querySelector('.navbar-courses-trigger')?.focus(); }
                          }}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              }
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
          </nav>
        </div>
      </header>

      <div className={`navbar-drawer${menuOpen ? ' is-open' : ''}`} aria-hidden={!menuOpen}>
        <button
          className="navbar-drawer-backdrop"
          type="button"
          aria-label={translate('public.nav.closeMenu')}
          tabIndex={menuOpen ? 0 : -1}
          onClick={handleDrawerClose}
        />
        <aside
          id="public-nav-drawer"
          ref={drawerRef}
          className="navbar-drawer-panel"
          role="dialog"
          aria-modal="true"
          aria-label={translate('public.nav.siteMenu')}
        >
          <div className="navbar-drawer-top">
            <a className="navbar-brand navbar-brand--drawer" href="/" onClick={handleDrawerClose}>
              <img className="navbar-logo" src="/logo.png" alt={publicBrandFull} />
              <span className="navbar-brand-name navbar-brand-name--drawer">{publicBrandFull}</span>
            </a>
            <button className="navbar-drawer-close" type="button" aria-label={translate('public.nav.closeMenu')} onClick={handleDrawerClose}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <div className="navbar-drawer-controls">
            <button
              className="navbar-drawer-theme-row"
              type="button"
              onClick={toggleTheme}
              aria-label={translate('public.nav.toggleTheme')}
            >
              <span className="navbar-drawer-theme-label">
                {theme === 'dark' ? translate('term.lightMode') : translate('term.darkMode')}
              </span>
              <span className="navbar-drawer-theme-icon" aria-hidden="true">
                <svg
                  className="navbar-theme-ico"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {theme === 'dark' ? THEME_ICONS.sun : THEME_ICONS.moon}
                </svg>
              </span>
            </button>
          </div>

          <nav className="navbar-drawer-nav" aria-label={translate('public.nav.primaryNavigation')}>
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
          </div>
        </aside>
      </div>

    </>
  );
};

export { Navbar };