import { useEffect, useRef, useState } from 'react';
import { Loader } from '../common/Loader';
import { listStudents, listBatches } from '../../services/teacherService';
import './TargetPicker.css';

const TargetPicker = ({ targetType, selected, onSelect, limit = 20 }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const requestId = ++requestIdRef.current;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const params = { limit };
        if (query.trim()) {
          params.q = query.trim();
        }

        const fetcher = targetType === 'student' ? listStudents : listBatches;
        const response = await fetcher(params);

        if (requestId !== requestIdRef.current) {
          return;
        }

        setResults(response?.data || []);
      } catch (err) {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setError(err?.message || 'Could not load results. Please try again.');
        setResults([]);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [query, targetType, limit, retryToken]);

  const handleSelect = (item) => {
    const label = targetType === 'student' ? item.name : item.name;
    onSelect({ id: item.id, label });
  };

  const handleClear = () => {
    onSelect(null);
  };

  const emptyMessage = targetType === 'student' ? 'No students found' : 'No batches found';

  return (
    <div className="target-picker">
      <div className="target-picker-search">
        <input
          type="search"
          className="target-picker-input"
          placeholder={targetType === 'student' ? 'Search students...' : 'Search batches...'}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={targetType === 'student' ? 'Search students' : 'Search batches'}
        />
        {selected ? (
          <button type="button" className="target-picker-clear" onClick={handleClear} aria-label="Clear selection">
            ×
          </button>
        ) : null}
      </div>

      {selected ? (
        <div className="target-picker-selected">
          <span className="target-picker-selected-label">{selected.label}</span>
          <button type="button" className="target-picker-clear" onClick={handleClear} aria-label="Clear selection">
            ×
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="target-picker-loading">
          <Loader />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="target-picker-error">
          <span>{error}</span>
          <button type="button" className="target-picker-retry" onClick={() => setRetryToken((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : null}

      {!loading && !error && results.length === 0 ? (
        <p className="target-picker-empty">{emptyMessage}</p>
      ) : null}

      {!loading && !error && results.length > 0 ? (
        <>
          <ul className="target-picker-list" role="listbox" aria-label={targetType === 'student' ? 'Students' : 'Batches'}>
            {results.map((item) => {
              const isSelected = selected?.id === item.id;
              return (
                <li
                  key={item.id}
                  role="option"
                  aria-selected={isSelected}
                  className={`target-picker-item${isSelected ? ' is-selected' : ''}`}
                  onClick={() => handleSelect(item)}
                >
                  <span className="target-picker-item-name">{item.name}</span>
                  {targetType === 'batch' && item.levelName ? (
                    <span className="target-picker-item-meta">{item.levelName}</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {results.length >= limit ? (
            <p className="target-picker-more">Showing first {limit} — refine search</p>
          ) : null}
        </>
      ) : null}
    </div>
  );
};

export { TargetPicker };
export default TargetPicker;
