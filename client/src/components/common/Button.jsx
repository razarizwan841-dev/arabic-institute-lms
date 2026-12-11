import './Button.css';

const Button = ({ variant = 'primary', type = 'button', className = '', children, ...rest }) => {
  const classNames = ['btn', `btn-${variant}`, className].filter(Boolean).join(' ');

  return (
    <button type={type} className={classNames} {...rest}>
      {children}
    </button>
  );
};

export { Button };
