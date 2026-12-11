import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { useTranslate } from '../../hooks/useTranslate';
import './Home.css';

const Home = () => {
  const navigate = useNavigate();
  const translate = useTranslate();

  return (
    <>
      <section className="home-hero">
        <h1 className="home-hero-title">Learn the Quran with expert teachers</h1>
        <p className="home-hero-subtitle">
          Structured batches, live classes and personal progress tracking for every student.
        </p>
        <div className="home-hero-actions">
          <Button variant="primary" onClick={() => navigate('/admission')}>{translate('action.admissionNow')}</Button>
        </div>
      </section>

      <section className="home-why">
        <h2 className="home-why-title">Why us</h2>
        <div className="home-why-grid">
          <div className="glass-card home-why-card">
            <h3>Expert teachers</h3>
            <p>Certified Quran teachers with years of experience.</p>
          </div>
          <div className="glass-card home-why-card">
            <h3>Small batches</h3>
            <p>Personal attention in small group batches.</p>
          </div>
          <div className="glass-card home-why-card">
            <h3>Daily progress</h3>
            <p>Structured syllabus with regular student tracking.</p>
          </div>
        </div>
      </section>
    </>
  );
};

export { Home };
