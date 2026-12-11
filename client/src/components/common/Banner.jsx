const Banner = ({ type = 'info', children }) => (
  <div className={`banner banner-${type}`}>{children}</div>
);

export { Banner };
