import { getPool } from '../src/config/db.js';

const formats = new Set(['markdown', 'plaintext', 'html']);
const fields = 'n.id, n.vault_id, n.folder_id, n.source_post_id, n.title, n.content, n.format, n.tags, n.created_at, n.updated_at, f.name AS folder_name, f.kind AS folder_kind';

function tagList(value) {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value !== 'string' || !value.trim()) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return value.split(',').map((tag) => tag.trim()).filter(Boolean);
  }
}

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
  const tags = body.tags === undefined ? existing.tags ?? [] : body.tags;
  if (!formats.has(format)) throw inputError('Invalid note format');
  return { title, content, format, tags };
}

async function findOwnedVault(vaultId, ownerId) {
  const [rows] = await getPool().execute(
    'SELECT id, name FROM vaults WHERE id = ? AND owner_id = ?',
    [vaultId, ownerId],
  );
  return rows[0] ?? null;
}

async function findFolder(vaultId, folderId) {
  const [rows] = await getPool().execute(
    'SELECT id, vault_id, parent_folder_id, parent_folder_kind, name, kind FROM folders WHERE vault_id = ? AND id = ?',
    [vaultId, folderId],
  );
  return rows[0] ?? null;
}

async function findNote(vaultId, noteId) {
  const [rows] = await getPool().execute(
    `SELECT ${fields} FROM notes n JOIN folders f ON f.vault_id = n.vault_id AND f.id = n.folder_id
     WHERE n.vault_id = ? AND n.id = ?`,
    [vaultId, noteId],
  );
  return rows[0] ?? null;
}

