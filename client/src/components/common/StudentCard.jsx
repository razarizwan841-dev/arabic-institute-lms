import './StudentCard.css';

// UX-S2-STUDENT-CARD – student picker results ke liye detailed card (client-only).
// Props:
//   student : option object – zaroori { id, name }; agar data mein ho to
//             level (level | confirmedLevel), mode (mode | classMode),
//             batches (batches[] | batches | batchCount | batchId) aur
//             status (status | isLocked | accountStatus) bhi.
//   selected: chune ja chuke student ka visual tick.
//   onSelect: click/tap par yahi option StudentPicker ko deta hai (handleSelect).
// Data optional hai: level/mode/batches/status na aayein to sirf naam + chip
// (listStudentOptions sirf { id, name } deta hai). Email/phone kabhi nahi.
// Mobile-first 360px, touch target 44px+, glass theme variables.

const MODE_LABELS = { group: 'Group', one_to_one: '1-to-1' };

const WARN_STATUS = /lock|suspend|inactive|block|reject/i;

const getLevel = (student) => {
  const value = student.level ?? student.confirmedLevel;
  return value === undefined || value === null || value === '' ? null : value;
};

const getMode = (student) => {
  const value = student.mode ?? student.classMode;
  return typeof value === 'string' && value ? MODE_LABELS[value] || value : null;
};

const getBatchCount = (student) => {
  if (Array.isArray(student.batches)) return student.batches.length;
  if (typeof student.batches === 'number') return student.batches;
  if (typeof student.batchCount === 'number') return student.batchCount;
  if (student.batchId) return 1;
  return null;
};

const getStatus = (student) => {
  if (typeof student.status === 'string' && student.status) return student.status;
  if (typeof student.isLocked === 'boolean') return student.isLocked ? 'Locked' : 'Active';
  if (typeof student.accountStatus === 'string' && student.accountStatus) {
    return student.accountStatus === 'active' ? 'Active' : student.accountStatus;
  }
  return null;
};

const StudentCard = ({ student, selected = false, onSelect }) => {
  const name = student?.name || '';
  const status = student ? getStatus(student) : null;
  const level = student ? getLevel(student) : null;
  const mode = student ? getMode(student) : null;
  const batches = student ? getBatchCount(student) : null;

  const meta = [];
  if (level !== null) meta.push(`Level ${level}`);
  if (mode) meta.push(mode);
  if (batches !== null) meta.push(`${batches} ${batches === 1 ? 'batch' : 'batches'}`);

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
              WARN_STATUS.test(status) ? ' student-card-status--warn' : ' student-card-status--ok'
            }`}
          >
            {status}
          </span>
        ) : null}
        {selected ? (
          <span className="student-card-tick" aria-hidden="true">
            ✓
          </span>
        ) : null}
      </span>
      {meta.length > 0 ? <span className="student-card-meta">{meta.join(' · ')}</span> : null}
    </div>
  );
};

export { StudentCard };
export default StudentCard;
