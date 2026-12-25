import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/common/Button";
import { useTranslate } from "../../hooks/useTranslate";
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

  return (
    <div className="about-institute">
      {/* 1) Hero */}
      <section className="about-hero">
        <div className="about-container">
          <p className="about-eyebrow">{translate("about.eyebrow")}</p>
          <h1 className="about-institute-title">{translate("about.instituteName")}</h1>
          <p className="about-intro-text">{translate("about.tagline")}</p>
        </div>
      </section>

      {/* 2) Founder */}
      <section className="about-section about-section--surface">
        <div className="about-container">
          <div className="about-section-head">
            <h2 className="about-section-title">{translate("about.founderTitle")}</h2>
          </div>
          <article className="about-founder-card">
            <div className="about-founder-media">
              {founderImgOk ? (
                <img className="about-founder-photo" src="/founder.jpg" alt={translate('about.altFounder')} width="864" height="1152" loading="lazy" onError={() => setFounderImgOk(false)} />
              ) : (
                <div className="about-founder-fallback" aria-hidden="true">
                  <span className="about-founder-initials">{getInitials(founderName)}</span>
                </div>
              )}
            </div>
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
            </div>
          </article>
        </div>
      </section>

      {/* 3) Mission */}
      <section className="about-section">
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

      {/* 4) Hamare talaba */}
      <section className="about-section about-section--surface">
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

      {/* 5) Teaching method */}
      <section className="about-section">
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

      {/* 6) Hamen kyun chunen */}
      <section className="about-section about-section--surface">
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

      {/* 7) Tadrisi tajurba */}
      <section className="about-section">
        <div className="about-container">
          <div className="about-section-head">
            <h2 className="about-section-title">{translate("about.experienceTitle")}</h2>
          </div>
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
      </section>

      {/* 8) CTA */}
      <section className="about-cta">
        <div className="about-container about-cta-inner">
          <div>
            <h2 className="about-cta-title">{translate("home.ctaTitle")}</h2>
            <p className="about-cta-text">{translate("home.ctaText")}</p>
          </div>
          <Button variant="primary" className="about-cta-btn" onClick={() => navigate('/admission')}>{translate('action.admissionNow')}</Button>
        </div>
      </section>
    </div>
  );
};

export { AboutInstitute };
