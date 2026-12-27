import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { ListSearch } from '../../components/common/ListSearch';
import { useTranslate } from '../../hooks/useTranslate';
import { listStudents, listBatches } from '../../services/teacherService';
import { matchesQuery } from '../../utils/normalizeText';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './TeacherStudents.css';

const TABS = [
  { key: 'all', labelKey: 'teacher.students.tabAll' },
  { key: 'one_to_one', labelKey: 'teacher.students.tabOneToOne' },
  { key: 'batches', labelKey: 'teacher.students.tabBatches' },
];

const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] || '';
  const second = parts.length > 1 ? (parts[parts.length - 1][0] || '') : '';
  return `${first}${second}`.toUpperCase();
};

const getPhoto = (person) => person?.photoUrl || person?.photo || person?.avatar || person?.profilePhoto || '';

const TeacherStudents = () => {
  const t = useTranslate();
  const lang = t.lang;
  const navigate = useNavigate();
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [studentsRes, batchesRes] = await Promise.all([
          listStudents({ limit: 100 }),
          listBatches({ limit: 100 }),
        ]);
        if (cancelled) return;
        setStudents(Array.isArray(studentsRes?.data) ? studentsRes.data : []);
        setBatches(Array.isArray(batchesRes?.data) ? batchesRes.data : []);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const batchById = useMemo(() => {
    const map = new Map();
    batches.forEach((batch) => {
      const id = String(batch._id || batch.id || '');
      if (id) map.set(id, batch);
    });
    return map;
  }, [batches]);

  const normalizedStudents = useMemo(() => students.map((student) => {
    const batchId = String(student.batchId || student.batch?._id || student.batch?.id || '');
    const batch = batchById.get(batchId);
    const classMode = student.classMode || batch?.classMode || (student.isOneToOne ? 'one_to_one' : 'group');
    const batchName = student.batchName || batch?.name || student.batch?.name || '-';
    return {
      id: String(student.id || student._id || ''),
      name: student.name || '-',
      photo: getPhoto(student),
      batchName,
      batchId,
      classMode,
      isOneToOne: classMode === 'one_to_one',
    };
  }), [students, batchById]);

  const groupBatches = useMemo(
    () => batches.filter((batch) => batch.classMode !== 'one_to_one'),
    [batches],
  );

  const visibleStudents = useMemo(() => {
    const filtered = normalizedStudents.filter((student) => {
      if (tab === 'one_to_one' && !student.isOneToOne) return false;
      if (tab === 'batches') return false;
      return matchesQuery(student.name, query);
    });
    return filtered;
  }, [normalizedStudents, tab, query]);

  const visibleBatches = useMemo(() => {
    if (tab !== 'batches') return [];
    return groupBatches.filter((batch) => matchesQuery(`${batch.name || ''} ${batch.levelName || ''}`, query));
  }, [groupBatches, tab, query]);

  const showStudents = tab === 'all' || tab === 'one_to_one';
  const showBatches = tab === 'batches';

  return (
    <section className="teacher-students">
      <div className="teacher-students-container">
        <div className="teacher-students-shell">
          <h1 className="teacher-students-title">{t('teacher.students.title')}</h1>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('teacher.students.loadError')}</Banner>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="teacher-students-tools">
                <div className="teacher-students-chips" role="group" aria-label={t('teacher.students.filterAria')}>
                  {TABS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`teacher-students-chip${tab === item.key ? ' is-active' : ''}`}
                      aria-pressed={tab === item.key}
                      onClick={() => setTab(item.key)}
                    >
                      {t(item.labelKey)}
                    </button>
                  ))}
                </div>

                <ListSearch
                  id="teacher-students-search"
                  value={query}
                  onChange={setQuery}
                  placeholder={t('teacher.students.searchPlaceholder')}
                  ariaLabel={t('teacher.students.searchAria')}
                />
              </div>

              {showStudents ? (
                visibleStudents.length === 0 ? (
                  <div className="teacher-students-card">
                    <p className="teacher-students-empty">{t('teacher.students.empty')}</p>
                  </div>
                ) : (
                  <div className="teacher-students-list">
                    {visibleStudents.map((student) => (
                      <div key={student.id || student.name} className="teacher-students-card teacher-students-student">
                        <div className="teacher-students-avatar" aria-hidden="true">
                          {student.photo ? (
                            <img src={student.photo} alt="" className="teacher-students-avatar-img" />
                          ) : (
                            <span className="teacher-students-avatar-initials">{getInitials(student.name)}</span>
                          )}
                        </div>
                        <div className="teacher-students-student-body">
                          <div className="teacher-students-student-top">
                            <p className="teacher-students-name">{student.name}</p>
                            <span className={`teacher-students-pill ${student.isOneToOne ? 'teacher-students-pill--muted' : 'teacher-students-pill--ok'}`}>
                              {student.isOneToOne ? t('teacher.dashboard.oneToOne') : t('teacher.dashboard.group')}
                            </span>
                          </div>
                          <p className="teacher-students-meta">{student.batchName || '-'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {showBatches ? (
                visibleBatches.length === 0 ? (
                  <div className="teacher-students-card">
                    <p className="teacher-students-empty">{t('teacher.students.noBatches')}</p>
                  </div>
                ) : (
                  <div className="teacher-students-list">
                    {visibleBatches.map((batch) => {
                      const id = String(batch._id || batch.id || '');
                      return (
                        <button
                          key={id}
                          type="button"
                          className="teacher-students-card teacher-students-batch"
                          onClick={() => navigate(`/teacher/students/batch/${id}`)}
                        >
                          <div className="teacher-students-student-top">
                            <p className="teacher-students-name">{batch.name || '-'}</p>
                            <span className="teacher-students-pill teacher-students-pill--ok">{t('teacher.dashboard.group')}</span>
                          </div>
                          <p className="teacher-students-meta">{batch.levelName || t('teacher.students.levelFallback')}</p>
                          <p className="teacher-students-meta">{t('teacher.students.studentsCount', { count: new Intl.NumberFormat(lang || 'en').format(batch.studentCount ?? 0) })}</p>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { TeacherStudents };
export default TeacherStudents;
