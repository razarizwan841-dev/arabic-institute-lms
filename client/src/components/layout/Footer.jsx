import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslate } from '../../hooks/useTranslate';
import { PUBLIC_LINKS } from '../../config/publicLinks';
import './Footer.css';

const FooterSection = ({ title, defaultOpen = false, forceOpen = false, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  const isOpen = forceOpen || open;

  const handleToggle = (e) => {
    if (forceOpen) return;
    setOpen(e.currentTarget.open);
  };

  const handleSummaryClick = (e) => {
    if (forceOpen) e.preventDefault();
  };

  return (
    <details className="footer-section" open={isOpen} onToggle={handleToggle}>
      <summary className="footer-summary" onClick={handleSummaryClick}>
        <span className="footer-heading">{title}</span>
        <svg className="footer-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="footer-content">
        {children}
      </div>
    </details>
  );
};

const Footer = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [forceOpen, setForceOpen] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(min-width: 768px)').matches;
  });
  const [currentYear] = useState(() =>
    new Intl.NumberFormat(lang || 'en', { useGrouping: false }).format(new Date().getFullYear())
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e) => setForceOpen(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <footer className="footer">
      <div className="footer-inner">
        <FooterSection title={t('public.footer.institute')} defaultOpen forceOpen={forceOpen}>
          <div className="footer-brand">
            <img className="footer-brand-logo" src="/logo.png" alt="" />
            <p className="footer-brand-name">{t('public.footer.brandName')}</p>
          </div>
          <p className="footer-text">{t('public.footer.tagline')}</p>
        </FooterSection>

        <FooterSection title={t('public.footer.quickLinks')} forceOpen={forceOpen}>
          <nav className="footer-links" aria-label={t('public.footer.quickLinks')}>
            <Link className="footer-link" to="/">{t('public.footer.home')}</Link>
            <Link className="footer-link" to="/about">{t('public.footer.about')}</Link>
            <Link className="footer-link" to="/courses">{t('public.footer.courses')}</Link>
            <Link className="footer-link" to="/sample-lectures">{t('public.footer.sampleLectures')}</Link>
            <Link className="footer-link" to="/contact">{t('public.footer.contactUs')}</Link>
            <Link className="footer-link" to="/admission">{t('public.footer.admission')}</Link>
          </nav>
        </FooterSection>

        <FooterSection title={t('public.footer.contact')} forceOpen={forceOpen}>
          <p className="footer-text footer-contact-line">{t('public.footer.address')}</p>
          <a className="footer-link footer-contact-line" href={PUBLIC_LINKS.phoneTel}>{t('public.footer.phone')}</a>
          <a className="footer-link footer-contact-line" href="mailto:institutearabicshariah@gmail.com">institutearabicshariah@gmail.com</a>
          <p className="footer-text footer-contact-line">{t('public.footer.officeHours')}</p>
        </FooterSection>

        <FooterSection title={t('public.footer.followUs')} forceOpen={forceOpen}>
          <div className="footer-social">
            <a className="footer-social-btn footer-social-btn--whatsapp" href={PUBLIC_LINKS.whatsappUrl} target="_blank" rel="noopener noreferrer">{t('public.footer.whatsapp')}</a>
            {PUBLIC_LINKS.facebookUrl ? (
              <a className="footer-social-btn footer-social-btn--facebook" href={PUBLIC_LINKS.facebookUrl} target="_blank" rel="noopener noreferrer">{t('public.footer.facebook')}</a>
            ) : null}
          </div>
        </FooterSection>
      </div>

      <div className="footer-bottom">
        <p className="footer-copy">{t('public.footer.copyright', { year: currentYear })}</p>
      </div>
    </footer>
  );
};

export { Footer };
