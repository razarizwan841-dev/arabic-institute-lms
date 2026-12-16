import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { normalizeText } from '../../utils/normalizeText';
import { StudentCard } from './StudentCard';
import './StudentPicker.css';

// UX-S2-STUDENTS / UX-S2-PICKER – searchable student combobox (client-only, koi naya endpoint nahi).
// options: listStudentOptions() ke [{ id, name }].
// mode: 'single' (1-to-1) ya 'multi' (group) – dono same component.
// selected: selected student ids ki array (wahi assignStudents state).
// onChange: nayi ids array – parent apni state + validation khud sambhalta hai.
// UX-S2-PICKER behaviour:
//   multi (group): unlimited selection (koi count limit / koi soft warning nahi).
//     Select par input khali + search results dobara khuli; selected students
//     chips mein upar (har chip par × remove) aur results mein dobara nahi.
//   single (1-to-1): select par input mein naam + search band. Naya student
//     chunne se pehle chip ka × dabana zaroori.
const MAX_RESULTS = 20;

const StudentPicker = ({
  mode = 'multi',
  options = [],
  selected = [],
  onChange,
  invalid = false,
  id,
}) => {
  const generatedId = useId();
  const baseId = id || generatedId;

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const listRef = useRef(null);

  const selectedIds = useMemo(() => new Set(selected), [selected]);

  // Selected students (chips + single mode ka input label)
  const selectedOptions = useMemo(
    () => selected.map((sid) => options.find((option) => option.id === sid)).filter(Boolean),
    [selected, options],
  );

  // Single mode + student selected → input locked: naam dikhta hai, search band.
  const singleLocked = mode === 'single' && selectedOptions.length > 0;

  // Client-side search: normalizeText se lowercase/diacritics-free match.
  // Selected students (dono modes) list mein dobara nahi aate.
  // MAX_RESULTS slice → 1000 students par bhi DOM chhoti rehti hai.
  const results = useMemo(() => {
    const normalizedQuery = normalizeText(query);
    return options
      .filter((option) => !selectedIds.has(option.id))
      .filter((option) => !normalizedQuery || normalizeText(option.name).includes(normalizedQuery))
      .slice(0, MAX_RESULTS);
  }, [options, query, selectedIds]);

  // Keyboard se active option ko list ke andar rakho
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
    // Group: input khali + list dobara khuli (dusra student search karne ke liye)
    setQuery('');
    setOpen(true);
    setActiveIndex(-1);
  };

  const handleRemove = (studentId) => {
    onChange?.(selected.filter((sid) => sid !== studentId));
  };

  const handleKeyDown = (event) => {
    // Single mode + student selected: list band hai, naya student sirf chip × se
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
      // List khuli ho to Enter form submit na kare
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

  // Single mode (locked): input mein selected student ka naam
  const inputValue = singleLocked ? selectedOptions[0].name : query;

  return (
    <div className="student-picker">
      {/* Selected students chips (dono modes) – X se remove */}
      {selectedOptions.length > 0 ? (
        <ul className="student-picker-chips" aria-label="Selected students">
          {selectedOptions.map((option) => (
            <li key={option.id} className="student-picker-chip">
              <span className="student-picker-chip-name">{option.name}</span>
              <button
                type="button"
                className="student-picker-chip-remove"
                aria-label={`${option.name} remove karein`}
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
        placeholder="Naam se dhoondhein"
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
          // Locked single mode: naam dikhta rahe, search khuli na ho
          if (singleLocked) return;
          if (mode === 'single') setQuery('');
          setOpen(true);
          setActiveIndex(-1);
        }}
        onBlur={closeList}
        onKeyDown={handleKeyDown}
      />

      {/* Listbox – results (max 20), mouseDown par default rok taake blur se pehle click chale */}
      {open ? (
        results.length > 0 ? (
          <ul
            id={`${baseId}-list`}
            ref={listRef}
            className="student-picker-list"
            role="listbox"
            aria-label="Students"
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
                {/* UX-S2-STUDENT-CARD – naam + status + Level · Mode · batches
                    (data mein na ho to sirf naam). Click hi select karta hai. */}
                <StudentCard
                  student={option}
                  selected={selectedIds.has(option.id)}
                  onSelect={handleSelect}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="student-picker-empty">Koi student nahi mila</p>
        )
      ) : null}
    </div>
  );
};

export { StudentPicker };
export default StudentPicker;
