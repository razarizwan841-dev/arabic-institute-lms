import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { useTranslate } from '../../hooks/useTranslate';
import { useLanguageContext } from '../../context/LanguageContext';
import { getUpcomingBatches } from '../../services/publicService';
import './Home.css';

const pickLang = (v, lang) => {
  const out = (v && typeof v === 'object') ? (v[lang] ?? v.en ?? v.ur ?? v.ar ?? '') : (v ?? '');
  return (typeof out === 'string' || typeof out === 'number') ? out : '';
};

const COURSE_LEVELS = [
  { key: 'beginner', titleKey: 'home.level.beginner', descKey: 'home.beginnerDesc' },
  { key: 'intermediate', titleKey: 'home.level.intermediate', descKey: 'home.intermediateDesc' },
  { key: 'advanced', titleKey: 'home.level.advanced', descKey: 'home.advancedDesc' },
  { key: 'special', titleKey: 'home.level.special', descKey: 'home.specialDesc' },
];

const WHY_ITEMS = [
  { titleKey: 'home.whyTeachersTitle', descKey: 'home.whyTeachersDesc', icon: (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.2" /><path d="M5 19c.8-3 3.4-4.8 7-4.8s6.2 1.8 7 4.8" /></svg>) },
  { titleKey: 'home.whyOnlineTitle', descKey: 'home.whyOnlineDesc', icon: (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="14" height="10" rx="2" /><path d="M17 9l4-2v8l-4-2" /><path d="M8 19h4" /></svg>) },
  { titleKey: 'home.whyLevelTitle', descKey: 'home.whyLevelDesc', icon: (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19h16" /><path d="M7 16V9" /><path d="M12 16V5" /><path d="M17 16v-7" /></svg>) },
  { titleKey: 'home.whySupportTitle', descKey: 'home.whySupportDesc', icon: (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.6-7 10-7 10z" /></svg>) },
];

const REVIEWS = [
  { name: 'Ayesha', textKey: 'home.review1', levelKey: 'home.level.beginner' },
  { name: 'Umar', textKey: 'home.review2', levelKey: 'home.level.intermediate' },
  { name: 'Fatima', textKey: 'home.review3', levelKey: 'home.level.advanced' },
];

const LOCALE_MAP = { en: 'en-US', ur: 'ur-PK', ar: 'ar-SA' };

const formatStartDate = (value, lang) => {
  try {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const locale = LOCALE_MAP[lang] || 'en-US';
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(d);
  } catch {
    return '';
  }
};

const formatSeats = (value, lang, translate) => {
  if (value === null || value === undefined || value === '') return translate('public.seats.limited');
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Intl.NumberFormat(LOCALE_MAP[lang] || 'en-US').format(value);
  }
  const str = String(value).trim();
  if (!str) return translate('public.seats.limited');
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    const n = Number(str);
    if (Number.isFinite(n)) return new Intl.NumberFormat(LOCALE_MAP[lang] || 'en-US').format(n);
  }
  const lower = str.toLowerCase();
  if (lower === 'limited' || lower === 'unlimited' || lower === 'full') return translate('public.seats.limited');
  return str;
};

const Home = () => {
  const navigate = useNavigate();
  const translate = useTranslate();
  const { lang } = useLanguageContext() || {};
  const activeLang = lang || 'en';
  const [heroImgOk, setHeroImgOk] = useState(true);
  const [whyImgOk, setWhyImgOk] = useState(true);
  const [founderImgOk, setFounderImgOk] = useState(true);
  const [ctaImgOk, setCtaImgOk] = useState(true);
  const [upcomingBatches, setUpcomingBatches] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await getUpcomingBatches();
        if (!cancelled) setUpcomingBatches(Array.isArray(res?.data) ? res.data : []);
      } catch {
        if (!cancelled) setUpcomingBatches([]);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const els = Array.from(document.querySelectorAll('.home-page .reveal'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [upcomingBatches.length]);

  return (
    <div className="home-page">
      {/* 1) Hero */}
      <section className={`home-hero${heroImgOk ? '' : ' home-hero--no-image'}`}>
        {heroImgOk ? (
          <img className="home-hero-bg" src="/mosque.jpg" alt={translate('home.altHero')} width="2522" height="3783" onError={() => setHeroImgOk(false)} />
        ) : null}
        <div className="home-hero-overlay" aria-hidden="true" />
        <div className="home-container home-hero-inner">
          <div className="home-hero-copy">
            <h1 className="home-hero-title">{translate('home.heroTitle')}</h1>
            <p className="home-hero-subtitle">{translate('home.heroSub')}</p>
            <div className="home-hero-actions">
              <Button variant="primary" className="home-btn" onClick={() => navigate('/admission')}>{translate('action.admissionNow')}</Button>
              <Button variant="ghost" className="home-btn home-btn--ghost-hero" onClick={() => navigate('/courses')}>{translate('menu.courses')}</Button>
            </div>
            <div className="home-trust-chips" aria-label={translate('public.home.highlightsAria')}>
              <span className="home-chip">{translate('home.chipYears')}</span>
              <span className="home-chip">{translate('home.chipLive')}</span>
              <span className="home-chip">{translate('home.chipLevels')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2) Upcoming Batches */}
      {upcomingBatches.length > 0 ? (
        <section className="home-section home-upcoming reveal">
          <div className="home-container">
            <div className="home-section-head home-section-head--row">
              <h2 className="home-section-title">{translate('home.upcomingTitle')}</h2>
              <Link className="home-view-all" to="/admission">{translate('home.apply')}</Link>
            </div>
            <div className="home-upcoming-scroll">
              {upcomingBatches.map((batch, i) => {
                const title = pickLang(batch?.title, activeLang) || pickLang(batch?.name, activeLang) || translate('home.upcomingTitle');
                const date = formatStartDate(batch?.startDate, activeLang);
                const seatsRaw = batch?.seats ?? batch?.availableSeats ?? batch?.capacity;
                const seats = formatSeats(seatsRaw, activeLang, translate);
                return (
                  <article key={batch._id || title} className="home-upcoming-card reveal" style={{ transitionDelay: `${i * 60}ms` }}>
                    <p className="home-upcoming-name" dir="auto" style={{ unicodeBidi: 'plaintext' }}>{title}</p>
                    <div className="home-upcoming-meta" dir="auto" style={{ unicodeBidi: 'plaintext' }}>
                      {date ? <span className="home-upcoming-pill">{translate('public.upcoming.starts', { date })}</span> : null}
                      <span className="home-upcoming-pill">{translate('public.upcoming.seats', { seats })}</span>
                    </div>
                    <button type="button" className="home-upcoming-apply" onClick={() => navigate('/admission')}>{translate('home.apply')}</button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* 3) Courses */}
      <section className="home-section home-section--soft reveal">
        <div className="home-container">
          <div className="home-section-head home-section-head--row">
            <h2 className="home-section-title">{translate('home.coursesTitle')}</h2>
            <Link className="home-view-all" to="/courses">{translate('home.viewAll')}</Link>
          </div>
          <div className="home-course-scroll" aria-label={translate('public.home.courseLevelsAria')}>
            {COURSE_LEVELS.map((course, i) => (
              <article key={course.key} className="home-course-card reveal" style={{ transitionDelay: `${i * 60}ms` }}>
                <p className="home-course-level">{translate(course.titleKey)}</p>
                <h3 className="home-course-title">{translate(course.titleKey)}</h3>
                <p className="home-course-desc">{translate(course.descKey)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4) Why us */}
      <section className="home-section reveal">
        <div className="home-container">
          <div className="home-section-head">
            <h2 className="home-section-title">{translate('home.whyTitle')}</h2>
          </div>
          <div className={`home-why-layout${whyImgOk ? '' : ' home-why-layout--single'}`}>
            <div className="home-why-list">
              {WHY_ITEMS.map((item, i) => (
                <article key={item.titleKey} className="home-why-row reveal" style={{ transitionDelay: `${i * 60}ms` }}>
                  <span className="home-why-icon">{item.icon}</span>
                  <div className="home-why-row-body">
                    <h3 className="home-why-card-title">{translate(item.titleKey)}</h3>
                    <p className="home-why-card-text">{translate(item.descKey)}</p>
                  </div>
                </article>
              ))}
            </div>
            {whyImgOk ? (
              <div className="home-why-media reveal">
                <img className="home-why-image" src="/images/why-1.jpg" alt="" width="1200" height="800" loading="lazy" onError={() => setWhyImgOk(false)} />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* 5) Founder */}
      <section className="home-section home-section--soft reveal">
        <div className="home-container">
          <div className="home-section-head">
            <h2 className="home-section-title">{translate('home.founderTitle')}</h2>
          </div>
          <article className="home-founder-strip">
            <div className="home-founder-media reveal">
              {founderImgOk ? (
                <img className="home-founder-img" src="/founder.jpg" alt={translate('about.altFounder')} width="864" height="1152" loading="lazy" onError={() => setFounderImgOk(false)} />
              ) : (
                <div className="home-founder-fallback" aria-hidden="true">
                  <span className="home-founder-initials">MIS</span>
                </div>
              )}
            </div>
            <div className="home-founder-body">
              <p className="home-founder-name">{translate('about.founderName')}</p>
              <p className="home-founder-line">{translate('home.founderLine')}</p>
              <Link className="home-founder-link" to="/about#founder">{translate('home.readMore')}</Link>
            </div>
          </article>
        </div>
      </section>

      {/* 6) Reviews */}
      <section className="home-section reveal">
        <div className="home-container">
          <div className="home-section-head home-section-head--row">
            <h2 className="home-section-title">{translate('home.reviewsTitle')}</h2>
            <Link className="home-view-all" to="/student-success">{translate('home.viewAll')}</Link>
          </div>
          <div className="home-reviews-scroll" aria-label="Student reviews">
            {REVIEWS.map((review, i) => (
              <article key={review.name} className="home-review-card reveal" style={{ transitionDelay: `${i * 60}ms` }}>
                <p className="home-review-text">&ldquo;{translate(review.textKey)}&rdquo;</p>
                <div className="home-review-meta">
                  <span className="home-review-name">{review.name}</span>
                  <span className="home-review-course">{translate(review.levelKey)}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7) Final CTA */}
      <section className={`home-cta${ctaImgOk ? ' home-cta--photo' : ' home-cta--plain'} reveal`}>
        {ctaImgOk ? (
          <img className="home-cta-bg" src="/quran-karem.jpg" alt={translate('home.altCta')} width="6000" height="4000" loading="lazy" onError={() => setCtaImgOk(false)} />
        ) : null}
        <div className="home-cta-overlay" aria-hidden="true" />
        <div className="home-container home-cta-inner">
          <div className="home-cta-copy">
            <h2 className="home-cta-title">{translate('home.ctaTitle')}</h2>
            <p className="home-cta-text">{translate('home.ctaText')}</p>
          </div>
          <Button variant="primary" className="home-cta-btn" onClick={() => navigate('/admission')}>{translate('action.admissionNow')}</Button>
        </div>
      </section>
    </div>
  );
};

export { Home };
