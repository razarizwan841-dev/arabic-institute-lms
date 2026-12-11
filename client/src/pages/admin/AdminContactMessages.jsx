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
  return date.toLocaleString();
};

const AdminContactMessages = () => {
  const [filter, setFilter] = useState('all');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null);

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
                return (
                  <div key={id} className="admin-contact-messages-item">
                    <p className="admin-contact-messages-item-text">Name: {msg.name}</p>
                    <p className="admin-contact-messages-item-text">Email: {msg.email}</p>
                    {msg.phone ? <p className="admin-contact-messages-item-text">Phone: {msg.phone}</p> : null}
                    {msg.subject ? <p className="admin-contact-messages-item-text">Subject: {msg.subject}</p> : null}
                    <p className="admin-contact-messages-item-text">Message: {msg.message}</p>
                    <p className="admin-contact-messages-item-text">Date: {formatDate(msg.createdAt)}</p>
                    <p className="admin-contact-messages-item-text">Status: {msg.isRead ? 'Read' : 'Unread'}</p>
                    {!msg.isRead ? (
                      <Button variant="primary" disabled={actionId === id} onClick={() => handleMarkRead(id)}>
                        {actionId === id ? 'Marking...' : 'Mark read'}
                      </Button>
                    ) : null}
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