import { getPool } from '../src/config/db.js';
import { NoteService } from './note-service.js';

// mysql2 returns JSON columns as arrays. This also accepts a raw JSON string
// or a comma-separated string, so the API stays tolerant of older rows.
function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function parseTags(value) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return value.split(',').map((tag) => tag.trim()).filter(Boolean);
  }
}

export const BlogService = {
  async listPosts(userId) {
    const [rows] = await getPool().execute(
      `SELECT p.id, p.title, p.content, p.format, p.tags, p.category,
              p.status, p.published_at, p.created_at, p.updated_at,
              u.id AS author_id, u.username AS author,
              EXISTS(
                SELECT 1 FROM follows f
                WHERE f.follower_id = ? AND f.author_id = p.author_id
              ) AS followed,
              EXISTS(
                SELECT 1 FROM bookmarks b
                WHERE b.user_id = ? AND b.post_id = p.id
              ) AS bookmarked
       FROM blog_posts p
       JOIN users u ON u.id = p.author_id
       WHERE p.status = 'published'
       ORDER BY p.published_at DESC, p.id DESC`,
      [userId, userId],
    );

    return rows.map((row) => ({
      ...row,
      tags: parseTags(row.tags),
      followed: Boolean(row.followed),
      bookmarked: Boolean(row.bookmarked),
    }));
  },

  async readPost(id) {
    // TODO: fetch post by id (only published, unless requesting own draft)
    return null;
  },

  async createPost(payload) {
    // TODO: insert into blog_posts with status = 'draft'
    throw new Error('Not implemented');
  },

  async updatePost(id, payload) {
    // TODO: UPDATE blog_posts
    throw new Error('Not implemented');
  },

  async deletePost(id) {
    // TODO: DELETE from blog_posts (moderator or owner only)
  },

  async publishPost(id) {
    // TODO: set status = 'published', published_at = now()
    throw new Error('Not implemented');
  },

  async votePost(id, direction) {
    // direction: 'up' | 'down' | 'none'
    // TODO: upsert into blog_votes
  },

  async listComments(postId) {
    // TODO: SELECT from blog_comments WHERE post_id = ?
    return [];
  },

  async createComment(payload) {
    // TODO: insert into blog_comments
    throw new Error('Not implemented');
  },

  async deleteComment(id) {
    // TODO: DELETE from blog_comments (moderator or owner only)
  },

  async toggleFollow(targetUserId, followerId) {
    if (!/^\d+$/.test(String(targetUserId))) throw httpError('User not found.', 404);

    const target = Number(targetUserId);
    const me = Number(followerId);
    if (target === me) throw httpError('You cannot follow yourself.');

    const [users] = await getPool().execute(
      'SELECT id FROM users WHERE id = ? LIMIT 1',
      [target],
    );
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

  async toggleBookmark(userId, postId, vaultId = null) {
    if (!/^\d+$/.test(String(postId))) return null;
    const pool = getPool();
    const [existing] = await pool.execute(
      'SELECT 1 FROM bookmarks WHERE user_id = ? AND post_id = ?',
      [userId, postId],
    );

    if (existing.length > 0) {
      await pool.execute('DELETE FROM bookmarks WHERE user_id = ? AND post_id = ?', [
        userId,
        postId,
      ]);
      await NoteService.removeBookmarkNote(userId, postId);
      return { bookmarked: false };
    }

    const [post] = await pool.execute(
      "SELECT id FROM blog_posts WHERE id = ? AND status = 'published'",
      [postId],
    );
    if (post.length === 0) return null;

    // Use the vault chosen in the save prompt, or the first vault.
    let targetVaultId = vaultId;
    if (targetVaultId == null || !/^\d+$/.test(String(targetVaultId))) {
      const [vaults] = await pool.execute(
        'SELECT id FROM vaults WHERE owner_id = ? ORDER BY id LIMIT 1',
        [userId],
      );
      if (!vaults[0]) return null;
      targetVaultId = vaults[0].id;
    }

    const note = await NoteService.ensureBookmarkNote(userId, targetVaultId, postId);
    try {
      await pool.execute('INSERT IGNORE INTO bookmarks (user_id, post_id) VALUES (?, ?)', [
        userId,
        postId,
      ]);
    } catch (error) {
      // Keep the bookmark table and the vault note consistent.
      await NoteService.removeBookmarkNote(userId, postId);
      throw error;
    }

    return { bookmarked: true, note };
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

  async getProfile(userId, viewerId = null) {
    const [rows] = await getPool().execute(
      `SELECT u.id, u.username, u.email, u.created_at,
              (SELECT COUNT(*) FROM follows f WHERE f.author_id = u.id) AS followers,
              EXISTS(
                SELECT 1 FROM follows f2
                WHERE f2.follower_id = ? AND f2.author_id = u.id
              ) AS following,
              (SELECT COUNT(DISTINCT b.user_id)
                 FROM bookmarks b
                 JOIN blog_posts p ON p.id = b.post_id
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

  async updateProfile(payload) {
    // TODO: upsert into blog_profiles (theme, fontFamily, bio)
    throw new Error('Not implemented');
  },
};
