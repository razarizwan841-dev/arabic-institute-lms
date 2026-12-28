import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslate } from '../../hooks/useTranslate';
import './Footer.css';

const Footer = () => {
  const t = useTranslate();
  const lang = t.lang;
  const [openId, setOpenId] = useState('institute');
  const [currentYear] = useState(() => new Intl.NumberFormat(lang || 'en', { useGrouping: false }).format(new Date().getFullYear()));

  const toggle = (id) => {
    setOpenId((prev) => (prev === id ? '' : id));
  };

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className={`footer-col footer-accordion${openId === 'institute' ? ' is-open' : ''}`}>
          <button type="button" className="footer-accordion-trigger" aria-expanded={openId === 'institute'} aria-controls="footer-panel-institute" onClick={() => toggle('institute')}>
            <span className="footer-heading">{t('public.footer.institute')}</span>
            <svg className="footer-accordion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="footer-panel-institute" className="footer-accordion-panel">
            <div className="footer-accordion-content">
              <p className="footer-brand-name">{t('public.footer.brandName')}</p>
              <p className="footer-text">{t('public.footer.tagline')}</p>
            </div>
          </div>
        </div>

        <div className={`footer-col footer-accordion${openId === 'links' ? ' is-open' : ''}`}>
          <button type="button" className="footer-accordion-trigger" aria-expanded={openId === 'links'} aria-controls="footer-panel-links" onClick={() => toggle('links')}>
            <span className="footer-heading">{t('public.footer.quickLinks')}</span>
            <svg className="footer-accordion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="footer-panel-links" className="footer-accordion-panel">
            <div className="footer-accordion-content footer-links">
              <Link className="footer-link" to="/">{t('public.footer.home')}</Link>
              <Link className="footer-link" to="/about">{t('public.footer.about')}</Link>
              <Link className="footer-link" to="/courses">{t('public.footer.courses')}</Link>
              <Link className="footer-link" to="/sample-lectures">{t('public.footer.sampleLectures')}</Link>
              <Link className="footer-link" to="/contact">{t('public.footer.contactUs')}</Link>
              <Link className="footer-link" to="/admission">{t('public.footer.admission')}</Link>
            </div>
          </div>
        </div>

        <div className={`footer-col footer-accordion${openId === 'contact' ? ' is-open' : ''}`}>
          <button type="button" className="footer-accordion-trigger" aria-expanded={openId === 'contact'} aria-controls="footer-panel-contact" onClick={() => toggle('contact')}>
            <span className="footer-heading">{t('public.footer.contact')}</span>
            <svg className="footer-accordion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="footer-panel-contact" className="footer-accordion-panel">
            <div className="footer-accordion-content">
              <p className="footer-text">{t('public.footer.address')}</p>
              <a className="footer-link" href="tel:03702062229">{t('public.footer.phone')}</a>
              <a className="footer-link" href="mailto:institutearabicshariah@gmail.com">institutearabicshariah@gmail.com</a>
              <p className="footer-text">{t('public.footer.officeHours')}</p>
            </div>
          </div>
        </div>

        <div className={`footer-col footer-accordion${openId === 'follow' ? ' is-open' : ''}`}>
          <button type="button" className="footer-accordion-trigger" aria-expanded={openId === 'follow'} aria-controls="footer-panel-follow" onClick={() => toggle('follow')}>
            <span className="footer-heading">{t('public.footer.followUs')}</span>
            <svg className="footer-accordion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="footer-panel-follow" className="footer-accordion-panel">
            <div className="footer-accordion-content footer-social">
              <a className="footer-whatsapp" href="https://wa.me/923702062229" target="_blank" rel="noopener noreferrer">{t('public.footer.whatsapp')}</a>
              <a className="footer-facebook" href="https://www.facebook.com/profile.php?id=100063699626242" target="_blank" rel="noopener noreferrer">{t('public.footer.facebook')}</a>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <p className="footer-text">{t('public.footer.copyright', { year: currentYear })}</p>
      </div>
    </footer>
  );
};

export { Footer };
