import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { useTranslate } from '../../hooks/useTranslate';
import './Home.css';

const COURSE_LEVELS = [
  { title: 'Beginner', desc: 'Quran reading basics, Arabic letters, and daily practice.' },
  { title: 'Intermediate', desc: 'Grammar, vocabulary, and guided Quran understanding.' },
  { title: 'Advanced', desc: 'Deeper Arabic study with structured lessons and revision.' },
  { title: 'Special Program', desc: 'Focused track for selected students and goals.' },
];

const WHY_ITEMS = [
  {
    title: 'Expert teachers',
    desc: 'Qualified teachers with clear guidance and regular feedback.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="3.2" />
        <path d="M5 19c.8-3 3.4-4.8 7-4.8s6.2 1.8 7 4.8" />
      </svg>
    ),
  },
  {
    title: 'Online live classes',
    desc: 'Join classes from home with a simple, stable learning routine.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="5" width="14" height="10" rx="2" />
        <path d="M17 9l4-2v8l-4-2" />
        <path d="M8 19h4" />
      </svg>
    ),
  },
  {
    title: 'Level-wise courses',
    desc: 'Step-by-step levels so every student learns at the right pace.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19h16" />
        <path d="M7 16V9" />
        <path d="M12 16V5" />
        <path d="M17 16v-7" />
      </svg>
    ),
  },
  {
    title: 'Personal support',
    desc: 'Batches, progress tracking, and support for students and parents.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.6-7 10-7 10z" />
      </svg>
    ),
  },
];

const STEPS = [
  { title: 'Choose a course', desc: 'Pick the level that matches your goal.' },
  { title: 'Submit admission', desc: 'Fill the admission form and get guidance.' },
  { title: 'Start learning', desc: 'Join your batch and begin live classes.' },
];

const REVIEWS = [
  { name: 'Ayesha', text: 'Classes are clear and the teachers are very supportive.', course: 'Beginner' },
  { name: 'Umar', text: 'I improved my Quran reading with regular practice and feedback.', course: 'Intermediate' },
  { name: 'Fatima', text: 'The schedule is easy to follow and the lessons are well organized.', course: 'Advanced' },
];

const Home = () => {
  const navigate = useNavigate();
  const translate = useTranslate();

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-container home-hero-inner">
          <div className="home-hero-copy">
            <p className="home-eyebrow">Arabic Language Institute</p>
            <h1 className="home-hero-title">Learn the Quran with expert teachers</h1>
            <p className="home-hero-subtitle">
              Structured batches, live classes, and personal progress tracking for every student.
            </p>
            <div className="home-hero-actions">
              <Button variant="primary" className="home-btn-full" onClick={() => navigate('/admission')}>
                {translate('action.admissionNow')}
              </Button>
              <Button variant="ghost" className="home-btn-full" onClick={() => navigate('/courses')}>
                {translate('menu.courses')}
              </Button>
            </div>
            <div className="home-trust-chips" aria-label="Highlights">
              <span className="home-chip">Expert teachers</span>
              <span className="home-chip">Online live classes</span>
              <span className="home-chip">Level-wise courses</span>
            </div>
          </div>
          <div className="home-hero-panel" aria-hidden="true">
            <div className="home-hero-panel-card">
              <p className="home-hero-panel-label">Start from the right level</p>
              <p className="home-hero-panel-title">Quran, Arabic & Islamic studies</p>
              <p className="home-hero-panel-text">Learn step by step with teachers who guide you in every class.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="home-section">
        <div className="home-container">
          <div className="home-section-head">
            <div>
              <p className="home-eyebrow">Courses</p>
              <h2 className="home-section-title">Courses for every level</h2>
            </div>
            <Link className="home-view-all" to="/courses">View all</Link>
          </div>
          <div className="home-course-scroll" aria-label="Course levels">
            {COURSE_LEVELS.map((course) => (
              <article key={course.title} className="home-course-card">
                <p className="home-course-level">{course.title}</p>
                <h3 className="home-course-title">{course.title} level</h3>
                <p className="home-course-desc">{course.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section home-section--soft">
        <div className="home-container">
          <div className="home-section-head">
            <div>
              <p className="home-eyebrow">Why us</p>
              <h2 className="home-section-title">Why students choose us</h2>
            </div>
          </div>
          <div className="home-why-grid">
            {WHY_ITEMS.map((item) => (
              <article key={item.title} className="home-why-card">
                <span className="home-why-icon">{item.icon}</span>
                <h3 className="home-why-card-title">{item.title}</h3>
                <p className="home-why-card-text">{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section">
        <div className="home-container">
          <div className="home-section-head">
            <div>
              <p className="home-eyebrow">How it works</p>
              <h2 className="home-section-title">Start in 3 simple steps</h2>
            </div>
          </div>
          <ol className="home-steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="home-step">
                <span className="home-step-num" aria-hidden="true">{index + 1}</span>
                <div className="home-step-body">
                  <h3 className="home-step-title">{step.title}</h3>
                  <p className="home-step-text">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="home-section home-section--soft">
        <div className="home-container">
          <div className="home-section-head">
            <div>
              <p className="home-eyebrow">Student success</p>
              <h2 className="home-section-title">What students say</h2>
            </div>
            <Link className="home-view-all" to="/student-success">View all</Link>
          </div>
          <div className="home-reviews-scroll" aria-label="Student reviews">
            {REVIEWS.map((review) => (
              <article key={review.name} className="home-review-card">
                <p className="home-review-text">“{review.text}”</p>
                <div className="home-review-meta">
                  <span className="home-review-name">{review.name}</span>
                  <span className="home-review-course">{review.course}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-cta">
        <div className="home-container home-cta-inner">
          <div>
            <p className="home-eyebrow home-eyebrow--cta">Ready to begin?</p>
            <h2 className="home-cta-title">Admission shuru karein</h2>
            <p className="home-cta-text">Take the first step and join a level that fits you.</p>
          </div>
          <Button variant="primary" className="home-cta-btn" onClick={() => navigate('/admission')}>
            {translate('action.admissionNow')}
          </Button>
        </div>
      </section>
    </div>
  );
};

export { Home };
