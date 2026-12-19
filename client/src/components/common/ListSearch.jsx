import './ListSearch.css';

// STEP CARDS-SEARCH – poore admin portal ki list pages par EK hi search input.
// Controlled component: value + onChange (string) pass karein; filtering page
// khud kare — `matchesQuery` helper se (utils/normalizeText.js, normalizeText
// based: case/diacritics/Urdu variants tolerant).
// (matchesQuery yahan nahi, kyunki file sirf component export kare –
// react-refresh only-export-components warning nahi chahiye.)
const ListSearch = ({
  id,
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel,
  className = '',
}) => (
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
      placeholder={placeholder}
      aria-label={ariaLabel || placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>
);

export { ListSearch };
export default ListSearch;
