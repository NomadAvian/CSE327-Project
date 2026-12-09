import { getPool } from '../src/config/db.js';

// TODO: parseTags(value or raw text)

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

  async toggleFollow(targetUserId) {
    // TODO: insert or delete from user_follows
  },

  async toggleBookmark(userId, postId) {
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
      return { bookmarked: false };
    }
    const [post] = await pool.execute('SELECT 1 FROM blog_posts WHERE id = ?', [postId]);
    if (post.length === 0) return null;

    await pool.execute('INSERT INTO bookmarks (user_id, post_id) VALUES (?, ?)', [
      userId,
      postId,
    ]);
    return { bookmarked: true };
  },

  async getProfile(userId) {
    // TODO: fetch from blog_profiles JOIN users
    return null;
  },

  async updateProfile(payload) {
    // TODO: upsert into blog_profiles (theme, fontFamily, bio)
    throw new Error('Not implemented');
  },
};
