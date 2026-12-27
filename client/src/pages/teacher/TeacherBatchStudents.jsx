import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { ListSearch } from '../../components/common/ListSearch';
import { useTranslate } from '../../hooks/useTranslate';
import { getRoster, listBatches } from '../../services/teacherService';
import { matchesQuery } from '../../utils/normalizeText';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherBatchStudents.css';

const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] || '';
  const second = parts.length > 1 ? (parts[parts.length - 1][0] || '') : '';
  return `${first}${second}`.toUpperCase();
};

const getPhoto = (person) => person?.photoUrl || person?.photo || person?.avatar || person?.profilePhoto || '';

const TeacherBatchStudents = () => {
  const { id } = useParams();
  const t = useTranslate();
  const [batchName, setBatchName] = useState('');
  const [students, setStudents] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [rosterRes, batchesRes] = await Promise.all([
          getRoster(id),
          listBatches({ limit: 100 }),
        ]);
        if (cancelled) return;

        const roster = Array.isArray(rosterRes?.data) ? rosterRes.data : [];
        setStudents(roster.map((student) => ({
          id: String(student.id || student._id || ''),
          name: student.name || '-',
          photo: getPhoto(student),
        })));

        const batches = Array.isArray(batchesRes?.data) ? batchesRes.data : [];
        const match = batches.find((batch) => String(batch._id || batch.id || '') === String(id));
        setBatchName(match?.name || '');
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (id) load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const visibleStudents = useMemo(
    () => students.filter((student) => matchesQuery(student.name, query)),
    [students, query],
  );

  return (
    <section className="teacher-batch-students">
      <div className="teacher-batch-students-container">
        <div className="teacher-batch-students-shell">
          <h1 className="teacher-batch-students-title">{batchName || t('common.batch')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('teacher.batchStudents.loadError')}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="teacher-batch-students-tools">
                <ListSearch
                  id="teacher-batch-students-search"
                  value={query}
                  onChange={setQuery}
                  placeholder={t('teacher.batchStudents.searchPlaceholder')}
                  ariaLabel={t('teacher.batchStudents.searchAria')}
                />
              </div>

              {visibleStudents.length === 0 ? (
                <div className="teacher-batch-students-card">
                  <p className="teacher-batch-students-empty">{t('teacher.batchStudents.empty')}</p>
                </div>
              ) : (
                <div className="teacher-batch-students-list">
                  {visibleStudents.map((student) => (
                    <div key={student.id || student.name} className="teacher-batch-students-card teacher-batch-students-row">
                      <div className="teacher-batch-students-avatar" aria-hidden="true">
                        {student.photo ? (
                          <img src={student.photo} alt="" className="teacher-batch-students-avatar-img" />
                        ) : (
                          <span className="teacher-batch-students-avatar-initials">{getInitials(student.name)}</span>
                        )}
                      </div>
                      <p className="teacher-batch-students-name">{student.name}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherBatchStudents };
export default TeacherBatchStudents;
