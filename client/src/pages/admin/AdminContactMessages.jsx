import { useEffect, useState } from 'react';
import { Banner } from '../../components/common/Banner';
import { Loader } from '../../components/common/Loader';
import { Button } from '../../components/common/Button';
import { listContactMessages, markContactMessageRead } from '../../services/adminService';
import '../../components/common/Banner.css';
import '../../components/common/Loader.css';
import '../../components/common/Button.css';
import './AdminContactMessages.css';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
};

const AdminContactMessages = () => {
  const [filter, setFilter] = useState('all');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null);
  // STEP CARDS-INQ-CONTACT – UI-only expand (poora message), logic/service unchanged
  const [expandedId, setExpandedId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = filter === 'all' ? {} : { isRead: filter === 'read' ? 'true' : 'false' };
      const response = await listContactMessages(params);
      setMessages(response?.data || []);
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

  return (
    <section className="admin-contact-messages">
      <div className="admin-contact-messages-container">
        <div className="glass-card admin-contact-messages-card">
          <h1 className="admin-contact-messages-title">Contact Messages</h1>

          <div className="admin-contact-messages-filter">
            <label className="admin-contact-messages-label" htmlFor="contact-filter">Filter</label>
            <select
              id="contact-filter"
              className="admin-contact-messages-input"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All</option>
              <option value="unread">Unread</option>
              <option value="read">Read</option>
            </select>
          </div>

          {loading ? <Loader /> : null}

          {!loading && error ? (
            <Banner type="error">{error?.message || 'We could not load contact messages. Please try again.'}</Banner>
          ) : null}

          {!loading && !error && messages.length === 0 ? (
            <p className="admin-contact-messages-empty">No contact messages</p>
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
                return (
                  <div
                    key={id}
                    className={`admin-contact-messages-item admin-contact-card${isExpanded ? ' is-expanded' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedId((prev) => (prev === id ? null : id))}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setExpandedId((prev) => (prev === id ? null : id));
                      }
                    }}
                    aria-expanded={isExpanded}
                  >
                    <div className="admin-contact-card-top">
                      <div className="admin-contact-card-main">
                        <p className="admin-contact-card-name" title={msg.name || ''}>{msg.name || '—'}</p>
                        <span className="admin-contact-card-date">{formatDate(msg.createdAt)}</span>
                      </div>
                      <span className={`admin-contact-card-pill ${msg.isRead ? 'is-read' : 'is-unread'}`}>
                        {msg.isRead ? 'Read' : 'Unread'}
                      </span>
                    </div>

                    {email || phone ? (
                      <div className="admin-contact-card-contact" onClick={(e) => e.stopPropagation()}>
                        {email ? (
                          <a className="admin-contact-card-contact-link" href={`mailto:${email}`} title={email}>
                            {email}
                          </a>
                        ) : null}
                        {phone ? (
                          <a className="admin-contact-card-contact-link" href={`tel:${phone}`} title={phone}>
                            {phone}
                          </a>
                        ) : null}
                      </div>
                    ) : null}

                    {subjectText || messageText ? (
                      <div className="admin-contact-card-meta">
                        {subjectText ? (
                          <div className="admin-contact-card-meta-item">
                            <span className="admin-contact-card-meta-label">Subject</span>
                            <span className="admin-contact-card-meta-value" title={subjectText}>{subjectText}</span>
                          </div>
                        ) : null}
                        {messageText ? (
                          <div className="admin-contact-card-meta-item">
                            <span className="admin-contact-card-meta-label">Message</span>
                            <span className={`admin-contact-card-meta-value admin-contact-card-meta-message ${isExpanded ? 'is-expanded' : ''}`}>
                              {messageText}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="admin-contact-card-actions" onClick={(e) => e.stopPropagation()}>
                      {!msg.isRead ? (
                        <Button variant="primary" disabled={actionId === id} onClick={() => handleMarkRead(id)}>
                          {actionId === id ? 'Marking...' : 'Mark read'}
                        </Button>
                      ) : (
                        <span className="admin-contact-card-read-note">Read</span>
                      )}
                    </div>
                  </div>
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