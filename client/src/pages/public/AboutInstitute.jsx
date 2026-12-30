import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/common/Button";
import { useTranslate } from "../../hooks/useTranslate";
import { useLanguageContext } from "../../context/LanguageContext";
import { getTeam } from "../../services/publicService";
import "./AboutInstitute.css";

/* REVIEW: Urdu/Arabic translations in glossary (about.* keys) need native review. */

const getInitials = (name) => {
  const parts = String(name || "").trim().split(/s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  return parts.slice(0, 2).map((p) => p[0]).join("").toUpperCase();
};

const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const BookIcon = () => <Icon><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></Icon>;
const MediaIcon = () => <Icon><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></Icon>;
const SpeakIcon = () => <Icon><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon>;
const ScholarIcon = () => <Icon><path d="M22 10 12 5 2 10l10 5 10-5z" /><path d="M6 12v5c0 0 2.5 2 6 2s6-2 6-2v-5" /></Icon>;

const AboutInstitute = () => {
  const translate = useTranslate();
  const navigate = useNavigate();
  const [founderImgOk, setFounderImgOk] = useState(true);
  const [teamMembers, setTeamMembers] = useState([]);
  const { lang } = useLanguageContext() || {};
  const activeLang = lang || 'en';
  const pickLang = (v) => {
    const out = (v && typeof v === 'object') ? (v[activeLang] ?? v.en ?? v.ur ?? v.ar ?? '') : (v ?? '');
    return (typeof out === 'string' || typeof out === 'number') ? out : '';
  };
  const [about1Ok, setAbout1Ok] = useState(true);
  const [about2Ok, setAbout2Ok] = useState(true);
  const [openMethod, setOpenMethod] = useState(null);
  const [showAllWhy, setShowAllWhy] = useState(false);
  const [showAllExp, setShowAllExp] = useState(false);
  const [showAllBio, setShowAllBio] = useState(false);

  const methodTiles = [
    { id: "m1", icon: <BookIcon />, title: "about.method1Title", line: "about.method1Line", details: ["about.methodBooksDesc", "about.methodMultimediaDesc"] },
    { id: "m2", icon: <SpeakIcon />, title: "about.method2Title", line: "about.method2Line", details: ["about.methodVideosDesc", "about.methodAccentsDesc"] },
    { id: "m3", icon: <ScholarIcon />, title: "about.method3Title", line: "about.method3Line", details: ["about.methodResourcesDesc", "about.methodScholarsDesc"] },
    { id: "m4", icon: <MediaIcon />, title: "about.method4Title", line: "about.method4Line", details: ["about.methodFocusDesc"] },
  ];

  const whyPoints = ["about.why1", "about.why2", "about.why3"];
  const studentTypes = ["about.studentBeginners", "about.studentMasters", "about.studentPhd", "about.studentBusiness", "about.studentChildren", "about.studentYouthElders", "about.studentAll"];
  const experience = ["about.expKarachi", "about.expBahria", "about.expSindh", "about.expCollege"];
  const bio = ["about.founderBio1", "about.founderBio2", "about.founderBio3", "about.founderBio4"];
  const founderName = translate("about.founderName");

  const visibleWhy = showAllWhy ? whyPoints : whyPoints.slice(0, 4);
  const visibleExp = showAllExp ? experience : experience.slice(0, 4);
  const visibleBio = showAllBio ? bio : bio.slice(0, 2);

  const aboutSections = useMemo(() => {
    const base = [
      { id: 'founder', key: 'about.nav.founder' },
      { id: 'why', key: 'about.nav.why' },
      { id: 'method', key: 'about.nav.method' },
      { id: 'mission', key: 'about.nav.mission' },
      { id: 'students', key: 'about.nav.students' },
    ];
    if (teamMembers.length > 0) base.push({ id: 'team', key: 'about.nav.team' });
    return base;
  }, [teamMembers.length]);

  const [activeSection, setActiveSection] = useState(() => {
    if (typeof window === 'undefined') return 'founder';
    const hash = window.location.hash.replace('#', '');
    return hash || 'founder';
  });
  const chipsRef = useRef(null);
  const chipRefs = useRef({});

  const scrollToSection = (id, behavior) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : (behavior || 'smooth'), block: 'start' });
  };

  const handleChipClick = (id) => {
    setActiveSection(id);
    scrollToSection(id, 'smooth');
    try {
      window.history.replaceState(null, '', `#${id}`);
      window.dispatchEvent(new Event('about:section'));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const hash = window.location.hash ? window.location.hash.slice(1) : '';
    if (!hash) return;
    const exists = aboutSections.some((s) => s.id === hash);
    if (!exists) return;
    const t = window.setTimeout(() => scrollToSection(hash, 'auto'), 60);
    return () => window.clearTimeout(t);
  }, [aboutSections]);

  useEffect(() => {
    const ids = aboutSections.map((s) => s.id);
    const getOffset = () => {
      const isDesktop = window.innerWidth >= 1024;
      const headerH = isDesktop ? 124 : 60;
      const chipsH = isDesktop ? 0 : 56;
      return headerH + chipsH + 8;
    };
    const pick = () => {
      const offset = getOffset();
      let current = ids[0] || 'founder';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= offset) current = id;
      }
      setActiveSection((prev) => (prev === current ? prev : current));
      try {
        window.history.replaceState(null, '', `#${current}`);
        window.dispatchEvent(new Event('about:section'));
      } catch {
        // ignore
      }
    };
    pick();
    window.addEventListener('scroll', pick, { passive: true });
    window.addEventListener('resize', pick);
    return () => {
      window.removeEventListener('scroll', pick);
      window.removeEventListener('resize', pick);
    };
  }, [aboutSections]);

  useEffect(() => {
    const chip = chipRefs.current[activeSection];
    const bar = chipsRef.current;
    if (!chip || !bar) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      chip.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
    } catch {
      // ignore
    }
  }, [activeSection]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getTeam();
        if (!cancelled) setTeamMembers(Array.isArray(res?.data) ? res.data : []);
      } catch {
        if (!cancelled) setTeamMembers([]);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="about-institute">
      <div className="about-chips-bar" ref={chipsRef} aria-label={translate('menu.aboutUs')}>
        <div className="about-chips-inner">
          {aboutSections.map((s) => (
            <button
              key={s.id}
              ref={(el) => { chipRefs.current[s.id] = el; }}
              type="button"
              className={`about-chip${activeSection === s.id ? ' is-active' : ''}`}
              onClick={() => handleChipClick(s.id)}
              aria-current={activeSection === s.id ? 'true' : undefined}
            >
              {translate(s.key)}
            </button>
          ))}
        </div>
      </div>

      {/* Hero intro */}
      <section className="about-hero">
        <div className="about-container">
          <p className="about-eyebrow">{translate("about.eyebrow")}</p>
          <h1 className="about-institute-title">{translate("about.instituteName")}</h1>
          <p className="about-intro-text">{translate("about.tagline")}</p>
        </div>
      </section>

      {/* Founder */}
      <section className="about-section about-section--surface about-anchor-section" id="founder">
        <div className="about-container">
          <div className="about-section-head">
            <h2 className="about-section-title">{translate("about.founderTitle")}</h2>
          </div>
          <article className="about-founder-card">
            <div className="about-founder-body">
              <p className="about-founder-label">{translate("about.founderTitle")}</p>
              <h3 className="about-founder-name">{founderName}</h3>
              <div className="about-founder-bio">
                {visibleBio.map((key) => <p key={key}>{translate(key)}</p>)}
              </div>
              {bio.length > 2 ? (
                <button type="button" className="about-toggle" onClick={() => setShowAllBio((v) => !v)}>
                  {translate(showAllBio ? "about.showLess" : "about.showMore")}
                </button>
              ) : null}

              <div className="about-founder-experience">
                <h4 className="about-subsection-title">{translate("about.experienceTitle")}</h4>
                <ul className="about-exp-list">
                  {visibleExp.map((key) => (
                    <li key={key} className="about-exp-item">
                      <span className="about-exp-marker" aria-hidden="true" />
                      <span className="about-exp-text">{translate(key)}</span>
                    </li>
                  ))}
                </ul>
                {experience.length > 4 ? (
                  <button type="button" className="about-toggle" onClick={() => setShowAllExp((v) => !v)}>
                    {translate(showAllExp ? "about.showLess" : "about.showMore")}
                  </button>
                ) : null}
              </div>
            </div>

            <div className="about-founder-media">
              {founderImgOk ? (
                <img className="about-founder-photo" src="/founder.jpg" alt={translate('about.altFounder')} width="864" height="1152" loading="lazy" onError={() => setFounderImgOk(false)} />
              ) : (
                <div className="about-founder-fallback" aria-hidden="true">
                  <span className="about-founder-initials">{getInitials(founderName)}</span>
                </div>
              )}
            </div>
          </article>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="about-section about-anchor-section" id="why">
        <div className="about-container">
          <div className="about-section-head">
            <h2 className="about-section-title">{translate("about.whyTitle")}</h2>
          </div>
          <ul className="about-why-list">
            {visibleWhy.map((key) => (
              <li key={key} className="about-why-item">
                <span className="about-why-bullet" aria-hidden="true" />
                <span className="about-why-text">{translate(key)}</span>
              </li>
            ))}
          </ul>
          {whyPoints.length > 4 ? (
            <button type="button" className="about-toggle" onClick={() => setShowAllWhy((v) => !v)}>
              {translate(showAllWhy ? "about.showLess" : "about.showMore")}
            </button>
          ) : null}
        </div>
      </section>

      {/* Teaching Method */}
      <section className="about-section about-section--surface about-anchor-section" id="method">
        <div className="about-container">
          <div className="about-section-head">
            <h2 className="about-section-title">{translate("about.methodTitle")}</h2>
          </div>
          <div className={`about-method-layout${about2Ok ? '' : ' about-method-layout--single'}`}>
            <div className="about-method-grid">
              {methodTiles.map((tile) => {
                const open = openMethod === tile.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    className={`about-method-tile${open ? ' is-open' : ''}`}
                    onClick={() => setOpenMethod(open ? null : tile.id)}
                    aria-expanded={open}
                  >
                    <span className="about-method-icon">{tile.icon}</span>
                    <span className="about-method-title">{translate(tile.title)}</span>
                    <span className="about-method-line">{translate(tile.line)}</span>
                    {open ? (
                      <span className="about-method-detail">
                        {tile.details.map((k) => <span key={k} className="about-method-detail-line">{translate(k)}</span>)}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {about2Ok ? (
              <div className="about-split-media">
                <img className="about-split-image" src="/quran-pak.jpg" alt={translate('about.altMethod')} width="4000" height="5000" loading="lazy" onError={() => setAbout2Ok(false)} />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Our Mission */}
      <section className="about-section about-anchor-section" id="mission">
        <div className="about-container">
          <div className="about-section-head">
            <h2 className="about-section-title">{translate("about.missionTitle")}</h2>
          </div>
          <div className={`about-split${about1Ok ? '' : ' about-split--single'}`}>
            <div className="about-mission-card">
              <p className="about-mission-text">{translate("about.missionText")}</p>
            </div>
            {about1Ok ? (
              <div className="about-split-media">
                <img className="about-split-image" src="/masjid.jpg" alt={translate('about.altMission')} width="3492" height="5206" loading="lazy" onError={() => setAbout1Ok(false)} />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Our Students */}
      <section className="about-section about-section--surface about-anchor-section" id="students">
        <div className="about-container">
          <div className="about-section-head">
            <h2 className="about-section-title">{translate("about.studentsTitle")}</h2>
            <p className="about-section-sub">{translate("about.studentsIntro")}</p>
          </div>
          <div className="about-student-chips">
            {studentTypes.map((key) => <span key={key} className="about-student-chip">{translate(key)}</span>)}
          </div>
        </div>
      </section>

      {/* Our Team */}
      {teamMembers.length > 0 ? (
        <section className="about-section about-anchor-section" id="team">
          <div className="about-container">
            <div className="about-section-head">
              <h2 className="about-section-title">{translate("public.about.teamTitle")}</h2>
            </div>
            <div className="about-team-grid">
              {teamMembers.map((m) => {
                const name = pickLang(m.name) || '';
                const role = pickLang(m.roleTitle) || '';
                const initials = getInitials(name || role || 'A');
                return (
                  <article key={m._id || name + role} className="about-team-card">
                    <div className="about-team-avatar">
                      {m.photoUrl ? (
                        <img className="about-team-photo" src={m.photoUrl} alt={name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      ) : (
                        <span className="about-team-initials">{initials}</span>
                      )}
                    </div>
                    <p className="about-team-name" dir="auto" style={{ unicodeBidi: 'plaintext' }}>{name}</p>
                    {role ? <p className="about-team-role" dir="auto" style={{ unicodeBidi: 'plaintext' }}>{role}</p> : null}
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* CTA */}
      <section className="about-section about-section--surface about-cta">
        <div className="about-container about-cta-inner">
          <div className="about-cta-copy">
            <h2 className="about-section-title">{translate("about.ctaTitle")}</h2>
            <p className="about-section-sub">{translate("about.ctaText")}</p>
          </div>
          <Button variant="primary" className="about-cta-btn" onClick={() => navigate('/admission')}>
            {translate("action.admissionNow")}
          </Button>
        </div>
      </section>
    </div>
  );
};

export { AboutInstitute };
