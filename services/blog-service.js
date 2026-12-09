/**
 * BlogService - CRUD for posts, comments, votes, follows, bookmarks and profiles.
 *
 * Uses the table names from the shared schema:
 *   blog_posts, comments, post_votes, follows, bookmarks, blog_profiles (+ users)
 *
 * Observer pattern: publishing a post and following/unfollowing an author go through
 * PostPublisher (see ./observers), which notifies the author's followers.
 *
 * Every method that acts for a user takes the user's id from the login (req.user.id),
 * never from the request body.
 */
import { getPool } from '../src/config/db.js';
import { PostPublisher } from './observers/PostPublisher.js';

const FORMATS = new Set(['markdown', 'plaintext', 'html']);
const VOTES = { up: 1, down: -1, none: 0 };

function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

const validId = (id) => /^\d+$/.test(String(id));

function parseTags(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

// MySQL returns SUM() as text and EXISTS() as 0/1, so convert to normal JavaScript types.
function shapePost(row) {
  return {
    ...row,
    tags: parseTags(row.tags),
    score: Number(row.score ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    my_vote: Number(row.my_vote ?? 0),
    bookmarked: Boolean(row.bookmarked),
    is_following: Boolean(row.is_following),
  };
}

// Builds the SELECT part shared by every post query.
// full = true returns the whole content, false returns a 300-character excerpt (for lists).
// When a viewer is logged in, it also says how they voted, bookmarked and whether they follow the author.
function postSelect(viewerId, full) {
  const body = full ? 'p.content' : 'LEFT(p.content, 300) AS excerpt';
  const viewer = viewerId
    ? {
        sql: `,
          COALESCE((SELECT pv.direction FROM post_votes pv WHERE pv.post_id = p.id AND pv.user_id = ?), 0) AS my_vote,
          EXISTS (SELECT 1 FROM bookmarks b WHERE b.post_id = p.id AND b.user_id = ?) AS bookmarked,
          EXISTS (SELECT 1 FROM follows f WHERE f.author_id = p.author_id AND f.follower_id = ?) AS is_following`,
        params: [viewerId, viewerId, viewerId],
      }
    : { sql: ', 0 AS my_vote, 0 AS bookmarked, 0 AS is_following', params: [] };

  return {
    sql: `SELECT p.id, p.author_id, u.username AS author_name, p.title, ${body}, p.format, p.tags,
            p.status, p.created_at, p.updated_at, p.published_at,
            COALESCE((SELECT SUM(v.direction) FROM post_votes v WHERE v.post_id = p.id), 0) AS score,
            (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count${viewer.sql}
          FROM blog_posts p
          JOIN users u ON u.id = p.author_id`,
    params: viewer.params,
  };
}

function postValues(body, existing = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError('Invalid post.');
  const title = body.title === undefined
    ? existing.title ?? 'Untitled'
    : typeof body.title === 'string' ? body.title.trim() : null;
  const content = body.content === undefined ? existing.content ?? '' : body.content;
  const format = body.format === undefined ? existing.format ?? 'markdown' : body.format;
  const tags = body.tags === undefined ? parseTags(existing.tags) : body.tags;

  if (typeof title !== 'string' || !title || title.length > 255) {
    throw httpError('Post title must be between 1 and 255 characters.');
  }
  if (typeof content !== 'string' || content.length > 1_000_000) {
    throw httpError('Post content is invalid or too large.');
  }
  if (!FORMATS.has(format)) throw httpError('Invalid post format.');
  if (!Array.isArray(tags) || tags.length > 20
    || tags.some((tag) => typeof tag !== 'string' || !tag.trim() || tag.length > 100)) {
    throw httpError('Tags must be up to 20 non-empty strings of at most 100 characters.');
  }
  return { title, content, format, tags: tags.map((tag) => tag.trim()) };
}

function pageSize(value) {
  return Math.min(Math.max(parseInt(value, 10) || 20, 1), 50);
}

async function assertPublished(postId) {
  if (!validId(postId)) throw httpError('Post not found.', 404);
  const [rows] = await getPool().execute(
    "SELECT id FROM blog_posts WHERE id = ? AND status = 'published'",
    [postId],
  );
  if (!rows[0]) throw httpError('Post not found.', 404);
}

// Published posts are readable by everyone; a draft only by its author.
async function assertReadable(postId, viewerId) {
  if (!validId(postId)) throw httpError('Post not found.', 404);
  const [rows] = await getPool().execute(
    "SELECT id FROM blog_posts WHERE id = ? AND (status = 'published' OR author_id = ?)",
    [postId, viewerId ?? 0],
  );
  if (!rows[0]) throw httpError('Post not found.', 404);
}

// Tells the author's followers (Observer pattern). A failure here is logged but
// never makes the publish itself fail.
async function announce(type, post, authorId) {
  try {
    await PostPublisher.notifyFollowers(authorId, {
      type,
      authorId: Number(authorId),
      authorName: post.author_name,
      post: { id: post.id, title: post.title },
    });
  } catch (error) {
    console.error('Could not notify followers:', error);
  }
}

export const BlogService = {
  // ---------------------------------------------------------------- posts
  // Public. filters: { tag, authorId, search, followedBy, limit, offset }
  async listPosts(filters = {}, viewerId = null) {
    const select = postSelect(viewerId, false);
    const where = ["p.status = 'published'"];
    const params = [...select.params];

    if (filters.authorId !== undefined && filters.authorId !== '') {
      if (!validId(filters.authorId)) throw httpError('Invalid author.');
      where.push('p.author_id = ?');
      params.push(filters.authorId);
    }
    if (filters.tag) {
      where.push('JSON_CONTAINS(p.tags, JSON_QUOTE(?))');
      params.push(String(filters.tag));
    }
    if (filters.search) {
      const like = `%${String(filters.search).replace(/[\\%_]/g, '\\$&')}%`;
      where.push('(p.title LIKE ? OR p.content LIKE ?)');
      params.push(like, like);
    }
    if (filters.followedBy) {
      where.push('EXISTS (SELECT 1 FROM follows ff WHERE ff.author_id = p.author_id AND ff.follower_id = ?)');
      params.push(filters.followedBy);
    }

    // limit and offset are whole numbers made here, so they are safe to write into the SQL
    const limit = pageSize(filters.limit);
    const offset = Math.max(parseInt(filters.offset, 10) || 0, 0);
    const [rows] = await getPool().execute(
      `${select.sql}
       WHERE ${where.join(' AND ')}
       ORDER BY p.published_at DESC, p.id DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params,
    );
    return rows.map(shapePost);
  },

  // The signed-in author's own posts, drafts included.
  async listMyPosts(authorId) {
    const select = postSelect(authorId, false);
    const [rows] = await getPool().execute(
      `${select.sql} WHERE p.author_id = ? ORDER BY p.updated_at DESC, p.id DESC LIMIT 100`,
      [...select.params, authorId],
    );
    return rows.map(shapePost);
  },

  // Published posts for everyone, drafts only for their author. Returns null if not found.
  async readPost(id, viewerId = null) {
    if (!validId(id)) return null;
    const select = postSelect(viewerId, true);
    const [rows] = await getPool().execute(
      `${select.sql} WHERE p.id = ? AND (p.status = 'published' OR p.author_id = ?)`,
      [...select.params, id, viewerId ?? 0],
    );
    return rows[0] ? shapePost(rows[0]) : null;
  },

  // New posts are always drafts. Optional payload.sourceNoteId links the post to one of the author's notes.
  async createPost(authorId, payload) {
    const post = postValues(payload);
    let sourceNoteId = null;
    if (payload.sourceNoteId !== undefined && payload.sourceNoteId !== null) {
      if (!validId(payload.sourceNoteId)) throw httpError('Invalid source note.');
      const [notes] = await getPool().execute(
        'SELECT n.id FROM notes n JOIN vaults v ON v.id = n.vault_id WHERE n.id = ? AND v.owner_id = ?',
        [payload.sourceNoteId, authorId],
      );
      if (!notes[0]) throw httpError('Source note not found.', 404);
      sourceNoteId = notes[0].id;
    }
    const [result] = await getPool().execute(
      `INSERT INTO blog_posts (author_id, source_note_id, title, content, format, tags)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [authorId, sourceNoteId, post.title, post.content, post.format, JSON.stringify(post.tags)],
    );
    return BlogService.readPost(result.insertId, authorId);
  },

  // Author only. Followers are told about an edit only if the author asks for it
  // (payload.notifyFollowers === true), so fixing a typo does not spam anyone.
  async updatePost(id, authorId, payload) {
    if (!validId(id)) return null;
    const [rows] = await getPool().execute(
      'SELECT id, title, content, format, tags, status FROM blog_posts WHERE id = ? AND author_id = ?',
      [id, authorId],
    );
    const existing = rows[0];
    if (!existing) return null;

    const post = postValues(payload, existing);
    await getPool().execute(
      'UPDATE blog_posts SET title = ?, content = ?, format = ?, tags = ? WHERE id = ? AND author_id = ?',
      [post.title, post.content, post.format, JSON.stringify(post.tags), id, authorId],
    );
    const updated = await BlogService.readPost(id, authorId);
    if (existing.status === 'published' && payload.notifyFollowers === true) {
      await announce('post_updated', updated, authorId);
    }
    return updated;
  },

  // user = { id, role }. The author or a moderator can delete.
  // Comments, votes, bookmarks and notifications are removed by the foreign keys (ON DELETE CASCADE).
  async deletePost(id, user) {
    if (!validId(id)) return false;
    const isModerator = user.role === 'moderator';
    const [result] = await getPool().execute(
      isModerator
        ? 'DELETE FROM blog_posts WHERE id = ?'
        : 'DELETE FROM blog_posts WHERE id = ? AND author_id = ?',
      isModerator ? [id] : [id, user.id],
    );
    return result.affectedRows > 0;
  },

  // Draft -> published. THIS IS WHERE THE OBSERVERS ARE NOTIFIED.
  // The UPDATE only matches a draft, so two clicks at once publish (and notify) only once.
  async publishPost(id, authorId) {
    if (!validId(id)) return null;
    const [result] = await getPool().execute(
      "UPDATE blog_posts SET status = 'published', published_at = NOW() WHERE id = ? AND author_id = ? AND status = 'draft'",
      [id, authorId],
    );
    const post = await BlogService.readPost(id, authorId);
    if (!post) return null;
    if (result.affectedRows === 1) await announce('post_published', post, authorId);
    return post;
  },

  // ---------------------------------------------------------------- votes
  // direction: 'up' | 'down' | 'none'
  async votePost(postId, userId, direction) {
    if (!Object.hasOwn(VOTES, direction)) throw httpError("Vote must be 'up', 'down' or 'none'.");
    await assertPublished(postId);
    const value = VOTES[direction];
    if (value === 0) {
      await getPool().execute('DELETE FROM post_votes WHERE post_id = ? AND user_id = ?', [postId, userId]);
    } else {
      await getPool().execute(
        `INSERT INTO post_votes (post_id, user_id, direction) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE direction = VALUES(direction)`,
        [postId, userId, value],
      );
    }
    const [rows] = await getPool().execute(
      'SELECT COALESCE(SUM(direction), 0) AS score FROM post_votes WHERE post_id = ?',
      [postId],
    );
    return { score: Number(rows[0].score), my_vote: value };
  },

  // ---------------------------------------------------------------- comments
  async listComments(postId, viewerId = null) {
    await assertReadable(postId, viewerId);
    const [rows] = await getPool().execute(
      `SELECT c.id, c.post_id, c.author_id, u.username AS author_name, c.body, c.created_at
       FROM comments c JOIN users u ON u.id = c.author_id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [postId],
    );
    return rows;
  },

  async createComment(postId, authorId, body) {
    const text = typeof body === 'string' ? body.trim() : '';
    if (!text || text.length > 5000) throw httpError('A comment must be between 1 and 5000 characters.');
    await assertPublished(postId);
    const [result] = await getPool().execute(
      'INSERT INTO comments (post_id, author_id, body) VALUES (?, ?, ?)',
      [postId, authorId, text],
    );
    const [rows] = await getPool().execute(
      `SELECT c.id, c.post_id, c.author_id, u.username AS author_name, c.body, c.created_at
       FROM comments c JOIN users u ON u.id = c.author_id WHERE c.id = ?`,
      [result.insertId],
    );
    return rows[0];
  },

  // user = { id, role }. The comment's author or a moderator can delete.
  async deleteComment(id, user) {
    if (!validId(id)) return false;
    const isModerator = user.role === 'moderator';
    const [result] = await getPool().execute(
      isModerator
        ? 'DELETE FROM comments WHERE id = ?'
        : 'DELETE FROM comments WHERE id = ? AND author_id = ?',
      isModerator ? [id] : [id, user.id],
    );
    return result.affectedRows > 0;
  },

  // ---------------------------------------------------------------- follows
  // Follow if not following, unfollow if already following.
  // Following = attaching an observer; unfollowing = detaching it (Observer pattern).
  async toggleFollow(targetUserId, userId) {
    if (!validId(targetUserId)) throw httpError('User not found.', 404);
    const target = Number(targetUserId);
    const me = Number(userId);
    if (target === me) throw httpError('You cannot follow yourself.');

    const [users] = await getPool().execute('SELECT id FROM users WHERE id = ?', [target]);
    if (!users[0]) throw httpError('User not found.', 404);

    const [existing] = await getPool().execute(
      'SELECT 1 FROM follows WHERE follower_id = ? AND author_id = ?',
      [me, target],
    );

    if (existing.length > 0) {
      await getPool().execute('DELETE FROM follows WHERE follower_id = ? AND author_id = ?', [me, target]);
      try { await PostPublisher.unfollow(target, me); } catch (error) { console.error(error); }
      return { following: false };
    }

    await getPool().execute('INSERT IGNORE INTO follows (follower_id, author_id) VALUES (?, ?)', [me, target]);
    try { await PostPublisher.follow(target, me); } catch (error) { console.error(error); }
    return { following: true };
  },

  // ---------------------------------------------------------------- bookmarks
  async toggleBookmark(postId, userId) {
    await assertPublished(postId);
    const [existing] = await getPool().execute(
      'SELECT 1 FROM bookmarks WHERE user_id = ? AND post_id = ?',
      [userId, postId],
    );
    if (existing.length > 0) {
      await getPool().execute('DELETE FROM bookmarks WHERE user_id = ? AND post_id = ?', [userId, postId]);
      return { bookmarked: false };
    }
    await getPool().execute('INSERT IGNORE INTO bookmarks (user_id, post_id) VALUES (?, ?)', [userId, postId]);
    return { bookmarked: true };
  },

  async listBookmarks(userId) {
    const select = postSelect(userId, false);
    const [rows] = await getPool().execute(
      `${select.sql}
       JOIN bookmarks bm ON bm.post_id = p.id AND bm.user_id = ?
       WHERE p.status = 'published'
       ORDER BY bm.created_at DESC LIMIT 100`,
      [...select.params, userId],
    );
    return rows.map(shapePost);
  },

  // ---------------------------------------------------------------- profiles
  async getProfile(userId, viewerId = null) {
    if (!validId(userId)) return null;
    const [rows] = await getPool().execute(
      `SELECT u.id, u.username AS name,
              COALESCE(bp.bio, '') AS bio,
              COALESCE(bp.theme, 'light') AS theme,
              COALESCE(bp.font_family, 'system-ui') AS font_family,
              (SELECT COUNT(*) FROM follows f WHERE f.author_id = u.id) AS follower_count,
              (SELECT COUNT(*) FROM blog_posts p WHERE p.author_id = u.id AND p.status = 'published') AS post_count,
              EXISTS (SELECT 1 FROM follows f2 WHERE f2.author_id = u.id AND f2.follower_id = ?) AS is_following
       FROM users u
       LEFT JOIN blog_profiles bp ON bp.user_id = u.id
       WHERE u.id = ?`,
      [viewerId ?? 0, userId],
    );
    if (!rows[0]) return null;
    return {
      ...rows[0],
      follower_count: Number(rows[0].follower_count),
      post_count: Number(rows[0].post_count),
      is_following: Boolean(rows[0].is_following),
    };
  },

  // payload: { bio, theme, fontFamily }. Fields left out keep their current value.
  async updateProfile(userId, payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw httpError('Invalid profile.');
    const current = await BlogService.getProfile(userId, userId);
    if (!current) throw httpError('User not found.', 404);

    const bio = payload.bio === undefined ? current.bio : payload.bio;
    const theme = payload.theme === undefined ? current.theme : payload.theme;
    const fontFamily = payload.fontFamily === undefined ? current.font_family : payload.fontFamily;

    if (typeof bio !== 'string' || bio.length > 5000) throw httpError('Bio must be at most 5000 characters.');
    if (typeof theme !== 'string' || !theme.trim() || theme.length > 40) throw httpError('Invalid theme.');
    if (typeof fontFamily !== 'string' || !fontFamily.trim() || fontFamily.length > 80) {
      throw httpError('Invalid font family.');
    }

    await getPool().execute(
      `INSERT INTO blog_profiles (user_id, bio, theme, font_family) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE bio = VALUES(bio), theme = VALUES(theme), font_family = VALUES(font_family)`,
      [userId, bio, theme.trim(), fontFamily.trim()],
    );
    return BlogService.getProfile(userId, userId);
  },
};
