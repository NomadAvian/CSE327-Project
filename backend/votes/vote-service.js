import { getPool } from '../src/config/db.js';
import { getVoteCreator } from './vote-factory.js';

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export const VoteService = {
  // same vote again removes it, the opposite vote switches it
  async vote(postId, userId, type) {
    const creator = getVoteCreator(type);
    if (!creator) throw fail(400, 'Vote must be "up" or "down".');
    const vote = creator.createVote();

    if (!/^\d+$/.test(String(postId))) return null;
    const [posts] = await getPool().execute(
      "SELECT id, author_id FROM blog_posts WHERE id = ? AND status = 'published'",
      [postId],
    );
    if (!posts[0]) return null;
    if (String(posts[0].author_id) === String(userId)) {
      throw fail(403, 'You cannot vote on your own note.');
    }

    const [existing] = await getPool().execute(
      'SELECT direction FROM post_votes WHERE post_id = ? AND user_id = ?',
      [postId, userId],
    );

    if (existing[0]?.direction === vote.value) {
      await getPool().execute(
        'DELETE FROM post_votes WHERE post_id = ? AND user_id = ?',
        [postId, userId],
      );
    } else {
      await getPool().execute(
        `INSERT INTO post_votes (post_id, user_id, direction) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE direction = ?`,
        [postId, userId, vote.value, vote.value],
      );
    }

    const [post] = await this.addVotes([{ id: posts[0].id }], userId);
    return post;
  },

  // adds upvotes, downvotes and myVote (1, -1 or 0) to each post
  async addVotes(posts, userId) {
    if (posts.length === 0) return posts;
    const ids = posts.map((post) => post.id);
    const marks = ids.map(() => '?').join(', ');
    const [rows] = await getPool().execute(
      `SELECT post_id,
              SUM(direction = 1) AS upvotes,
              SUM(direction = -1) AS downvotes,
              SUM(IF(user_id = ?, direction, 0)) AS my_vote
       FROM post_votes
       WHERE post_id IN (${marks})
       GROUP BY post_id`,
      [userId, ...ids],
    );
    const byPost = new Map(rows.map((row) => [String(row.post_id), row]));

    return posts.map((post) => {
      const row = byPost.get(String(post.id));
      return {
        ...post,
        upvotes: Number(row?.upvotes ?? 0),
        downvotes: Number(row?.downvotes ?? 0),
        myVote: Number(row?.my_vote ?? 0),
      };
    });
  },
};