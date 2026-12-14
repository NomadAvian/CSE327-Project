import { getPool } from '../src/config/db.js';

// minimum gap between 'post updated' notifications for the same post and recipient
const UPDATE_NOTIFICATION_COOLDOWN_MINUTES = 30;

export const NotificationService = {
  async createForEvent({ type, actorId, postId }) {
    if (!['post_published', 'post_updated', 'post_unpublished'].includes(type)) {
      throw new Error('Invalid notification type');
    }

    let recipientQuery;
    let params;

    if (type === 'post_published') {
      recipientQuery = `
        SELECT follower_id AS recipient_id
        FROM follows
        WHERE author_id = ?
          AND follower_id <> ?
      `;
      params = [actorId, actorId];
    } else if (type === 'post_updated') {
      // Autosave updates a published post on every pause in typing, so send
      // at most one "updated" notification per post per recipient per window.
      recipientQuery = `
        SELECT b.user_id AS recipient_id
        FROM bookmarks b
        WHERE b.post_id = ?
          AND b.user_id <> ?
          AND NOT EXISTS (
            SELECT 1 FROM notifications n
            WHERE n.recipient_id = b.user_id
              AND n.post_id = b.post_id
              AND n.type = 'post_updated'
              AND n.created_at > (CURRENT_TIMESTAMP - INTERVAL ${UPDATE_NOTIFICATION_COOLDOWN_MINUTES} MINUTE)
          )
      `;
      params = [postId, actorId];
    } else {
      recipientQuery = `
        SELECT user_id AS recipient_id
        FROM bookmarks
        WHERE post_id = ?
          AND user_id <> ?
      `;
      params = [postId, actorId];
    }

    const [recipients] = await getPool().execute(recipientQuery, params);

    if (recipients.length === 0) return;

    const values = recipients.map((row) => [
      row.recipient_id,
      actorId,
      postId,
      type,
    ]);

    await getPool().query(
      `INSERT INTO notifications
        (recipient_id, actor_id, post_id, type)
       VALUES ?`,
      [values]
    );
  },

  async getNotifications(userId) {
    const [rows] = await getPool().execute(
      `SELECT
          n.id,
          n.type,
          n.post_id,
          n.created_at,
          n.read_at,
          u.username AS actor,
          p.title AS post_title
       FROM notifications n
       JOIN users u ON u.id = n.actor_id
       JOIN blog_posts p ON p.id = n.post_id
       WHERE n.recipient_id = ?
       ORDER BY n.created_at DESC
       LIMIT 50`,
      [userId]
    );

    return rows;
  },

  async markAsRead(userId, notificationId) {
    const [result] = await getPool().execute(
      `UPDATE notifications
       SET read_at = CURRENT_TIMESTAMP
       WHERE id = ? AND recipient_id = ? AND read_at IS NULL`,
      [notificationId, userId]
    );

    return result.affectedRows > 0;
  },

  async markAllAsRead(userId) {
    const [result] = await getPool().execute(
      `UPDATE notifications
       SET read_at = CURRENT_TIMESTAMP
       WHERE recipient_id = ? AND read_at IS NULL`,
      [userId]
    );

    return result.affectedRows;
  },
};