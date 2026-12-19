import './PortalCard.css';

// STEP CARDS-SEARCH – poore admin portal ki list pages par EK hi card design:
// bold naam + status pill (right) + meta chips + optional body/actions.
// Tap area 44px+ (min-height); onClick do par card khud tappable ban jata hai
// (role="button", Enter/Space se bhi chalta hai) — actions ke andar ke buttons
// waise bhi alag rehte hain (stopPropagation page khud lagata hai).
// Light/dark: saare colors theme variables se (warn/danger ke alawa, jo
// pehle se poore codebase mein hex hain).
const handleKeyDown = (event, onClick) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  // Agar focus andar ke kisi control (button/input) par hai to uska default
  // activation mat roko — warna Enter/Space card ka onClick fire karega aur
  // inner button ka click cancel ho jayega (Delete → Edit jaisi galti).
  const target = event.target;
  if (
    target !== event.currentTarget
    && typeof target?.closest === 'function'
    && target.closest('button, a, input, select, textarea, [role="button"]')
  ) {
    return;
  }
  event.preventDefault();
  onClick(event);
};

const PortalCard = ({
  title,
  status,
  tone = 'muted',
  chips = [],
  children,
  actions,
  onClick,
  selected,
  dimmed = false,
  className = '',
  ...rest
}) => {
  const tappable = typeof onClick === 'function';
  const classes = [
    'portal-card',
    tappable ? 'is-tappable' : '',
    selected === true ? 'is-selected' : '',
    dimmed ? 'is-dimmed' : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <div
      className={classes}
      role={tappable ? 'button' : undefined}
      tabIndex={tappable ? 0 : undefined}
      aria-pressed={selected === undefined ? undefined : String(selected)}
      onClick={onClick}
      onKeyDown={tappable ? (event) => handleKeyDown(event, onClick) : undefined}
      {...rest}
    >
      <div className="portal-card-head">
        <span className="portal-card-title">{title}</span>
        {status ? (
          <span className={`portal-card-status portal-card-status--${tone}`}>
            {status}
          </span>
        ) : null}
      </div>

      {chips.filter(Boolean).length > 0 ? (
        <div className="portal-card-chips">
          {chips.filter(Boolean).map((chip, index) => (
            <span key={`${String(chip)}-${index}`} className="portal-card-chip">
              {chip}
            </span>
          ))}
        </div>
      ) : null}

      {children ? <div className="portal-card-body">{children}</div> : null}

      {actions ? <div className="portal-card-actions">{actions}</div> : null}
    </div>
  );
};

export { PortalCard };
export default PortalCard;
