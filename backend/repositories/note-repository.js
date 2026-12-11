import { getPool } from '../src/config/db.js';

const fields = 'n.id, n.vault_id, n.folder_id, n.source_post_id, n.title, n.content, n.format, n.tags, n.created_at, n.updated_at, f.name AS folder_name, f.kind AS folder_kind, p.id AS blog_post_id, p.status AS blog_post_status';
const joins = `JOIN folders f ON f.vault_id = n.vault_id AND f.id = n.folder_id
  LEFT JOIN blog_posts p ON p.id = (
    SELECT MAX(bp.id)
    FROM blog_posts bp JOIN vaults v ON v.id = n.vault_id
    WHERE bp.source_note_id = n.id AND bp.author_id = v.owner_id
  )`;

export const NoteRepository = {
  async listNotes(vaultId) {
    const [notes] = await getPool().execute(
      `SELECT ${fields} FROM notes n ${joins}
       WHERE n.vault_id = ? ORDER BY n.updated_at DESC, n.id DESC`,
      [vaultId],
    );
    return notes;
  },

  async findNote(vaultId, noteId) {
    const [rows] = await getPool().execute(
      `SELECT ${fields} FROM notes n ${joins}
       WHERE n.vault_id = ? AND n.id = ?`,
      [vaultId, noteId],
    );
    return rows[0] ?? null;
  },
};
