import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { Banner } from '../common/Banner';
import { Loader } from '../common/Loader';
import { Button } from '../common/Button';
import { getNotifications, markAsRead, markAllAsRead } from '../../services/notificationService';
import './NotificationList.css';

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString();
};

const NotificationList = ({ onClose, id }) => {
  const { setUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getNotifications({ limit: 20 });
      setNotifications(response?.data || []);
    } catch (err) {
      setError(err?.message || 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (notification) => {
    if (!notification || notification.isRead) return;
    try {
      await markAsRead(notification._id || notification.id);
      setNotifications((prev) =>
        prev.map((item) =>
          (item._id || item.id) === (notification._id || notification.id)
            ? { ...item, isRead: true }
            : item
        )
      );
      if (typeof setUnreadCount === 'function') {
        setUnreadCount((prev) => (prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      // Keep list usable; surface nothing blocking.
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllAsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      if (typeof setUnreadCount === 'function') {
        setUnreadCount(0);
      }
    } catch (err) {
      setError(err?.message || 'Could not mark all as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemClick = (notification) => {
    handleMarkRead(notification);
    if (notification.link) {
      window.location.assign(notification.link);
    }
    if (onClose) onClose();
  };

  return (
    <div className="notification-list" id={id} role="dialog" aria-label="Notifications">
      <div className="notification-list-header">
        <h3 className="notification-list-title">Notifications</h3>
        <button type="button" className="notification-list-mark-all" onClick={handleMarkAll} disabled={markingAll}>
          {markingAll ? 'Marking...' : 'Mark all as read'}
        </button>
      </div>

      {loading ? (
        <div className="notification-list-loading">
          <Loader />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="notification-list-error">
          <Banner type="error">{error}</Banner>
          <Button variant="ghost" onClick={load}>Retry</Button>
        </div>
      ) : null}

      {!loading && !error && notifications.length === 0 ? (
        <p className="notification-list-empty">No notifications</p>
      ) : null}

      {!loading && !error && notifications.length > 0 ? (
        <ul className="notification-list-items">
          {notifications.map((notification) => {
            const id = notification._id || notification.id;
            return (
              <li
                key={id}
                className={`notification-list-item${notification.isRead ? '' : ' is-unread'}`}
                onClick={() => handleItemClick(notification)}
              >
                <div className="notification-list-item-title">{notification.title}</div>
                <div className="notification-list-item-message">{notification.message}</div>
                {notification.senderName ? (
                  <div className="notification-list-item-sender">
                    From: {notification.senderName} ({notification.senderRole})
                  </div>
                ) : null}
                <div className="notification-list-item-time">{formatDate(notification.createdAt)}</div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
};

export { NotificationList };
export default NotificationList;
