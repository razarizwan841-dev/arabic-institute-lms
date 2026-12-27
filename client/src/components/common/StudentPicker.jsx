import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { normalizeText } from '../../utils/normalizeText';
import { StudentCard } from './StudentCard';
import './StudentPicker.css';

// REVIEW: Portal i18n strings - verify Urdu/Arabic with native review.
// UX-S2-STUDENTS / UX-S2-PICKER - searchable student combobox (client-only, no new endpoint).
// options: [{ id, name }] from listStudentOptions().
// mode: 'single' (1-to-1) or 'multi' (group).
// selected: selected student ids array.
// onChange: new ids array.
const MAX_RESULTS = 20;

const StudentPicker = ({
  mode = 'multi',
  options = [],
  selected = [],
  onChange,
  invalid = false,
  id,
}) => {
  const t = useTranslate();
  const generatedId = useId();
  const baseId = id || generatedId;

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const listRef = useRef(null);

  const selectedIds = useMemo(() => new Set(selected), [selected]);

  const selectedOptions = useMemo(
    () => selected.map((sid) => options.find((option) => option.id === sid)).filter(Boolean),
    [selected, options],
  );

  // Single mode + student selected -> input locked: name shown, search closed.
  const singleLocked = mode === 'single' && selectedOptions.length > 0;

  const results = useMemo(() => {
    const normalizedQuery = normalizeText(query);
    return options
      .filter((option) => !selectedIds.has(option.id))
      .filter((option) => !normalizedQuery || normalizeText(option.name).includes(normalizedQuery))
      .slice(0, MAX_RESULTS);
  }, [options, query, selectedIds]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const active = listRef.current?.querySelector('[data-active="true"]');
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  const closeList = () => {
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
  };

  const handleSelect = (option) => {
    if (mode === 'single') {
      onChange?.([option.id]);
      closeList();
      return;
    }
    onChange?.([...selected, option.id]);
    setQuery('');
    setOpen(true);
    setActiveIndex(-1);
  };

  const handleRemove = (studentId) => {
    onChange?.(selected.filter((sid) => sid !== studentId));
  };

  const handleKeyDown = (event) => {
    if (singleLocked) {
      if (event.key === 'Escape') closeList();
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(event.key === 'ArrowDown' ? 0 : Math.max(results.length - 1, 0));
        return;
      }
      if (results.length === 0) return;
      setActiveIndex((prev) => {
        const last = results.length - 1;
        if (event.key === 'ArrowDown') return prev >= last ? 0 : prev + 1;
        return prev <= 0 ? last : prev - 1;
      });
      return;
    }

    if (event.key === 'Enter') {
      if (!open) return;
      event.preventDefault();
      if (activeIndex >= 0 && results[activeIndex]) {
        handleSelect(results[activeIndex]);
      } else if (normalizeText(query) && results.length > 0) {
        handleSelect(results[0]);
      }
      return;
    }

    if (event.key === 'Escape') {
      if (open) event.preventDefault();
      closeList();
    }
  };

  const inputValue = singleLocked ? selectedOptions[0].name : query;

  return (
    <div className="student-picker">
      {selectedOptions.length > 0 ? (
        <ul className="student-picker-chips" aria-label={t('portal.studentPicker.selectedStudents')}>
          {selectedOptions.map((option) => (
            <li key={option.id} className="student-picker-chip">
              <span className="student-picker-chip-name">{option.name}</span>
              <button
                type="button"
                className="student-picker-chip-remove"
                aria-label={t('portal.studentPicker.remove', { name: option.name })}
                onClick={() => handleRemove(option.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <input
        type="text"
        className="student-picker-input"
        placeholder={t('portal.studentPicker.searchPlaceholder')}
        autoComplete="off"
        readOnly={singleLocked}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${baseId}-list`}
        aria-autocomplete="list"
        aria-activedescendant={
          open && activeIndex >= 0 && results[activeIndex]
            ? `${baseId}-option-${activeIndex}`
            : undefined
        }
        aria-invalid={invalid ? 'true' : undefined}
        value={inputValue}
        onChange={(event) => {
          if (singleLocked) return;
          setQuery(event.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onFocus={() => {
          if (singleLocked) return;
          if (mode === 'single') setQuery('');
          setOpen(true);
          setActiveIndex(-1);
        }}
        onBlur={closeList}
        onKeyDown={handleKeyDown}
      />

      {open ? (
        results.length > 0 ? (
          <ul
            id={`${baseId}-list`}
            ref={listRef}
            className="student-picker-list"
            role="listbox"
            aria-label={t('portal.studentPicker.studentsList')}
            onMouseDown={(event) => event.preventDefault()}
          >
            {results.map((option, index) => (
              <li
                key={option.id}
                id={`${baseId}-option-${index}`}
                role="option"
                aria-selected={selectedIds.has(option.id)}
                data-active={index === activeIndex ? 'true' : undefined}
                className={`student-picker-option${index === activeIndex ? ' is-active' : ''}`}
              >
                <StudentCard
                  student={option}
                  selected={selectedIds.has(option.id)}
                  onSelect={handleSelect}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="student-picker-empty">{t('portal.studentPicker.noResults')}</p>
        )
      ) : null}
    </div>
  );
};

export { StudentPicker };
export default StudentPicker;
