import { useTranslate } from '../../hooks/useTranslate';
import './ListSearch.css';

const ListSearch = ({
  id,
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = '',
}) => {
  const t = useTranslate();
  const resolvedPlaceholder = placeholder || t('portal.common.searchPlaceholder');
  const resolvedAriaLabel = ariaLabel || resolvedPlaceholder;

  return (
    <label
      className={`list-search${className ? ` ${className}` : ''}`}
      htmlFor={id}
    >
      <svg
        className="list-search-ico"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.6-3.6" />
      </svg>
      <input
        id={id}
        type="search"
        className="list-search-input"
        placeholder={resolvedPlaceholder}
        aria-label={resolvedAriaLabel}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
};

export { ListSearch };
export default ListSearch;
