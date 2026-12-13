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


  async searchByTitle(vaultId, query) {
    const pool = getPool();
    const trimmed = query.trim();

    let sql = `
      SELECT ${fields}
      FROM notes n
      JOIN folders f
        ON f.vault_id = n.vault_id
        AND f.id = n.folder_id
      WHERE n.vault_id = ?
        AND f.kind <> 'trash'
    `;

    const params = [vaultId];

    if (trimmed) {
      sql += ` AND LOCATE(LOWER(?), LOWER(n.title)) > 0`;
      params.push(trimmed);

      sql += `
        ORDER BY
          CASE
            WHEN LOWER(n.title) = LOWER(?) THEN 0
            WHEN LOWER(n.title) LIKE CONCAT(LOWER(?), '%') THEN 1
            ELSE 2
          END,
          n.updated_at DESC,
          n.id DESC
      `;

      params.push(trimmed, trimmed);
    } else {
      sql += ` ORDER BY n.updated_at DESC, n.id DESC`;
    }

    sql += ` LIMIT 10`;

    const [results] = await pool.execute(sql, params);
    return results;
  },

  async searchByTag(vaultId, query) {
    const trimmed = query.trim();

    if (!trimmed) return [];

    const [results] = await getPool().execute(
      `
        SELECT ${fields}
        FROM notes n
        JOIN folders f
          ON f.vault_id = n.vault_id
          AND f.id = n.folder_id
        WHERE n.vault_id = ?
          AND f.kind <> 'trash'
          AND EXISTS (
            SELECT 1
            FROM JSON_TABLE(
              n.tags,
              '$[*]' COLUMNS (
                tag_value VARCHAR(255) PATH '$'
              )
            ) AS note_tags
            WHERE LOCATE(
              LOWER(?),
              LOWER(note_tags.tag_value)
            ) > 0
          )
        ORDER BY n.updated_at DESC, n.id DESC
        LIMIT 10
      `,
      [vaultId, trimmed],
    );

    return results;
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
