import { useTranslate } from '../../hooks/useTranslate';
import { formatTime12 } from '../../utils/formatTime';
import './WeekStrip.css';

// WK2 – weekly strip (Sun–Sat) for student/teacher dashboards.
// "Today" and cell dates are computed in the batch timezone (default: first batch's timezone,
// falling back to the browser's local zone) so a late-evening PK date never shows the wrong weekday.

// Fixed at module load (once per session) so render stays pure for the react(purity) lint rule.
const NOW = new Date();

// Calendar date (Y, M, D) of `date` as seen in `timeZone`, e.g. "2026-12-04".
const calendarDateInTz = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month') - 1, day: get('day') };
};

// UTC-midnight Date for a calendar date, so weekday/date math is stable regardless of DST.
const utcDate = (year, month, day) => new Date(Date.UTC(year, month, day));

const weekdayLabel = (index, lang) => {
  const date = new Date(Date.UTC(2023, 0, 1 + index)); // Sunday
  return new Intl.DateTimeFormat(lang || 'en', { weekday: 'short', timeZone: 'UTC' }).format(date);
};

const WeekStrip = ({ batches = [], timezone }) => {
  const t = useTranslate();
  const lang = t.lang;
  const list = Array.isArray(batches) ? batches : [];
  if (list.length === 0) return null;

  const tz = timezone || list.find((batch) => batch.schedule?.timezone)?.schedule?.timezone;

  const { year, month, day } = calendarDateInTz(NOW, tz);
  const today = utcDate(year, month, day);
  const todayIdx = today.getUTCDay();
  const weekStart = utcDate(year, month, day - todayIdx);

  // Every cancelled date across batches, as YYYY-MM-DD (stored at UTC midnight in SCH2).
  const cancelled = new Set();
  for (const batch of list) {
    for (const entry of batch.cancelledDates || []) {
      const value = typeof entry === 'string' ? entry : new Date(entry).toISOString();
      cancelled.add(value.slice(0, 10));
    }
  }

  const cells = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(weekStart.getTime() + offset * 86400000);
    const iso = date.toISOString().slice(0, 10);
    return {
      idx: offset,
      label: weekdayLabel(offset, lang),
      dateNum: new Intl.NumberFormat(lang || 'en', { useGrouping: false }).format(date.getUTCDate()),
      isToday: offset === todayIdx,
      hasClass: list.some((batch) => (batch.schedule?.daysOfWeek || []).includes(offset)),
      isCancelled: cancelled.has(iso),
    };
  });

  const todayIso = today.toISOString().slice(0, 10);
  let aajLine = null;
  if (cancelled.has(todayIso)) {
    aajLine = t('teacher.weekStrip.todayCancelled');
  } else {
    const times = [
      ...new Set(
        list
          .filter((batch) => (batch.schedule?.daysOfWeek || []).includes(todayIdx))
          .map((batch) => batch.schedule)
          .filter(Boolean)
          .map((schedule) => `${formatTime12(schedule.startTime, lang)} – ${formatTime12(schedule.endTime, lang)}`),
      ),
    ];
    if (times.length > 0) aajLine = t('teacher.weekStrip.todayTimes', { times: times.join(', ') });
  }

  return (
    <div className="weekstrip">
      <div className="weekstrip-cells">
        {cells.map((cell) => (
          <div
            key={cell.idx}
            className={[
              'weekstrip-cell',
              cell.isToday ? 'weekstrip-cell--today' : '',
              cell.hasClass ? 'weekstrip-cell--class' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className="weekstrip-cell-day">{cell.label}</span>
            <span className="weekstrip-cell-date">{cell.dateNum}</span>
            {cell.isCancelled ? (
              <span className="weekstrip-cell-dot" aria-label={t('teacher.weekStrip.cancelledLabel')} title={t('teacher.weekStrip.cancelledLabel')} />
            ) : null}
          </div>
        ))}
      </div>
      {aajLine ? <p className="weekstrip-aaj">{aajLine}</p> : null}
    </div>
  );
};

export { WeekStrip };
