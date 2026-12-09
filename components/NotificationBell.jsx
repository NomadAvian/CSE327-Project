import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
} from '../../../api-blog.js';
import './NotificationBell.css';

function describe(notification) {
  const action = notification.type === 'post_updated' ? 'updated' : 'published';
  return `${notification.actor_name} ${action} “${notification.post_title}”`;
}

// The observer's side of the Observer pattern in the browser:
// it keeps a live connection open and gets told when someone you follow publishes.
// `onSelectPost(postId)` is called when a notification is clicked.
export default function NotificationBell({ onSelectPost }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');
  const rootRef = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchNotifications();
      setItems(data.notifications);
      setUnread(data.unread);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  // Load what is already saved, then listen for new ones.
  useEffect(() => {
    refresh();
    return subscribeToNotifications({
      onNotification: (notification) => {
        setItems((current) => [notification, ...current.filter((item) => item.id !== notification.id)].slice(0, 30));
        setUnread((count) => count + 1);
      },
      onOpen: refresh, // after a reconnect, catch up on anything missed
    });
  }, [refresh]);

  // Close the panel on outside click or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const handleDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  async function openItem(notification) {
    setOpen(false);
    if (!notification.read_at) {
      try {
        await markNotificationRead(notification.id);
        setItems((current) => current.map((item) => (
          item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item
        )));
        setUnread((count) => Math.max(0, count - 1));
      } catch {
        // the post still opens; the notification stays unread
      }
    }
    onSelectPost?.(notification.post_id);
  }

  async function markAll() {
    try {
      await markAllNotificationsRead();
      const now = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? now })));
      setUnread(0);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="notification-bell" ref={rootRef}>
      <button
        type="button"
        className="notification-bell__button"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <path
            d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6.5H4c.5-1 2-2.5 2-6.5Zm4 9.5a2 2 0 0 0 4 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {unread > 0 && <span className="notification-bell__badge">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <div className="notification-bell__panel" role="region" aria-label="Notifications">
          <div className="notification-bell__panel-header">
            <strong>Notifications</strong>
            <button type="button" className="notification-bell__link" onClick={markAll} disabled={unread === 0}>
              Mark all as read
            </button>
          </div>

          {error && <p className="notification-bell__error" role="alert">{error}</p>}

          {items.length === 0 ? (
            <p className="notification-bell__empty">
              No notifications yet. Follow authors to hear about their new posts.
            </p>
          ) : (
            <ul className="notification-bell__list">
              {items.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    className={`notification-bell__item${notification.read_at ? '' : ' notification-bell__item--unread'}`}
                    onClick={() => openItem(notification)}
                  >
                    <span>{describe(notification)}</span>
                    <span className="notification-bell__time">
                      {new Date(notification.created_at).toLocaleString()}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
