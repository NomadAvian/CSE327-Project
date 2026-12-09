import { getPool } from '../../src/config/db.js';
import { Subject } from './Subject.js';
import { FollowerObserver } from './FollowerObserver.js';

// OBSERVER PATTERN - the concrete Subject and the code that wires it up.
//
//   Subject          -> AuthorSubject (one per author, "the person being followed")
//   Observers        -> FollowerObserver (one per follower)
//   attach / detach  -> a user follows / unfollows the author
//   notify           -> the author publishes a post
//
// The `follows` table is the permanent copy of each author's observer list.
// The first time an author is needed, their followers are loaded from that table
// and attached; after that, follow/unfollow keep the in-memory list in step.

class AuthorSubject extends Subject {
  #followers = new Map(); // userId -> FollowerObserver (stops the same user being attached twice)

  follow(userId) {
    if (this.#followers.has(userId)) return;
    const observer = new FollowerObserver(userId);
    this.#followers.set(userId, observer);
    this.attach(observer);
  }

  unfollow(userId) {
    const observer = this.#followers.get(userId);
    if (!observer) return;
    this.detach(observer);
    this.#followers.delete(userId);
  }
}

const subjects = new Map(); // authorId -> Promise<AuthorSubject>

async function loadSubject(authorId) {
  const [rows] = await getPool().execute(
    'SELECT follower_id FROM follows WHERE author_id = ?',
    [authorId],
  );
  const subject = new AuthorSubject();
  for (const row of rows) subject.follow(Number(row.follower_id));
  return subject;
}

// The promise is cached, so two requests at the same moment share one database read.
function subjectFor(authorId) {
  const key = Number(authorId);
  if (!subjects.has(key)) {
    const loading = loadSubject(key).catch((error) => {
      subjects.delete(key); // try again next time
      throw error;
    });
    subjects.set(key, loading);
  }
  return subjects.get(key);
}

export const PostPublisher = {
  // Call after the follows row has been inserted.
  async follow(authorId, userId) {
    (await subjectFor(authorId)).follow(Number(userId));
  },

  // Call after the follows row has been deleted.
  async unfollow(authorId, userId) {
    (await subjectFor(authorId)).unfollow(Number(userId));
  },

  // Tell every follower of this author. Returns how many were notified.
  async notifyFollowers(authorId, event) {
    return (await subjectFor(authorId)).notify(event);
  },
};
