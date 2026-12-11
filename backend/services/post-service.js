import { getPool } from '../src/config/db.js';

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

export const PostService = {
  async listPosts(userId) {
    const [rows] = await getPool().execute(
      `SELECT p.id, p.title, p.content, p.format, p.tags, p.category,
              p.status, p.published_at, p.created_at, p.updated_at,
              u.id AS author_id, u.username AS author,
              EXISTS(SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.author_id = p.author_id) AS followed,
              EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id = ? AND b.post_id = p.id) AS bookmarked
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
    if (!/^\d+$/.test(String(id))) return null;
    const [rows] = await getPool().execute(
      `SELECT p.id, p.title, p.content, p.format, p.tags, p.category,
              p.status, p.published_at, p.created_at, p.updated_at,
              u.id AS author_id, u.username AS author
       FROM blog_posts p JOIN users u ON u.id = p.author_id
       WHERE p.id = ? AND p.status = 'published'`,
      [id],
    );
    if (!rows[0]) return null;
    return { ...rows[0], tags: parseTags(rows[0].tags) };
  },

  async createPost(_payload) {
    throw new Error('Not implemented');
  },

  async updatePost(_id, _payload) {
    throw new Error('Not implemented');
  },

  async deletePost(_id) {
    throw new Error('Not implemented');
  },

  async publishPost(_id) {
    throw new Error('Not implemented');
  },

  async votePost(_id, _direction) {},

  async listComments(postId) {
    if (!/^\d+$/.test(String(postId))) return null;
    const [post] = await getPool().execute(
      "SELECT id FROM blog_posts WHERE id = ? AND status = 'published'",
      [postId],
    );
    if (!post[0]) return null;

    const [comments] = await getPool().execute(
      `SELECT c.id, c.post_id, c.author_id, c.body, c.created_at,
              u.username AS author
       FROM comments c JOIN users u ON u.id = c.author_id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [postId],
    );
    return comments;
  },

  async createComment(postId, authorId, body) {
    if (!/^\d+$/.test(String(postId))) return null;
    const text = typeof body === 'string' ? body.trim() : '';
    if (!text || text.length > 5000) {
      const error = new Error('A comment must be between 1 and 5000 characters.');
      error.status = 400;
      throw error;
    }

    const [post] = await getPool().execute(
      "SELECT id FROM blog_posts WHERE id = ? AND status = 'published'",
      [postId],
    );
    if (!post[0]) return null;

    const [result] = await getPool().execute(
      'INSERT INTO comments (post_id, author_id, body) VALUES (?, ?, ?)',
      [postId, authorId, text],
    );
    const [rows] = await getPool().execute(
      `SELECT c.id, c.post_id, c.author_id, c.body, c.created_at,
              u.username AS author
       FROM comments c JOIN users u ON u.id = c.author_id
       WHERE c.id = ?`,
      [result.insertId],
    );
    return rows[0] ?? null;
  },

  async deleteComment(_id) {},
};
