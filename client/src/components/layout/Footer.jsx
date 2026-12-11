import './Footer.css';
import { Link } from 'react-router-dom';

const CURRENT_YEAR = new Date().getFullYear();

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-col">
          <h3 className="footer-heading">Arabic Language Institute</h3>
          <p className="footer-text">Quran language, Sharia and Islamic studies with expert teachers.</p>
          <Link className="footer-link" to="/courses">
            Courses
          </Link>
        </div>
        <div className="footer-col">
          <h3 className="footer-heading">Contact</h3>
          <Link className="footer-link" to="/contact">
            Contact Us
          </Link>
          <p className="footer-text">Address: Zeenat Square, Liaquatabad, F.C. Area, Karachi, Pakistan</p>
          <p className="footer-text">Phone: 03702062229</p>
          <p className="footer-text">Email: institutearabicshariah@gmail.com</p>
          <p className="footer-text">Office hours: Mon-Sat 11 AM - 9 PM, Sunday closed</p>
        </div>
        <div className="footer-col">
          <h3 className="footer-heading">Follow us</h3>
          <a
            className="footer-whatsapp"
            href="https://wa.me/923702062229"
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          <a
            className="footer-facebook"
            href="https://www.facebook.com/profile.php?id=100063699626242"
            target="_blank"
            rel="noopener noreferrer"
          >
            Facebook
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <p className="footer-text">© {CURRENT_YEAR} Arabic Language Institute. All rights reserved.</p>
      </div>
    </footer>
  );
};

export { Footer };
