import { useContext, useEffect, useState } from "react";
import { Banner } from "../../components/common/Banner";
import { Loader } from "../../components/common/Loader";
import { useTranslate } from "../../hooks/useTranslate";
import { LanguageContext } from "../../context/LanguageContext";
import { getTeam } from "../../services/publicService";
import "../../components/common/Banner.css";
import "../../components/common/Loader.css";
import "./AboutInstitute.css";

const pickLocalized = (value, lang) => {
  if (!value) return "";
  const localized =
    lang === "ur" ? value.ur : lang === "ar" ? value.ar : value.en;
  return localized || value.en || "";
};

const getInitials = (name) => {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "A";
  return parts.slice(0, 2).map((p) => p[0]).join("").toUpperCase();
};

const AboutInstitute = () => {
  const translate = useTranslate();
  const languageContext = useContext(LanguageContext);
  const lang = languageContext?.lang || "en";

  const VALUES = [
    {
      title: "Authenticity",
      description: "Quran and Arabic learning rooted in authentic knowledge and clear teaching.",
    },
    {
      title: "Personal attention",
      description: "Every student gets guidance, support, and a pace that fits their level.",
    },
    {
      title: "Consistency",
      description: "Structured lessons and steady progress that build confidence over time.",
    },
  ];

  const [team, setTeam] = useState([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState(null);

  useEffect(() => {
    const loadTeam = async () => {
      setTeamLoading(true);
      setTeamError(null);
      try {
        const response = await getTeam();
        const data = response?.data || [];
        setTeam(Array.isArray(data) ? data : []);
      } catch (err) {
        setTeamError(err);
      } finally {
        setTeamLoading(false);
      }
    };

    loadTeam();
  }, []);

  const sortedTeam = [...team].sort((a, b) => {
    const aFounder = Boolean(a.isFounder) || a.roleTitle?.en === "Founder";
    const bFounder = Boolean(b.isFounder) || b.roleTitle?.en === "Founder";
    if (aFounder !== bFounder) return aFounder ? -1 : 1;
    return (a.order || 0) - (b.order || 0);
  });

  return (
    <section className="about-institute">
      <div className="about-institute-container">
        <div className="about-hero">
          <p className="about-eyebrow">About us</p>
          <h1 className="about-institute-title">{translate("menu.aboutUs")}</h1>
          <p className="about-intro-text">
            Arabic Language Institute offers Quran language, Shariah and Islamic
            studies with expert teachers. Our mission is to make Quran learning
            structured, accessible, and rooted in the original Arabic.
          </p>
        </div>

        <div className="about-section">
          <div className="about-section-head">
            <h2 className="about-section-title">Our values</h2>
          </div>
          <div className="about-values-grid">
            {VALUES.map((card) => (
              <div key={card.title} className="about-value-card">
                <h3 className="about-value-title">{card.title}</h3>
                <p className="about-value-text">{card.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="about-section">
          <div className="about-section-head">
            <h2 className="about-section-title">Our teachers & team</h2>
            <p className="about-section-sub">Meet the people guiding our students.</p>
          </div>

          {teamError ? (
            <Banner type="error">
              {teamError?.message || "We could not load the team. Please try again."}
            </Banner>
          ) : null}

          {teamLoading ? <Loader /> : null}

          {!teamLoading && team.length > 0 ? (
            <div className="about-team-grid">
              {sortedTeam.map((member) => {
                const isFounder =
                  Boolean(member.isFounder) ||
                  member.roleTitle?.en === "Founder";
                const name =
                  pickLocalized(member.name, lang) || member.name?.en || "";
                const role =
                  pickLocalized(member.roleTitle, lang) ||
                  member.roleTitle?.en ||
                  "";
                const photo = member.photoUrl || "";
                const bio = pickLocalized(member.bio, lang);
                return (
                  <div
                    key={member._id}
                    className={`about-team-card${isFounder ? " about-team-card--founder" : ""}`}
                  >
                    {isFounder ? (
                      <span className="about-team-badge">Founder</span>
                    ) : null}
                    <div className="about-team-avatar">
                      {photo ? (
                        <img className="about-team-photo" src={photo} alt={name} />
                      ) : (
                        <span className="about-team-initials" aria-hidden="true">{getInitials(name)}</span>
                      )}
                    </div>
                    <h3 className="about-team-name">{name}</h3>
                    <p className="about-team-role">{role}</p>
                    {bio ? <p className="about-team-bio">{bio}</p> : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          {!teamLoading && !teamError && team.length === 0 ? (
            <p className="about-empty">Team information will be available soon.</p>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AboutInstitute };
