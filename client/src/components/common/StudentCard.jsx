import { useTranslate } from '../../hooks/useTranslate';
import './StudentCard.css';

const MODE_LABEL_KEYS = { group: 'portal.studentCard.modeGroup', one_to_one: 'portal.studentCard.modeOneToOne' };
const WARN_STATUS = /lock|suspend|inactive|block|reject/i;

const getLevel = (student) => {
  const value = student.level ?? student.confirmedLevel;
  return value === undefined || value === null || value === '' ? null : value;
};

const getMode = (student) => {
  const value = student.mode ?? student.classMode;
  return typeof value === 'string' && value ? value : null;
};

const getBatchCount = (student) => {
  if (Array.isArray(student.batches)) return student.batches.length;
  if (typeof student.batches === 'number') return student.batches;
  if (typeof student.batchCount === 'number') return student.batchCount;
  if (student.batchId) return 1;
  return null;
};

const getStatusRaw = (student) => {
  if (typeof student.status === 'string' && student.status) return student.status;
  if (typeof student.isLocked === 'boolean') return student.isLocked ? 'locked' : 'active';
  if (typeof student.accountStatus === 'string' && student.accountStatus) {
    return student.accountStatus;
  }
  return null;
};

const STATUS_KEY = {
  active: 'portal.studentCard.statusActive',
  locked: 'portal.studentCard.statusLocked',
  suspended: 'portal.studentCard.statusSuspended',
  inactive: 'portal.studentCard.statusInactive',
};

const StudentCard = ({ student, selected = false, onSelect }) => {
  const t = useTranslate();
  const name = student?.name || '';
  const statusRaw = student ? getStatusRaw(student) : null;
  const level = student ? getLevel(student) : null;
  const mode = student ? getMode(student) : null;
  const batches = student ? getBatchCount(student) : null;

  const status = statusRaw
    ? (STATUS_KEY[String(statusRaw).toLowerCase()] ? t(STATUS_KEY[String(statusRaw).toLowerCase()]) : statusRaw)
    : null;

  const meta = [];
  if (level !== null) meta.push(t('portal.studentCard.level', { n: level }));
  if (mode) meta.push(MODE_LABEL_KEYS[mode] ? t(MODE_LABEL_KEYS[mode]) : mode);
  if (batches !== null) meta.push(batches === 1 ? t('portal.studentCard.batchOne', { n: batches }) : t('portal.studentCard.batches', { n: batches }));

  return (
    <div
      className={`student-card${selected ? ' is-selected' : ''}`}
      onClick={() => onSelect?.(student)}
    >
      <span className="student-card-top">
        <span className="student-card-name">{name}</span>
        {status ? (
          <span
            className={`student-card-status${
              WARN_STATUS.test(String(statusRaw)) ? ' student-card-status--warn' : ' student-card-status--ok'
            }`}
          >
            {status}
          </span>
        ) : null}
        {selected ? (
          <span className="student-card-tick" aria-hidden="true">
            {'\u2713'}
          </span>
        ) : null}
      </span>
      {meta.length > 0 ? <span className="student-card-meta">{meta.join(' \u00B7 ')}</span> : null}
    </div>
  );
};

export { StudentCard };
export default StudentCard;
