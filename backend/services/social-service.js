import { getPool } from '../src/config/db.js';

function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export const SocialService = {
  async toggleFollow(targetUserId, followerId) {
    if (!/^\d+$/.test(String(targetUserId))) throw httpError('User not found.', 404);

    const target = Number(targetUserId);
    const me = Number(followerId);
    if (target === me) throw httpError('You cannot follow yourself.');

    const [users] = await getPool().execute('SELECT id FROM users WHERE id = ? LIMIT 1', [target]);
    if (!users[0]) throw httpError('User not found.', 404);

    const [existing] = await getPool().execute(
      'SELECT 1 FROM follows WHERE follower_id = ? AND author_id = ?',
      [me, target],
    );

    if (existing.length > 0) {
      await getPool().execute(
        'DELETE FROM follows WHERE follower_id = ? AND author_id = ?',
        [me, target],
      );
      return { following: false };
    }

    await getPool().execute(
      'INSERT IGNORE INTO follows (follower_id, author_id) VALUES (?, ?)',
      [me, target],
    );
    return { following: true };
  },

  async listFollowing(userId) {
    const [rows] = await getPool().execute(
      `SELECT u.id, u.username
       FROM follows f
       JOIN users u ON u.id = f.author_id
       WHERE f.follower_id = ?
       ORDER BY u.username`,
      [userId],
    );
    return rows;
  },
};
