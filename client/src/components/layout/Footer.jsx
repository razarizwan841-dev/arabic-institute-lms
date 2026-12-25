import { useState } from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';

const CURRENT_YEAR = new Date().getFullYear();

const Footer = () => {
  const [openId, setOpenId] = useState('institute');

  const toggle = (id) => {
    setOpenId((prev) => (prev === id ? '' : id));
  };

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className={`footer-col footer-accordion${openId === 'institute' ? ' is-open' : ''}`}>
          <button type="button" className="footer-accordion-trigger" aria-expanded={openId === 'institute'} aria-controls="footer-panel-institute" onClick={() => toggle('institute')}>
            <span className="footer-heading">Institute</span>
            <svg className="footer-accordion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="footer-panel-institute" className="footer-accordion-panel">
            <div className="footer-accordion-content">
              <p className="footer-brand-name">Arabic Language Institute</p>
              <p className="footer-text">Quran language, Sharia and Islamic studies with expert teachers.</p>
            </div>
          </div>
        </div>

        <div className={`footer-col footer-accordion${openId === 'links' ? ' is-open' : ''}`}>
          <button type="button" className="footer-accordion-trigger" aria-expanded={openId === 'links'} aria-controls="footer-panel-links" onClick={() => toggle('links')}>
            <span className="footer-heading">Quick links</span>
            <svg className="footer-accordion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="footer-panel-links" className="footer-accordion-panel">
            <div className="footer-accordion-content footer-links">
              <Link className="footer-link" to="/">Home</Link>
              <Link className="footer-link" to="/about">About Us</Link>
              <Link className="footer-link" to="/courses">Courses</Link>
              <Link className="footer-link" to="/sample-lectures">Sample Lectures</Link>
              <Link className="footer-link" to="/contact">Contact Us</Link>
              <Link className="footer-link" to="/admission">Admission</Link>
            </div>
          </div>
        </div>

        <div className={`footer-col footer-accordion${openId === 'contact' ? ' is-open' : ''}`}>
          <button type="button" className="footer-accordion-trigger" aria-expanded={openId === 'contact'} aria-controls="footer-panel-contact" onClick={() => toggle('contact')}>
            <span className="footer-heading">Contact</span>
            <svg className="footer-accordion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="footer-panel-contact" className="footer-accordion-panel">
            <div className="footer-accordion-content">
              <p className="footer-text">Zeenat Square, Liaquatabad, F.C. Area, Karachi, Pakistan</p>
              <a className="footer-link" href="tel:03702062229">Phone: 03702062229</a>
              <a className="footer-link" href="mailto:institutearabicshariah@gmail.com">institutearabicshariah@gmail.com</a>
              <p className="footer-text">Office hours: Mon-Sat 11 AM - 9 PM, Sunday closed</p>
            </div>
          </div>
        </div>

        <div className={`footer-col footer-accordion${openId === 'follow' ? ' is-open' : ''}`}>
          <button type="button" className="footer-accordion-trigger" aria-expanded={openId === 'follow'} aria-controls="footer-panel-follow" onClick={() => toggle('follow')}>
            <span className="footer-heading">Follow us</span>
            <svg className="footer-accordion-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="footer-panel-follow" className="footer-accordion-panel">
            <div className="footer-accordion-content footer-social">
              <a className="footer-whatsapp" href="https://wa.me/923702062229" target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a className="footer-facebook" href="https://www.facebook.com/profile.php?id=100063699626242" target="_blank" rel="noopener noreferrer">Facebook</a>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <p className="footer-text">© {CURRENT_YEAR} Arabic Language Institute. All rights reserved.</p>
      </div>
    </footer>
  );
};

export { Footer };
