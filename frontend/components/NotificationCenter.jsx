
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
  const rootRef = useRef(null);

  const unreadCount = notifications.filter(
    (notification) => !notification.read_at
  ).length;

  // The bell only opens the panel. Outside clicks and Escape close it.
  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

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
    <div className="notification-center" ref={rootRef}>
      
      <button
        className="notification-bell"
        onClick={() => setOpen(true)}
        aria-label="Notifications"
        aria-haspopup="true"
        aria-expanded={open}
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
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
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