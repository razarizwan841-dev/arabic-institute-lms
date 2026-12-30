import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { SideActions } from '../components/layout/SideActions';
import { useLanguageContext } from '../context/LanguageContext';
import { PortalLanguageContextProvider, usePortalLanguageContext } from '../context/PortalLanguageContext';
import '../styles/aurora-glass.css';
import './PublicLayout.css';

// STEP NAV-DASH ? portal prefixes (Navbar.jsx ke PORTAL_PREFIXES jaise)
const PORTAL_PREFIXES = ['/student', '/teacher', '/admin', '/founder'];

const isPortalPath = (pathname) =>
  PORTAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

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
  // STEP NAV-DASH ? footer sirf public pages par; portal pages par nahi
  const showFooter = !isPortal;
  const showSideActions = !isPortal;

  return (
    <div className={`public-shell${isPortal ? ' is-portal' : ''}`}>
      <DirectionManager isPortal={isPortal} />
      <Navbar />
      <main className="public-main">
        <Outlet />
      </main>
      {showFooter ? <Footer /> : null}
      {showSideActions ? <SideActions /> : null}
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
