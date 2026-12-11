import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { getSampleLectures } from '../../services/publicService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './SampleLectures.css';

const SampleLectures = () => {
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadLectures = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getSampleLectures();
        if (!cancelled) {
          setLectures(response?.data || []);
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

    loadLectures();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="sample-lectures">
      <div className="sample-lectures-container">
        <h1 className="sample-lectures-title">Sample Lectures</h1>

        {loading ? <Loader /> : null}

        {!loading && error ? (
          <Banner type="error">{error?.message || 'We could not load sample lectures. Please try again.'}</Banner>
        ) : null}

        {!loading && !error && lectures.length === 0 ? (
          <div className="glass-card sample-lectures-empty">
            <p>No sample lectures available yet</p>
          </div>
        ) : null}

        {!loading && !error && lectures.length > 0 ? (
          <div className="sample-lectures-grid">
            {lectures.map((lecture) => (
              <div key={lecture._id} className="glass-card sample-lectures-card">
                {lecture.title?.en ? <h3 className="sample-lectures-card-title">{lecture.title?.en}</h3> : null}
                {lecture.description?.en ? <p className="sample-lectures-card-description">{lecture.description?.en}</p> : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
};

export { SampleLectures };
