import { getPool } from '../src/config/db.js';

// Reads the notifications that FollowerObserver saved in the `notifications` table.
// Every method takes the signed-in user's id, so nobody can read or change someone else's.

const validId = (id) => /^\d+$/.test(String(id));

export const NotificationService = {
  // Newest first. Returns { unread, notifications }.
  async list(userId, limit = 30) {
    const size = Math.min(Math.max(parseInt(limit, 10) || 30, 1), 100); // whole number made here, safe in the SQL
    const [notifications] = await getPool().execute(
      `SELECT n.id, n.type, n.post_id, p.title AS post_title,
              n.actor_id, u.username AS actor_name, n.created_at, n.read_at
       FROM notifications n
       JOIN users u ON u.id = n.actor_id
       JOIN blog_posts p ON p.id = n.post_id
       WHERE n.recipient_id = ?
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT ${size}`,
      [userId],
    );
    const [counts] = await getPool().execute(
      'SELECT COUNT(*) AS unread FROM notifications WHERE recipient_id = ? AND read_at IS NULL',
      [userId],
    );
    return { unread: Number(counts[0].unread), notifications };
  },

  async markRead(id, userId) {
    if (!validId(id)) return false;
    const [result] = await getPool().execute(
      'UPDATE notifications SET read_at = NOW() WHERE id = ? AND recipient_id = ? AND read_at IS NULL',
      [id, userId],
    );
    return result.affectedRows > 0;
  },

  async markAllRead(userId) {
    const [result] = await getPool().execute(
      'UPDATE notifications SET read_at = NOW() WHERE recipient_id = ? AND read_at IS NULL',
      [userId],
    );
    return result.affectedRows;
  },
};
