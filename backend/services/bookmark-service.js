import { getPool } from '../src/config/db.js';
import { NoteService } from './note-service.js';
import { PostService } from './post-service.js';

export const BookmarkService = {
  async toggleBookmark(userId, postId, vaultId = null) {
    if (!/^\d+$/.test(String(postId))) return null;
    const pool = getPool();

    const [existing] = await pool.execute(
      'SELECT 1 FROM bookmarks WHERE user_id = ? AND post_id = ?',
      [userId, postId],
    );

    if (existing.length > 0) {
      await pool.execute(
        'DELETE FROM bookmarks WHERE user_id = ? AND post_id = ?',
        [userId, postId],
      );
      await NoteService.removeRemotePost(userId, postId);
      return { bookmarked: false };
    }

    const post = await PostService.readPost(postId);
    if (!post) return null;

    let targetVaultId = vaultId;
    if (targetVaultId == null || !/^\d+$/.test(String(targetVaultId))) {
      const [vaults] = await pool.execute(
        'SELECT id FROM vaults WHERE owner_id = ? ORDER BY id LIMIT 1',
        [userId],
      );
      if (!vaults[0]) return null;
      targetVaultId = vaults[0].id;
    }

    const note = await NoteService.saveRemotePost(userId, targetVaultId, post);

    try {
      await pool.execute(
        'INSERT IGNORE INTO bookmarks (user_id, post_id) VALUES (?, ?)',
        [userId, postId],
      );
    } catch (error) {
      await NoteService.removeRemotePost(userId, postId);
      throw error;
    }

    return { bookmarked: true, note };
  },
};
