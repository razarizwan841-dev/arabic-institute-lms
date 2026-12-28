import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { useLanguageContext } from '../context/LanguageContext';
import { PortalLanguageContextProvider, usePortalLanguageContext } from '../context/PortalLanguageContext';
import { useTranslate } from '../hooks/useTranslate';
import '../styles/aurora-glass.css';
import './PublicLayout.css';

// STEP NAV-DASH ? portal prefixes (Navbar.jsx ke PORTAL_PREFIXES jaise)
const PORTAL_PREFIXES = ['/student', '/teacher', '/admin', '/founder'];

const isPortalPath = (pathname) =>
  PORTAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

const WHATSAPP_NUMBER = '923702062229';

const DirectionManager = ({ isPortal }) => {
  const publicLang = useLanguageContext()?.lang || 'en';
  const portalLang = usePortalLanguageContext()?.lang || 'en';
  const lang = isPortal ? portalLang : publicLang;
  const isRtl = lang === 'ur' || lang === 'ar';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }, [lang, isRtl]);

  return null;
};

const LayoutContent = ({ isPortal }) => {
  const t = useTranslate();
  const [showAdmissionHint, setShowAdmissionHint] = useState(() => {
    try {
      if (window.localStorage.getItem('lms.admissionHintSeen') === '1') return false;
      window.localStorage.setItem('lms.admissionHintSeen', '1');
      return true;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!showAdmissionHint) return undefined;
    const timer = setTimeout(() => setShowAdmissionHint(false), 3500);
    return () => clearTimeout(timer);
  }, [showAdmissionHint]);

  // STEP NAV-DASH ? footer sirf public pages par; portal pages par nahi
  const showFooter = !isPortal;
  const showSideActions = !isPortal;
  const whatsappMessage = t('public.layout.whatsappMessage');

  return (
    <div className={`public-shell${isPortal ? ' is-portal' : ''}`}>
      <DirectionManager isPortal={isPortal} />
      <Navbar />
      <main className="public-main">
        <Outlet />
      </main>
      {showFooter ? <Footer /> : null}
      {showSideActions ? (
        <div className="public-side-actions" aria-label={t('public.layout.quickActions')}>
          <Link className={`public-side-action public-side-action--admission${showAdmissionHint ? ' is-hint' : ''}`} to="/admission" aria-label={t('public.layout.admission')}>
            <span className="public-side-action-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </span>
            <span className="public-side-action-label">{t('public.layout.admission')}</span>
          </Link>
          <a className="public-side-action public-side-action--call" href="tel:03702062229" aria-label={t('public.layout.call')}>
            <span className="public-side-action-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12.81 19.79 19.79 0 0 1 1.08 4.16 2 2 0 0 1 3.06 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L7.09 10a16 16 0 0 0 6.91 6.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 17.92z" />
              </svg>
            </span>
          </a>
          <a
            className="public-side-action public-side-action--wa"
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappMessage)}`}
            target="_blank"
            rel="noreferrer"
            aria-label={t('public.layout.whatsapp')}
          >
            <span className="public-side-action-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.21 8.21 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.84-.2-.49-.4-.42-.56-.43h-.47c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.9 2.4 1.02 2.56c.12.17 1.75 2.67 4.25 3.74.59.26 1.06.41 1.42.52.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.23-.17-.48-.29z" />
              </svg>
            </span>
          </a>
        </div>
      ) : null}
    </div>
  );
};

const PublicLayout = () => {
  const { pathname } = useLocation();
  const isPortal = isPortalPath(pathname);

  if (isPortal) {
    return (
      <PortalLanguageContextProvider>
        <LayoutContent isPortal />
      </PortalLanguageContextProvider>
    );
  }

  return <LayoutContent isPortal={false} />;
};

export { PublicLayout };
