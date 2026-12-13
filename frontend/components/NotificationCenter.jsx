
import { useEffect, useRef, useState } from 'react';
import {
  listNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../api.js';
import './NotificationCenter.css';

function notificationMessage(notification) {
  switch (notification.type) {
    case 'post_published':
      return `${notification.actor} published a new post: "${notification.post_title}"`;

    case 'post_updated':
      return `${notification.actor} updated a post you bookmarked: "${notification.post_title}"`;

    case 'post_unpublished':
      return `${notification.actor} unpublished a post you bookmarked: "${notification.post_title}"`;

    default:
      return 'You have a new notification.';
  }
}

export default function NotificationCenter() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [popup, setPopup] = useState(null);
  const knownIds = useRef(new Set());

  const unreadCount = notifications.filter(
    (notification) => !notification.read_at
  ).length;

  useEffect(() => {
    let active = true;

    async function loadNotifications() {
      try {
        const data = await listNotifications();

        if (!active) return;

        const newNotifications = data.filter(
          (item) => !knownIds.current.has(String(item.id))
        );

        // The first request initializes the notification history.
        if (knownIds.current.size > 0 && newNotifications.length > 0) {
          setPopup(newNotifications[0]);

          window.setTimeout(() => {
            setPopup(null);
          }, 5000);
        }

        data.forEach((item) => {
          knownIds.current.add(String(item.id));
        });

        setNotifications(data);
      } catch (error) {
        console.error('Could not load notifications:', error);
      }
    }

    loadNotifications();

    const interval = window.setInterval(loadNotifications, 10000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  async function handleRead(id) {
    try {
      await markNotificationAsRead(id);

      setNotifications((current) =>
        current.map((item) =>
          String(item.id) === String(id)
            ? { ...item, read_at: new Date().toISOString() }
            : item
        )
      );
    } catch (error) {
      console.error('Could not mark notification as read:', error);
    }
  }

  async function handleOpen(item) {
    if (!item.read_at) await handleRead(item.id);
    // an unpublished post is no longer viewable, so stay put
    if (item.type === 'post_unpublished') return;
    window.location.href = `/blog?post=${item.post_id}`;
  }

  async function handleReadAll() {
    try {
      await markAllNotificationsAsRead();

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          read_at: item.read_at || new Date().toISOString(),
        }))
      );
    } catch (error) {
      console.error('Could not mark all notifications as read:', error);
    }
  }

  return (
    <div className="notification-center">
      
      <button
        className="notification-bell"
        onClick={() => setOpen((value) => !value)}
        aria-label="Notifications"
        title="Notifications"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M9 3V2" />
          <path d="M15 3V2" />
          <path d="M9 8h6" />
          <path d="M9 12h6" />
          <path d="M9 16h4" />
        </svg>

        {unreadCount > 0 && (
          <span className="notification-count">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>


      {open && (
        <div className="notification-panel">
          <div className="notification-header">
            <strong>Notifications</strong>

            {unreadCount > 0 && (
              <button onClick={handleReadAll}>
                Mark all as read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="notification-empty">
              No notifications yet.
            </p>
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                className={`notification-item ${
                  item.read_at ? 'read' : 'unread'
                }`}
                onClick={() => handleOpen(item)}
              >
                <span>{notificationMessage(item)}</span>
                <small>
                  {new Date(item.created_at).toLocaleString()}
                </small>
              </button>
            ))
          )}
        </div>
      )}

      {popup && (
        <div className="notification-popup">
          <strong>New notification</strong>
          <p>{notificationMessage(popup)}</p>
        </div>
      )}
    </div>
  );
}