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

const AboutInstitute = () => {
  const translate = useTranslate();
  const languageContext = useContext(LanguageContext);
  const lang = languageContext?.lang || "en";

  const CARDS = [
    {
      title: "Our Mission",
      description:
        "To make Quran learning structured, accessible, and rooted in the original Arabic.",
    },
    {
      title: "Our Values",
      description:
        "Authenticity, patience, and personal attention for every student.",
    },
    {
      title: "Our Vision",
      description: "A global community of students grounded in the Quran.",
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
        <h1 className="about-institute-title">{translate("menu.aboutUs")}</h1>

        <div className="about-intro">
          <p className="about-intro-text">
            Arabic Language Institute offers Quran language, Shariah and Islamic
            studies with expert teachers. This is placeholder institute
            introduction text for the public About page.
          </p>
        </div>

        <div className="about-institute-grid">
          {CARDS.map((card) => (
            <div key={card.title} className="glass-card about-institute-card">
              <h2 className="about-institute-card-title">{card.title}</h2>
              <p className="about-institute-card-description">
                {card.description}
              </p>
            </div>
          ))}
        </div>

        {!teamLoading && team.length > 0 ? (
          <div className="about-institute-team">
            <h2 className="about-institute-team-title">Our Team</h2>
            <div className="about-institute-team-grid">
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
                return (
                  <div
                    key={member._id}
                    className={`glass-card about-institute-team-card${isFounder ? " about-institute-team-card-founder" : ""}`}
                  >
                    {isFounder ? (
                      <span className="about-institute-team-founder-badge">
                        Founder
                      </span>
                    ) : null}
                    {photo ? (
                      <img
                        className="about-institute-team-photo"
                        src={photo}
                        alt={name}
                      />
                    ) : null}
                    <h3 className="about-institute-team-name">{name}</h3>
                    <p className="about-institute-team-role">{role}</p>
                      {pickLocalized(member.bio, lang) ? (
                      <p className="about-institute-team-bio">
                        {pickLocalized(member.bio, lang)}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {teamError ? (
          <Banner type="error">
            {teamError?.message ||
              "We could not load the team. Please try again."}
          </Banner>
        ) : null}

        {teamLoading ? <Loader /> : null}
      </div>
    </section>
  );
};

export { AboutInstitute };