export const NoteService = {
  async listVaults(ownerId) {
    const pool = getPool();
    const [vaults] = await pool.execute('SELECT id, name FROM vaults WHERE owner_id = ? ORDER BY id', [ownerId]);
    if (vaults.length) return vaults;

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute(
        'INSERT INTO vaults (owner_id, name) VALUES (?, ?)',
        [ownerId, 'My Vault'],
      );
      const vaultId = result.insertId;
      await connection.execute(
        `INSERT INTO folders (vault_id, name, kind) VALUES (?, 'Root', 'root'), (?, 'Trash', 'trash')`,
        [vaultId, vaultId],
      );
      await connection.commit();
      return [{ id: vaultId, name: 'My Vault' }];
    } catch (error) {
      await connection.rollback();
      if (error.code === 'ER_DUP_ENTRY') {
        const [existing] = await pool.execute('SELECT id, name FROM vaults WHERE owner_id = ? ORDER BY id', [ownerId]);
        if (existing.length) return existing;
      }
      throw error;
    } finally {
      connection.release();
    }
  },
  async createVault(ownerId, name) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 255) {
      throw inputError('Vault name must be between 1 and 255 characters');
    }

    const connection = await getPool().getConnection();
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute(
        'INSERT INTO vaults (owner_id, name) VALUES (?, ?)',
        [ownerId, name.trim()],
      );
      await connection.execute(
        `INSERT INTO folders (vault_id, name, kind) VALUES (?, 'Root', 'root'), (?, 'Trash', 'trash')`,
        [result.insertId, result.insertId],
      );
      await connection.commit();
      return { id: result.insertId, name: name.trim() };
    } catch (error) {
      await connection.rollback();
      if (error.code === 'ER_DUP_ENTRY') {
        throw inputError('A vault with that name already exists', 409);
      }
      throw error;
    } finally {
      connection.release();
    }
  },

  async renameVault(ownerId, vaultId, name) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 255) {
      throw inputError('Vault name must be between 1 and 255 characters');
    }
    if (!await findOwnedVault(vaultId, ownerId)) return null;

    try {
      await getPool().execute(
        'UPDATE vaults SET name = ? WHERE id = ? AND owner_id = ?',
        [name.trim(), vaultId, ownerId],
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw inputError('A vault with that name already exists', 409);
      throw error;
    }

    return { id: Number(vaultId), name: name.trim() };
  },

  async listFolders(ownerId, vaultId) {
    if (!await findOwnedVault(vaultId, ownerId)) return null;
    const [folders] = await getPool().execute(
      `SELECT f.id, f.vault_id, f.parent_folder_id, f.parent_folder_kind, f.name, f.kind
       FROM folders f JOIN vaults v ON v.id = f.vault_id
       WHERE f.vault_id = ? AND v.owner_id = ? ORDER BY f.id`,
      [vaultId, ownerId],
    );
    return folders;
  },

  async createFolder(ownerId, vaultId, { name, parentFolderId } = {}) {
    if (!await findOwnedVault(vaultId, ownerId)) return null;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 255 || ['Root', 'Trash'].includes(name.trim())) {
      throw inputError('Folder name must be between 1 and 255 characters and cannot be Root or Trash.');
    }
    const parentId = parentFolderId ?? (await this.listFolders(ownerId, vaultId)).find((folder) => folder.kind === 'root')?.id;
    const parent = await findFolder(vaultId, parentId);
    if (!parent || !['root', 'normal'].includes(parent.kind)) throw inputError('Choose a Root or normal folder in this vault.');
    try {
      const [result] = await getPool().execute(
        `INSERT INTO folders (vault_id, parent_folder_id, parent_folder_kind, name, kind)
         VALUES (?, ?, ?, ?, 'normal')`,
        [vaultId, parent.id, parent.kind, name.trim()],
      );
      return findFolder(vaultId, result.insertId);
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw inputError('A folder with that name already exists in this vault', 409);
      throw error;
    }
  },

  async renameFolder(ownerId, vaultId, folderId, name) {
    if (!await findOwnedVault(vaultId, ownerId)) return null;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 255 || ['Root', 'Trash'].includes(name.trim())) {
      throw inputError('Folder name must be between 1 and 255 characters');
    }
    const folder = await findFolder(vaultId, folderId);
    if (!folder || folder.kind !== 'normal') return null;
    try {
      await getPool().execute(
        'UPDATE folders SET name = ? WHERE vault_id = ? AND id = ? AND kind = ?',
        [name.trim(), vaultId, folderId, 'normal'],
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw inputError('A folder with that name already exists in this vault', 409);
      throw error;
    }
    return findFolder(vaultId, folderId);
  },

  async deleteFolder(ownerId, vaultId, folderId) {
    if (!await findOwnedVault(vaultId, ownerId)) return false;
    const folder = await findFolder(vaultId, folderId);
    if (!folder || folder.kind !== 'normal') return false;
    const [[{ count }]] = await getPool().execute(
      `SELECT (SELECT COUNT(*) FROM notes WHERE vault_id = ? AND folder_id = ?) +
              (SELECT COUNT(*) FROM folders WHERE vault_id = ? AND parent_folder_id = ?) AS count`,
      [vaultId, folderId, vaultId, folderId],
    );
    if (Number(count)) throw inputError('Move or delete the folder contents before deleting this folder.', 409);
    const [result] = await getPool().execute(
      'DELETE FROM folders WHERE vault_id = ? AND id = ? AND kind = \'normal\'',
      [vaultId, folderId],
    );
    return result.affectedRows > 0;
  },

  async moveFolder(ownerId, vaultId, folderId, parentFolderId) {
    if (!await findOwnedVault(vaultId, ownerId)) return false;
    const folder = await findFolder(vaultId, folderId);
    const parent = await findFolder(vaultId, parentFolderId);
    if (!folder || folder.kind !== 'normal') return false;
    if (!parent || !['root', 'normal'].includes(parent.kind)) {
      throw inputError('Choose a Root or normal folder in this vault');
    }

    const [[{ isDescendant }]] = await getPool().execute(
      `WITH RECURSIVE descendants AS (
         SELECT id FROM folders WHERE vault_id = ? AND id = ?
         UNION
         SELECT child.id FROM folders child
         JOIN descendants parent ON child.parent_folder_id = parent.id
         WHERE child.vault_id = ?
       )
       SELECT EXISTS(SELECT 1 FROM descendants WHERE id = ?) AS isDescendant`,
      [vaultId, folderId, vaultId, parentFolderId],
    );
    if (isDescendant) throw inputError('A folder cannot be moved inside itself or one of its descendants.');

    await getPool().execute(
      'UPDATE folders SET parent_folder_id = ?, parent_folder_kind = ? WHERE vault_id = ? AND id = ?',
      [parent.id, parent.kind, vaultId, folderId],
    );
    return true;
  },

  async listNotes(ownerId, vaultId) {
    if (!await findOwnedVault(vaultId, ownerId)) return null;
    const [notes] = await getPool().execute(
      `SELECT ${fields} FROM notes n JOIN folders f ON f.vault_id = n.vault_id AND f.id = n.folder_id
       WHERE n.vault_id = ? ORDER BY n.updated_at DESC, n.id DESC`,
      [vaultId],
    );
    return notes;
  },

  async readNote(ownerId, vaultId, noteId) {
    if (!validId(noteId) || !await findOwnedVault(vaultId, ownerId)) return null;
    return findNote(vaultId, noteId);
  },

  async createNote(ownerId, vaultId, payload) {
    if (!await findOwnedVault(vaultId, ownerId)) return null;
    const note = noteValues(payload);
    const folders = await this.listFolders(ownerId, vaultId);
    const folderId = payload.folderId ?? folders.find((folder) => folder.kind === 'root')?.id;
    const folder = await findFolder(vaultId, folderId);
    if (!folder || folder.kind === 'trash') throw inputError('Choose a non-Trash folder in this vault.');
    const [result] = await getPool().execute(
      'INSERT INTO notes (vault_id, folder_id, title, content, format, tags) VALUES (?, ?, ?, ?, ?, ?)',
      [vaultId, folder.id, note.title, note.content, note.format, JSON.stringify(note.tags)],
    );
    return findNote(vaultId, result.insertId);
  },

  async updateNote(ownerId, vaultId, noteId, payload) {
    const existing = await this.readNote(ownerId, vaultId, noteId);
    if (!existing) return null;
    if (existing.folder_kind === 'trash') throw inputError('Restore the note before editing it.', 409);
    const note = noteValues(payload, existing);
    await getPool().execute(
      `UPDATE notes SET title = ?, content = ?, format = ?, tags = ?
       WHERE vault_id = ? AND id = ?`,
      [note.title, note.content, note.format, JSON.stringify(note.tags), vaultId, noteId],
    );
    return findNote(vaultId, noteId);
  },

  // Bookmarking a blog post puts a linked copy in Root/Bookmarked. The note
  // keeps source_post_id, so the editor can mark it as remote and a later
  // observer can sync edits from the original post.
  async ensureBookmarkNote(ownerId, vaultId, postId) {
    if (!validId(postId)) throw inputError('Post not found', 404);
    if (!await findOwnedVault(vaultId, ownerId)) throw inputError('Vault not found', 404);

    const [postRows] = await getPool().execute(
      "SELECT id, title, content, format, tags FROM blog_posts WHERE id = ? AND status = 'published'",
      [postId],
    );
    const post = postRows[0];
    if (!post) throw inputError('Post not found', 404);

    const [rootRows] = await getPool().execute(
      "SELECT id FROM folders WHERE vault_id = ? AND kind = 'root'",
      [vaultId],
    );
    const root = rootRows[0];
    if (!root) throw inputError('Vault is missing its Root folder', 409);

    const [existingFolders] = await getPool().execute(
      "SELECT id, parent_folder_id FROM folders WHERE vault_id = ? AND name = 'Bookmarked' AND kind = 'normal'",
      [vaultId],
    );
    let folder = existingFolders[0];
    if (!folder) {
      const [created] = await getPool().execute(
        `INSERT INTO folders (vault_id, parent_folder_id, parent_folder_kind, name, kind)
         VALUES (?, ?, 'root', 'Bookmarked', 'normal')`,
        [vaultId, root.id],
      );
      folder = { id: created.insertId, parent_folder_id: root.id };
    } else if (String(folder.parent_folder_id) !== String(root.id)) {
      // Keep the bookmark folder under Root even if it was moved elsewhere.
      await getPool().execute(
        `UPDATE folders SET parent_folder_id = ?, parent_folder_kind = 'root'
         WHERE vault_id = ? AND id = ?`,
        [root.id, vaultId, folder.id],
      );
    }

    const tags = JSON.stringify(tagList(post.tags));
    const [notes] = await getPool().execute(
      'SELECT id FROM notes WHERE vault_id = ? AND source_post_id = ?',
      [vaultId, postId],
    );

    if (notes[0]) {
      // Re-bookmarking an existing post refreshes the copy.
      await getPool().execute(
        `UPDATE notes SET folder_id = ?, title = ?, content = ?, format = ?, tags = ?
         WHERE vault_id = ? AND id = ?`,
        [folder.id, post.title, post.content, post.format, tags, vaultId, notes[0].id],
      );
      return findNote(vaultId, notes[0].id);
    }

    const [created] = await getPool().execute(
      `INSERT INTO notes (vault_id, folder_id, source_post_id, title, content, format, tags)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [vaultId, folder.id, post.id, post.title, post.content, post.format, tags],
    );
    return findNote(vaultId, created.insertId);
  },

  // Removing the bookmark removes its linked note from any of the user's vaults.
  async removeBookmarkNote(ownerId, postId) {
    if (!validId(postId)) return 0;
    const [result] = await getPool().execute(
      `DELETE n FROM notes n JOIN vaults v ON v.id = n.vault_id
       WHERE n.source_post_id = ? AND v.owner_id = ?`,
      [postId, ownerId],
    );
    return result.affectedRows;
  },

  async moveNote(ownerId, vaultId, noteId, { fromFolderId, toFolderId } = {}) {
    const note = await this.readNote(ownerId, vaultId, noteId);
    if (!note) return false;
    if (String(note.folder_id) !== String(fromFolderId)) throw inputError('Note is no longer in the source folder.', 409);
    const destination = await findFolder(vaultId, toFolderId);
    if (!destination) throw inputError('Destination folder must be in the same vault.');
    await getPool().execute(
      'UPDATE notes SET folder_id = ? WHERE vault_id = ? AND id = ?',
      [destination.id, vaultId, noteId],
    );
    return true;
  },

  async permanentlyDeleteNote(ownerId, vaultId, noteId) {
    const note = await this.readNote(ownerId, vaultId, noteId);
    if (!note) return false;
    if (note.folder_kind !== 'trash') throw inputError('Move the note to Trash before permanently deleting it.', 409);
    const [result] = await getPool().execute(
      'DELETE FROM notes WHERE vault_id = ? AND id = ?',
      [vaultId, noteId],
    );
    return result.affectedRows > 0;
  },

  // Permanently remove every note in the vault's Trash. Returns the number of
  // deleted notes, or null when the vault does not belong to this user.
  async emptyTrash(ownerId, vaultId) {
    if (!await findOwnedVault(vaultId, ownerId)) return null;
    const [rows] = await getPool().execute(
      "SELECT id FROM folders WHERE vault_id = ? AND kind = 'trash'",
      [vaultId],
    );
    const trash = rows[0];
    if (!trash) return 0;
    const [result] = await getPool().execute(
      'DELETE FROM notes WHERE vault_id = ? AND folder_id = ?',
      [vaultId, trash.id],
    );
    return result.affectedRows;
  },
};
