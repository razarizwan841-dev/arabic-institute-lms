import { useEffect, useState } from 'react';
import { useTranslate } from '../../hooks/useTranslate';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { listContactMessages, markContactMessageRead } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import './AdminContactMessages.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
};

const getInitials = (name) => {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const getCategoryLabel = (subject) => {
  const text = String(subject || '').trim();
  if (!text) return 'GENERAL';
  return text.length > 24 ? `${text.slice(0, 24).toUpperCase()}` : text.toUpperCase();
};

const MailIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 6h16v12H4z" />
    <path d="m22 7-9.4 6.5a1 1 0 0 1-1.2 0L2 7" />
  </svg>
);

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 5.17 12.8 19.8 19.8 0 0 1 2.11 4.14 2 2 0 0 1 4.09 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L8.09 10a16 16 0 0 0 5.91 5.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 16.9Z" />
  </svg>
);

const ReplyIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 17 4 12l5-5" />
    <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const CopyIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const AdminContactMessages = () => {
  const t = useTranslate();
  const [filter, setFilter] = useState('all');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null);
  // STEP CARDS-INQ-CONTACT – UI-only expand (poora message), logic/service unchanged
  const [expandedId, setExpandedId] = useState(null);
  const [counts, setCounts] = useState({ all: 0, unread: 0, read: 0 });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = filter === 'all' ? {} : { isRead: filter === 'read' ? 'true' : 'false' };
      const response = await listContactMessages(params);
      const data = response?.data || [];
      setMessages(data);
      if (filter === 'all') {
        const unread = data.filter((item) => !item.isRead).length;
        setCounts({ all: data.length, unread, read: data.length - unread });
      } else if (filter === 'unread') {
        setCounts((prev) => ({ ...prev, unread: data.length }));
      } else if (filter === 'read') {
        setCounts((prev) => ({ ...prev, read: data.length }));
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filter]);

  const handleMarkRead = async (id) => {
    setActionId(id);
    setError(null);
    try {
      await markContactMessageRead(id);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setActionId(null);
    }
  };

  const handleCopy = async (msg) => {
    const value = (msg.email || msg.phone || '').trim();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // no-op: clipboard may be unavailable; no logic/service change
    }
  };

  return (
    <section className="admin-contact-messages">
      <div className="admin-contact-messages-container">
        <div className="glass-card admin-contact-messages-card">
          <div className="admin-contact-messages-header">
            <h1 className="admin-contact-messages-title">{t('admin.contact.title')}</h1>
          </div>

          <div className="admin-contact-messages-filters" aria-label={t('admin.contact.filterAria')}>
            {[
              { key: 'all', label: t('admin.contact.filterAll'), count: counts.all },
              { key: 'unread', label: t('admin.contact.filterUnread'), count: counts.unread },
              { key: 'read', label: t('admin.contact.filterRead'), count: counts.read },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                className={`admin-contact-messages-filter-chip${filter === item.key ? ' is-active' : ''}`}
                onClick={() => setFilter(item.key)}
              >
                <span>{item.label}</span>
                <span className="admin-contact-messages-filter-count">{item.count}</span>
              </button>
            ))}
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || t('admin.contact.loadError')}</Banner>
          ) : null}

          {!loading && !error && messages.length === 0 ? (
            <p className="admin-contact-messages-empty">{t('admin.contact.empty')}</p>
          ) : null}

          {!loading && !error && messages.length > 0 ? (
            <div className="admin-contact-messages-list">
              {messages.map((msg) => {
                const id = msg.id || msg._id;
                const isExpanded = expandedId === id;
                const email = (msg.email || '').trim();
                const phone = (msg.phone || '').trim();
                const messageText = (msg.message || '').trim();
                const subjectText = (msg.subject || '').trim();
                const initials = getInitials(msg.name);
                const categoryLabel = getCategoryLabel(subjectText);
                const isRead = Boolean(msg.isRead);

                return (
                  <article
                    key={id}
                    className={`admin-contact-messages-item admin-contact-card${isExpanded ? ' is-expanded' : ''}`}
                  >
                    <div className="admin-contact-card-top">
                      <div className="admin-contact-card-person">
                        <div className={`admin-contact-card-avatar${isRead ? ' is-read' : ' is-unread'}`} aria-hidden="true">
                          <span>{initials}</span>
                        </div>
                        <div className="admin-contact-card-main">
                          <p className="admin-contact-card-name" title={msg.name || ''}>{msg.name || '—'}</p>
                          <span className="admin-contact-card-date">{formatDate(msg.createdAt)}</span>
                        </div>
                      </div>
                      <span className={`admin-contact-card-pill ${isRead ? 'is-read' : 'is-unread'}`}>
                        {!isRead ? <span className="admin-contact-card-pill-dot" aria-hidden="true" /> : null}
                        {isRead ? 'Read' : 'Unread'}
                      </span>
                    </div>

                    <div className="admin-contact-card-tag-row">
                      <span className="admin-contact-card-tag">{categoryLabel}</span>
                    </div>

                    {messageText ? (
                      <div className="admin-contact-card-message-wrap">
                        <p className={`admin-contact-card-message ${isExpanded ? 'is-expanded' : ''}`}>
                          {messageText}
                        </p>
                        <button
                          type="button"
                          className="admin-contact-card-toggle"
                          onClick={() => setExpandedId((prev) => (prev === id ? null : id))}
                          aria-expanded={isExpanded}
                        >
                          {isExpanded ? t('admin.contact.showLess') : t('admin.contact.showMore')}
                        </button>
                      </div>
                    ) : null}

                    {email || phone ? (
                      <div className="admin-contact-card-contact">
                        {email ? (
                          <a className="admin-contact-card-contact-chip" href={`mailto:${email}`} title={email}>
                            <MailIcon />
                            <span className="admin-contact-card-contact-text">{email}</span>
                          </a>
                        ) : null}
                        {phone ? (
                          <a className="admin-contact-card-contact-chip" href={`tel:${phone}`} title={phone}>
                            <PhoneIcon />
                            <span className="admin-contact-card-contact-text">{phone}</span>
                          </a>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="admin-contact-card-divider" />

                    <div className="admin-contact-card-actions">
                      <div className="admin-contact-card-actions-left">
                        {!isRead ? (
                          <button
                            type="button"
                            className="admin-contact-card-action-btn"
                            disabled={actionId === id}
                            onClick={() => handleMarkRead(id)}
                          >
                            <CheckIcon />
                            <span>{actionId === id ? 'Marking...' : 'Mark Read'}</span>
                          </button>
                        ) : (
                          <span className="admin-contact-card-read-note">
                            <CheckIcon />
                            <span>{t('admin.contact.read')}</span>
                          </span>
                        )}

                        {email ? (
                          <a
                            className="admin-contact-card-action-btn"
                            href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(`Re: ${subjectText || 'Contact message'}`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ReplyIcon />
                            <span>{t('admin.contact.reply')}</span>
                          </a>
                        ) : null}
                      </div>

                      {email || phone ? (
                        <button
                          type="button"
                          className="admin-contact-card-icon-btn"
                          aria-label={t('admin.contact.copy')}
                          title={t('admin.contact.copy')}
                          onClick={() => handleCopy(msg)}
                        >
                          <CopyIcon />
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export { AdminContactMessages };
export default AdminContactMessages;

