import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslate } from '../../hooks/useTranslate';
import { PUBLIC_LINKS } from '../../config/publicLinks';
import './SideActions.css';

const IconPlus = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const IconAdmission = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

const IconWhatsApp = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.21 8.21 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.84-.2-.49-.4-.42-.56-.43h-.47c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.9 2.4 1.02 2.56c.12.17 1.75 2.67 4.25 3.74.59.26 1.06.41 1.42.52.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.23-.17-.48-.29z" />
  </svg>
);

const IconFacebook = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46H15.2c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z" />
  </svg>
);

const IconCall = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12.81 19.79 19.79 0 0 1 1.08 4.16 2 2 0 0 1 3.06 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L7.09 10a16 16 0 0 0 6.91 6.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 17.92z" />
  </svg>
);

const SideActions = () => {
  const t = useTranslate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const mainBtnRef = useRef(null);

  // close on route change (render-time adjustment)
  const [prevPath, setPrevPath] = useState(pathname);
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    if (open) setOpen(false);
  }

  // close on outside click + Esc
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        if (mainBtnRef.current) mainBtnRef.current.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // close when drawer opens
  useEffect(() => {
    if (!open) return undefined;
    const body = document.body;
    const obs = new MutationObserver(() => {
      if (body.classList.contains('public-drawer-open')) setOpen(false);
    });
    obs.observe(body, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, [open]);

  const whatsappMessage = t('public.layout.whatsappMessage');
  const whatsappHref = `${PUBLIC_LINKS.whatsappUrl}?text=${encodeURIComponent(whatsappMessage)}`;

  const actions = [
    { key: 'admission', label: t('public.layout.admission'), to: '/admission', icon: <IconAdmission />, kind: 'admission' },
    { key: 'whatsapp', label: t('public.layout.whatsapp'), href: whatsappHref, icon: <IconWhatsApp />, kind: 'whatsapp', external: true },
    ...(PUBLIC_LINKS.facebookUrl ? [{ key: 'facebook', label: t('public.layout.facebook'), href: PUBLIC_LINKS.facebookUrl, icon: <IconFacebook />, kind: 'facebook', external: true }] : []),
    { key: 'call', label: t('public.layout.call'), href: PUBLIC_LINKS.phoneTel, icon: <IconCall />, kind: 'call' },
  ];

  return (
    <div className={`fab-wrap public-side-actions${open ? ' is-open' : ''}`} ref={wrapRef}>
      <div className="fab-actions" aria-hidden={!open}>
        {actions.map((action, index) => {
          const style = { transitionDelay: open ? `${index * 40}ms` : '0ms' };
          const common = {
            className: `fab-action fab-action--${action.kind}`,
            onClick: () => setOpen(false),
            tabIndex: open ? 0 : -1,
            style,
          };
          return (
            <div className="fab-action-row" key={action.key} style={style}>
              <span className="fab-label">{action.label}</span>
              {action.to ? (
                <Link {...common} to={action.to} aria-label={action.label}>
                  <span className="fab-action-icon">{action.icon}</span>
                </Link>
              ) : (
                <a
                  {...common}
                  href={action.href}
                  aria-label={action.label}
                  target={action.external ? '_blank' : undefined}
                  rel={action.external ? 'noreferrer' : undefined}
                >
                  <span className="fab-action-icon">{action.icon}</span>
                </a>
              )}
            </div>
          );
        })}
      </div>

      <button
        ref={mainBtnRef}
        type="button"
        className={`fab-main${open ? ' is-open' : ''}`}
        aria-label={open ? t('public.fab.close') : t('public.fab.open')}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="fab-main-icon">
          <IconPlus />
        </span>
      </button>
    </div>
  );
};

export { SideActions };
