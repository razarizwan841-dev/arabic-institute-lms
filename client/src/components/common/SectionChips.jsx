import { useEffect, useRef, useState } from 'react';
import './SectionChips.css';

const getHeaderOffset = () => {
  if (typeof window === 'undefined') return 60;
  return window.innerWidth >= 1024 ? 124 : 60;
};

const SectionChips = ({
  items = [],
  ariaLabel = '',
  className = '',
  sticky = true,
  getOffset,
  onActiveChange,
}) => {
  const ids = items.map((it) => it.id);
  const [activeId, setActiveId] = useState(() => {
    if (typeof window === 'undefined') return ids[0] || '';
    const hash = window.location.hash.replace('#', '');
    return hash && ids.includes(hash) ? hash : (ids[0] || '');
  });
  const barRef = useRef(null);
  const chipRefs = useRef({});
  const clickingRef = useRef(false);
  const clickTimerRef = useRef(null);

  const offsetFn = typeof getOffset === 'function' ? getOffset : () => {
    const headerH = getHeaderOffset();
    const chipsH = barRef.current?.offsetHeight || 0;
    return headerH + chipsH + 8;
  };

  const scrollToId = (id, behavior) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const top = el.getBoundingClientRect().top + window.scrollY - offsetFn();
    window.scrollTo({ top: Math.max(top, 0), behavior: reduce ? 'auto' : (behavior || 'smooth') });
  };

  const setActive = (id) => {
    setActiveId((prev) => (prev === id ? prev : id));
  };

  const handleClick = (id) => {
    clickingRef.current = true;
    setActive(id);
    scrollToId(id, 'smooth');
    try {
      window.history.replaceState(null, '', `#${id}`);
    } catch {
      // ignore
    }
    if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current);
    clickTimerRef.current = window.setTimeout(() => { clickingRef.current = false; }, 500);
  };

  // Sync on hash load / items change
  useEffect(() => {
    if (ids.length === 0) return;
    const hash = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
    if (hash && ids.includes(hash)) {
      setActive(hash);
      const t = window.setTimeout(() => scrollToId(hash, 'auto'), 60);
      return () => window.clearTimeout(t);
    }
    setActiveId((prev) => (prev && ids.includes(prev) ? prev : ids[0]));
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join('|')]);

  // Scroll-spy via IntersectionObserver
  useEffect(() => {
    if (ids.length === 0) return undefined;
    const visible = new Map();

    const pick = () => {
      if (clickingRef.current) return;
      const offset = offsetFn();
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= offset + 8) current = id;
      }
      if (visible.size > 0) {
        let best = null;
        for (const [id, ratio] of visible.entries()) {
          if (!ratio) continue;
          const el = document.getElementById(id);
          if (!el) continue;
          const top = el.getBoundingClientRect().top;
          if (!best || Math.abs(top - offset) < Math.abs(best.top - offset)) {
            best = { id, top };
          }
        }
        if (best && ids.includes(best.id)) current = best.id;
      }
      setActiveId((prev) => {
        if (prev === current) return prev;
        try { window.history.replaceState(null, '', `#${current}`); } catch { /* ignore */ }
        return current;
      });
    };

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const id = entry.target.id;
        if (entry.isIntersecting) visible.set(id, entry.intersectionRatio);
        else visible.delete(id);
      }
      pick();
    }, {
      root: null,
      rootMargin: `-${Math.round(getHeaderOffset())}px 0px -55% 0px`,
      threshold: [0, 0.1, 0.25],
    });

    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    window.addEventListener('scroll', pick, { passive: true });
    window.addEventListener('resize', pick);
    pick();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', pick);
      window.removeEventListener('resize', pick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join('|')]);

  // Keep active chip visible in bar
  useEffect(() => {
    const chip = chipRefs.current[activeId];
    const bar = barRef.current;
    if (!chip || !bar) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      chip.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
    } catch {
      // ignore
    }
  }, [activeId]);

  useEffect(() => () => { if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current); }, []);

  useEffect(() => {
    if (typeof onActiveChange === 'function') onActiveChange(activeId);
  }, [activeId, onActiveChange]);

  if (!items || items.length === 0) return null;

  return (
    <div
      className={`section-chips-bar${sticky ? ' is-sticky' : ''}${className ? ` ${className}` : ''}`}
      ref={barRef}
      aria-label={ariaLabel}
    >
      <div className="section-chips-inner" role="tablist">
        {items.map((item) => (
          <button
            key={item.id}
            ref={(el) => { chipRefs.current[item.id] = el; }}
            type="button"
            role="tab"
            aria-selected={activeId === item.id}
            aria-current={activeId === item.id ? 'true' : undefined}
            className={`section-chip${activeId === item.id ? ' is-active' : ''}`}
            onClick={() => handleClick(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export { SectionChips };
