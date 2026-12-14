import { getPool } from '../src/config/db.js';
import { parseTags } from '../models/Tag.js';
import { FolderRepository } from '../repositories/folder-repository.js';
import { NoteRepository } from '../repositories/note-repository.js';
import { VaultRepository } from '../repositories/vault-repository.js';
import { notificationEvents } from './notification-events.js';
import { PostService } from './post-service.js';
const formats = new Set(['markdown', 'plaintext', 'html']);
function inputError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validId(id) {
  return /^\d+$/.test(String(id));
}

function noteValues(body, existing = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw inputError('Invalid note');
  const title = body.title === undefined ? existing.title ?? 'Untitled'
    : typeof body.title === 'string' ? body.title.trim() : null;
  const content = body.content === undefined ? existing.content ?? '' : body.content;
  const format = body.format === undefined ? existing.format ?? 'markdown' : body.format;
  const tags = body.tags === undefined
    ? parseTags(existing.tags)
    : parseTags(body.tags);
  if (!formats.has(format)) throw inputError('Invalid note format');
  return { title, content, format, tags };
}

export const NoteService = {
  async listNotes(ownerId, vaultId) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return null;
    return NoteRepository.listNotes(vaultId);
  },

  async readNote(ownerId, vaultId, noteId) {
    if (!validId(noteId) || !await VaultRepository.findOwnedVault(vaultId, ownerId)) return null;
    return NoteRepository.findNote(vaultId, noteId);
  },

  async createNote(ownerId, vaultId, payload) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return null;
    const note = noteValues(payload);
    const root = await FolderRepository.findRootFolder(vaultId);
    const folderId = payload.folderId ?? root?.id;
    const folder = await FolderRepository.findFolder(vaultId, folderId);
    if (!folder || folder.kind === 'trash') throw inputError('Choose a non-Trash folder in this vault.');

    const [result] = await getPool().execute(
      'INSERT INTO notes (vault_id, folder_id, title, content, format, tags) VALUES (?, ?, ?, ?, ?, ?)',
      [vaultId, folder.id, note.title, note.content, note.format, JSON.stringify(note.tags)],
    );
    return NoteRepository.findNote(vaultId, result.insertId);
  },


  async updateNote(ownerId, vaultId, noteId, payload) {
    const existing = await this.readNote(ownerId, vaultId, noteId);

    if (!existing) return null;

    if (existing.folder_kind === 'trash') {
      throw inputError('Restore the note before editing it.', 409);
    }

    const note = noteValues(payload, existing);

    // Update the original note
    await getPool().execute(
      `UPDATE notes
      SET title = ?, content = ?, format = ?, tags = ?
      WHERE vault_id = ? AND id = ?`,
      [
        note.title,
        note.content,
        note.format,
        JSON.stringify(note.tags),
        vaultId,
        noteId,
      ],
    );

    // Check whether this note has a published blog post
    const [posts] = await getPool().execute(
      `SELECT id
      FROM blog_posts
      WHERE author_id = ?
        AND source_note_id = ?
        AND status = 'published'`,
      [ownerId, noteId],
    );

    if (posts[0]) {
      const postId = posts[0].id;

      // Update the published copy
      const [result] = await getPool().execute(
        `UPDATE blog_posts
        SET title = ?, content = ?, format = ?, tags = ?
        WHERE id = ? AND author_id = ? AND status = 'published'`,
        [
          note.title,
          note.content,
          note.format,
          JSON.stringify(note.tags),
          postId,
          ownerId,
        ],
      );

      // Notify bookmarkers only if the published post changed
      if (result.affectedRows > 0) {
        await notificationEvents.publish({
          type: 'post_updated',
          actorId: ownerId,
          postId,
        });
      }
    }

    return NoteRepository.findNote(vaultId, noteId);
  },


  async moveNote(ownerId, vaultId, noteId, { fromFolderId, toFolderId } = {}) {
    const note = await this.readNote(ownerId, vaultId, noteId);
    if (!note) return false;
    if (String(note.folder_id) !== String(fromFolderId)) {
      throw inputError('Note is no longer in the source folder.', 409);
    }
    const destination = await FolderRepository.findFolder(vaultId, toFolderId);
    if (!destination) throw inputError('Destination folder must be in the same vault.');

    // trashing a note takes its published post off the feed, keeps comments + upvote in cache
    if (destination.kind === 'trash' && note.folder_kind !== 'trash') {
      await PostService.unpublishPost(ownerId, vaultId, noteId);
    }

    await getPool().execute(
      'UPDATE notes SET folder_id = ? WHERE vault_id = ? AND id = ?',
      [destination.id, vaultId, noteId],
    );
    return true;
  },

  async permanentlyDeleteNote(ownerId, vaultId, noteId) {
    const note = await this.readNote(ownerId, vaultId, noteId);
    if (!note) return false;
    if (note.folder_kind !== 'trash') {
      throw inputError('Move the note to Trash before permanently deleting it.', 409);
    }

    await PostService.unpublishPost(ownerId, vaultId, noteId);

    const [result] = await getPool().execute(
      'DELETE FROM notes WHERE vault_id = ? AND id = ?',
      [vaultId, noteId],
    );
    return result.affectedRows > 0;
  },

  async emptyTrash(ownerId, vaultId) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return null;
    const trash = await FolderRepository.findTrashFolder(vaultId);
    if (!trash) return 0;

    const [notes] = await getPool().execute(
      'SELECT id FROM notes WHERE vault_id = ? AND folder_id = ?',
      [vaultId, trash.id],
    );
    for (const note of notes) {
      await PostService.unpublishPost(ownerId, vaultId, note.id);
    }

    const [result] = await getPool().execute(
      'DELETE FROM notes WHERE vault_id = ? AND folder_id = ?',
      [vaultId, trash.id],
    );
    return result.affectedRows;
  },

  // creates or refreshes the note copy for a remote blog post. BookmarkService provides the post payload
  async saveRemotePost(ownerId, vaultId, post) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) throw inputError('Vault not found', 404);

    const root = await FolderRepository.findRootFolder(vaultId);
    if (!root) throw inputError('Vault is missing its Root folder', 409);

    let folder = await FolderRepository.findNamedFolder(vaultId, 'Bookmarked');

    if (!folder) {
      const [created] = await getPool().execute(
        `INSERT INTO folders (vault_id, parent_folder_id, parent_folder_kind, name, kind)
         VALUES (?, ?, 'root', 'Bookmarked', 'normal')`,
        [vaultId, root.id],
      );
      folder = { id: created.insertId, parent_folder_id: root.id };
    } else if (String(folder.parent_folder_id) !== String(root.id)) {
      await getPool().execute(
        `UPDATE folders SET parent_folder_id = ?, parent_folder_kind = 'root'
         WHERE vault_id = ? AND id = ?`,
        [root.id, vaultId, folder.id],
      );
    }

    // Keep tags in the same normalized form as local notes.
    const tags = JSON.stringify(parseTags(post.tags));
    const [existingNotes] = await getPool().execute(
      'SELECT id FROM notes WHERE vault_id = ? AND source_post_id = ?',
      [vaultId, post.id],
    );

    if (existingNotes[0]) {
      await getPool().execute(
        `UPDATE notes SET folder_id = ?, title = ?, content = ?, format = ?, tags = ?
         WHERE vault_id = ? AND id = ?`,
        [folder.id, post.title, post.content, post.format, tags, vaultId, existingNotes[0].id],
      );
      return NoteRepository.findNote(vaultId, existingNotes[0].id);
    }

    const [created] = await getPool().execute(
      `INSERT INTO notes (vault_id, folder_id, source_post_id, title, content, format, tags)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [vaultId, folder.id, post.id, post.title, post.content, post.format, tags],
    );
    return NoteRepository.findNote(vaultId, created.insertId);
  },

  async removeRemotePost(ownerId, postId) {
    if (!validId(postId)) return 0;
    const [result] = await getPool().execute(
      `DELETE n FROM notes n JOIN vaults v ON v.id = n.vault_id
       WHERE n.source_post_id = ? AND v.owner_id = ?`,
      [postId, ownerId],
    );
    return result.affectedRows;
  },
};
