import { useEffect, useRef, useState } from 'react';
import { Loader } from '../common/Loader';
import { useTranslate } from '../../hooks/useTranslate';
import { listStudents, listBatches } from '../../services/teacherService';
import './TargetPicker.css';

const TargetPicker = ({ targetType, selected, onSelect, limit = 20 }) => {
  const t = useTranslate();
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
        setError(err?.message || t('teacher.targetPicker.loadError'));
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
  }, [query, targetType, limit, retryToken, t]);

  const handleSelect = (item) => {
    const label = item.name;
    onSelect({ id: item.id, label });
  };

  const handleClear = () => {
    onSelect(null);
  };

  const emptyMessage = targetType === 'student' ? t('teacher.targetPicker.noStudents') : t('teacher.targetPicker.noBatches');
  const searchPlaceholder = targetType === 'student' ? t('teacher.targetPicker.searchStudents') : t('teacher.targetPicker.searchBatches');
  const searchAria = targetType === 'student' ? t('teacher.targetPicker.searchStudentsAria') : t('teacher.targetPicker.searchBatchesAria');
  const listAria = targetType === 'student' ? t('teacher.targetPicker.studentsList') : t('teacher.targetPicker.batchesList');

  return (
    <div className="target-picker">
      <div className="target-picker-search">
        <input
          type="search"
          className="target-picker-input"
          placeholder={searchPlaceholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={searchAria}
        />
        {selected ? (
          <button type="button" className="target-picker-clear" onClick={handleClear} aria-label={t('teacher.targetPicker.clearSelection')}>
            ×
          </button>
        ) : null}
      </div>

      {selected ? (
        <div className="target-picker-selected">
          <span className="target-picker-selected-label">{selected.label}</span>
          <button type="button" className="target-picker-clear" onClick={handleClear} aria-label={t('teacher.targetPicker.clearSelection')}>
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
            {t('teacher.targetPicker.retry')}
          </button>
        </div>
      ) : null}

      {!loading && !error && results.length === 0 ? (
        <p className="target-picker-empty">{emptyMessage}</p>
      ) : null}

      {!loading && !error && results.length > 0 ? (
        <>
          <ul className="target-picker-list" role="listbox" aria-label={listAria}>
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
            <p className="target-picker-more">{t('teacher.targetPicker.showingFirst', { limit: new Intl.NumberFormat(t.lang || 'en').format(limit) })}</p>
          ) : null}
        </>
      ) : null}
    </div>
  );
};

export { TargetPicker };
export default TargetPicker;
