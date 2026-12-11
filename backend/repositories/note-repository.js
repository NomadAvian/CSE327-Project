import { getPool } from '../src/config/db.js';

const fields = 'n.id, n.vault_id, n.folder_id, n.source_post_id, n.title, n.content, n.format, n.tags, n.created_at, n.updated_at, f.name AS folder_name, f.kind AS folder_kind';

export const NoteRepository = {
  async listNotes(vaultId) {
    const [notes] = await getPool().execute(
      `SELECT ${fields} FROM notes n JOIN folders f ON f.vault_id = n.vault_id AND f.id = n.folder_id
       WHERE n.vault_id = ? ORDER BY n.updated_at DESC, n.id DESC`,
      [vaultId],
    );
    return notes;
  },

  async findNote(vaultId, noteId) {
    const [rows] = await getPool().execute(
      `SELECT ${fields} FROM notes n JOIN folders f ON f.vault_id = n.vault_id AND f.id = n.folder_id
       WHERE n.vault_id = ? AND n.id = ?`,
      [vaultId, noteId],
    );
    return rows[0] ?? null;
  },
};
