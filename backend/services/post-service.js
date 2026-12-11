import { isBlogCategory } from '../../frontend/workspaces/blog/blog-categories.js';
import { getPool } from '../src/config/db.js';
import { notificationEvents } from './notification-events.js';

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

  async publishPost(authorId, vaultId, noteId, payload = {}) {
    if (!/^\d+$/.test(String(vaultId)) || !/^\d+$/.test(String(noteId))) return null;

    const [notes] = await getPool().execute(
      `SELECT n.id, n.title, n.content, n.format, n.tags
       FROM notes n
       JOIN vaults v ON v.id = n.vault_id
       JOIN folders f ON f.id = n.folder_id
       WHERE n.id = ? AND n.vault_id = ? AND v.owner_id = ? AND f.kind <> 'trash'`,
      [noteId, vaultId, authorId],
    );
    const note = notes[0];
    if (!note) return null;

    const title = typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim().slice(0, 255)
      : String(note.title ?? 'Untitled').trim().slice(0, 255) || 'Untitled';
    const content = typeof payload.content === 'string' ? payload.content : String(note.content ?? '');
    const format = ['markdown', 'plaintext', 'html'].includes(payload.format)
      ? payload.format
      : note.format ?? 'markdown';
    const category = payload.category ?? 'General';
    if (!isBlogCategory(category)) {
      const error = new Error('Choose a valid blog category.');
      error.status = 400;
      throw error;
    }
    const tags = Array.isArray(payload.tags)
      ? payload.tags.map(String).filter(Boolean)
      : parseTags(note.tags);

    const connection = await getPool().getConnection();
    try {
      await connection.beginTransaction();
      const [lockedNotes] = await connection.execute(
        `SELECT n.id
         FROM notes n
         JOIN vaults v ON v.id = n.vault_id
         JOIN folders f ON f.vault_id = n.vault_id AND f.id = n.folder_id
         WHERE n.id = ? AND n.vault_id = ? AND v.owner_id = ? AND f.kind <> 'trash'
         FOR UPDATE`,
        [noteId, vaultId, authorId],
      );
      if (!lockedNotes[0]) {
        await connection.rollback();
        return null;
      }

      const [existing] = await connection.execute(
        `SELECT id, status, title, content, format, tags, category
        FROM blog_posts
        WHERE author_id = ? AND source_note_id = ?
        ORDER BY id DESC LIMIT 1`,
        [authorId, noteId],
      );
      let notificationType = 'post_published';

      if (existing[0]) {
        const oldPost = existing[0];

        if (oldPost.status === 'published') {
          const oldTags = parseTags(oldPost.tags);

          const changed =
            oldPost.title !== title ||
            oldPost.content !== content ||
            oldPost.format !== format ||
            oldPost.category !== category ||
            JSON.stringify(oldTags) !== JSON.stringify(tags);

          notificationType = changed ? 'post_updated' : null;
        }
      }
      let postId;
      if (existing[0]) {
        postId = existing[0].id;
        await connection.execute(
          `UPDATE blog_posts
           SET title = ?, content = ?, format = ?, tags = ?, category = ?,
               status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP)
           WHERE id = ? AND author_id = ? AND source_note_id = ?`,
          [title, content, format, JSON.stringify(tags), category, postId, authorId, noteId],
        );
      } else {
        const [created] = await connection.execute(
          `INSERT INTO blog_posts
           (author_id, source_note_id, title, content, format, tags, category, status, published_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'published', CURRENT_TIMESTAMP)`,
          [authorId, noteId, title, content, format, JSON.stringify(tags), category],
        );
        postId = created.insertId;
      }

      const [rows] = await connection.execute(
        `SELECT p.id, p.author_id, p.source_note_id, p.title, p.content, p.format,
                p.tags, p.category, p.status, p.published_at, p.created_at, p.updated_at
         FROM blog_posts p WHERE p.id = ?`,
        [postId],
      );
      await connection.commit();
      if (notificationType) {
        await notificationEvents.publish({
          type: notificationType,
          actorId: authorId,
          postId,
        });
      }

      return rows[0] ? { ...rows[0], tags: parseTags(rows[0].tags) } : null;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async unpublishPost(authorId, vaultId, noteId) {
    if (!/^\d+$/.test(String(vaultId)) || !/^\d+$/.test(String(noteId))) return null;

    const [posts] = await getPool().execute(
      `SELECT p.id
       FROM blog_posts p
       JOIN notes n ON n.id = p.source_note_id AND n.vault_id = ?
       JOIN vaults v ON v.id = n.vault_id AND v.owner_id = p.author_id
       WHERE p.author_id = ? AND n.id = ?
       ORDER BY p.id DESC LIMIT 1`,
      [vaultId, authorId, noteId],
    );
    if (!posts[0]) return null;

    await getPool().execute(
      `UPDATE blog_posts p
       JOIN notes n ON n.id = p.source_note_id AND n.vault_id = ?
       SET p.status = 'draft'
       WHERE p.author_id = ? AND n.id = ?`,
      [vaultId, authorId, noteId],
    );

    await notificationEvents.publish({
      type: 'post_unpublished',
      actorId: authorId,
      postId: posts[0].id,
    });

    return { id: posts[0].id, status: 'draft' };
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