import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { getPublicCourses } from '../../services/publicService';
import { useTranslate } from '../../hooks/useTranslate';
import { useLanguageContext } from '../../context/LanguageContext';
import { formatMoney } from '../../utils/formatMoney';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './Courses.css';

const Courses = () => {
  const translate = useTranslate();
  const { lang } = useLanguageContext() || {};
  const activeLang = lang || 'en';
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadCourses = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getPublicCourses();
        if (!cancelled) {
          setCourses(response?.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadCourses();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="courses">
      <div className="courses-container">
        <h1 className="courses-title">{translate('menu.courses')}</h1>

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{error?.message || 'We could not load courses. Please try again.'}</Banner>
        ) : null}

        {!loading && !error && courses.length === 0 ? (
          <div className="glass-card courses-empty">
            <p>No courses available yet</p>
          </div>
        ) : null}

        {!loading && !error && courses.length > 0 ? (
          <div className="courses-grid">
            {courses.map((course) => {
              const categoryKey = `category.${course.category}`;
              const translatedCategory = translate(categoryKey);
              const categoryLabel =
                translatedCategory && translatedCategory !== categoryKey
                  ? translatedCategory
                  : String(course.category).charAt(0).toUpperCase() + String(course.category).slice(1);

              return (
                <div key={course._id} className="glass-card courses-card">
                  {course.title?.en ? <h3 className="courses-card-title">{course.title?.en}</h3> : null}
                  {course.description?.en ? <p className="courses-card-description">{course.description?.en}</p> : null}
                  {course.category ? <p className="courses-card-meta">{categoryLabel}</p> : null}
                  {course.fee ? <p className="courses-card-meta">{formatMoney(course.fee, activeLang)}</p> : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { Courses };
