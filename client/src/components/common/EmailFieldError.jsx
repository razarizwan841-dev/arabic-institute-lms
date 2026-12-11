import './EmailFieldError.css';

// STEP EMAIL-S2: email field error message + one-click typo suggestion accept.
// error: emailValidationError() ka message (e.g. 'Email is not valid. Did you mean riz@gmail.com?')
// suggestion: emailTypoSuggestion() ka value (e.g. 'riz@gmail.com') — message ke andar
// us suggestion ko clickable banata hai, click par email field update ho jata hai.
const EmailFieldError = ({ error, suggestion = '', onAccept, className = '' }) => {
  if (!error) return null;

  const index = suggestion ? error.indexOf(suggestion) : -1;
  const classNames = ['email-field-error', className].filter(Boolean).join(' ');

  return (
    <p className={classNames}>
      {index === -1 ? (
        error
      ) : (
        <>
          {error.slice(0, index)}
          <button type="button" className="email-field-error-suggestion" onClick={onAccept}>
            {suggestion}
          </button>
          {error.slice(index + suggestion.length)}
        </>
      )}
    </p>
  );
};

export { EmailFieldError };
