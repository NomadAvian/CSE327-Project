import { getPool } from '../src/config/db.js';

export const ProfileService = {
  async getProfile(userId, viewerId = null) {
    if (!/^\d+$/.test(String(userId))) return null;

    const [rows] = await getPool().execute(
      `SELECT u.id, u.username, u.email, u.created_at,
              (SELECT COUNT(*) FROM follows f WHERE f.author_id = u.id) AS followers,
              EXISTS(
                SELECT 1 FROM follows f2
                WHERE f2.follower_id = ? AND f2.author_id = u.id
              ) AS following,
              (SELECT COUNT(DISTINCT b.user_id)
                 FROM bookmarks b JOIN blog_posts p ON p.id = b.post_id
                WHERE p.author_id = u.id) AS saves,
              (SELECT COUNT(*) FROM blog_posts p
                WHERE p.author_id = u.id AND p.status = 'published') AS posts
       FROM users u
       WHERE u.id = ?`,
      [viewerId ?? 0, userId],
    );

    const row = rows[0];
    if (!row) return null;

    const isSelf = String(row.id) === String(viewerId);
    return {
      id: row.id,
      username: row.username,
      email: isSelf ? row.email : null,
      followers: Number(row.followers),
      saves: Number(row.saves),
      posts: Number(row.posts),
      following: Boolean(row.following),
      isSelf,
    };
  },

  async updateProfile(_payload) {
    throw new Error('Not implemented');
  },
};
