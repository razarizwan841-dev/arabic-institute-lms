import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import '../styles/aurora-glass.css';
import './PublicLayout.css';

// STEP NAV-DASH – portal prefixes (Navbar.jsx ke PORTAL_PREFIXES jaise)
const PORTAL_PREFIXES = ['/student', '/teacher', '/admin', '/founder'];

const isPortalPath = (pathname) =>
  PORTAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

const PublicLayout = () => {
  const { pathname } = useLocation();
  // STEP NAV-DASH – footer sirf public pages par; portal pages par nahi
  const showFooter = !isPortalPath(pathname);

  return (
    <div className="public-shell">
      <Navbar />
      <main className="public-main">
        <Outlet />
      </main>
      {showFooter ? <Footer /> : null}
    </div>
  );
};

export { PublicLayout };
