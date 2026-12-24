import { Link } from 'react-router-dom';

const NotFound = () => {
  return (
    <section style={{ padding: '48px 16px' }}>
      <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#64748b', letterSpacing: '0.08em' }}>404</p>
        <h1 style={{ margin: '8px 0 0', fontSize: 28, lineHeight: 1.2, fontWeight: 700, color: '#0f172a' }}>Page not found</h1>
        <p style={{ margin: '10px 0 0', fontSize: 14, color: '#475569' }}>The page you are looking for does not exist.</p>
        <Link to="/" style={{ display: 'inline-block', marginTop: 18, padding: '10px 16px', borderRadius: 10, border: '1px solid #cbd5e1', color: '#0f172a', textDecoration: 'none', fontWeight: 600, fontSize: 14 }}>
          Home
        </Link>
      </div>
    </section>
  );
};

export { NotFound };
export default NotFound;
