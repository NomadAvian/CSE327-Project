import { getPool } from '../../src/config/db.js'; // same db.js that note-service.js imports
import { LiveConnections } from './LiveConnections.js';

// OBSERVER PATTERN - a concrete Observer.
// One FollowerObserver stands for one user who follows an author.
// When the author's subject calls update(event), this follower is told.

export class FollowerObserver {
  constructor(userId) {
    this.userId = Number(userId);
  }

  // event = { type, authorId, authorName, post: { id, title } }
  async update(event) {
    // 1. Save the notification, so it is there even if the follower is offline.
    const [result] = await getPool().execute(
      'INSERT INTO notifications (recipient_id, actor_id, post_id, type) VALUES (?, ?, ?, ?)',
      [this.userId, event.authorId, event.post.id, event.type],
    );

    // 2. If the follower has the app open, push it to them right now.
    LiveConnections.send(this.userId, 'notification', {
      id: result.insertId,
      type: event.type,
      post_id: event.post.id,
      post_title: event.post.title,
      actor_id: event.authorId,
      actor_name: event.authorName,
      created_at: new Date().toISOString(),
      read_at: null,
    });
  }
}
