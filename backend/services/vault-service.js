import { getPool } from '../src/config/db.js';
import { VaultRepository } from '../repositories/vault-repository.js';
import { PostService } from './post-service.js';

function inputError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export const VaultService = {
  async listVaults(ownerId) {
    const pool = getPool();
    const [vaults] = await pool.execute(
      'SELECT id, name FROM vaults WHERE owner_id = ? ORDER BY id',
      [ownerId],
    );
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
        "INSERT INTO folders (vault_id, name, kind) VALUES (?, 'Root', 'root'), (?, 'Trash', 'trash')",
        [vaultId, vaultId],
      );
      await connection.commit();
      return [{ id: vaultId, name: 'My Vault' }];
    } catch (error) {
      await connection.rollback();
      if (error.code === 'ER_DUP_ENTRY') {
        const [existing] = await pool.execute(
          'SELECT id, name FROM vaults WHERE owner_id = ? ORDER BY id',
          [ownerId],
        );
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
        "INSERT INTO folders (vault_id, name, kind) VALUES (?, 'Root', 'root'), (?, 'Trash', 'trash')",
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
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return null;

    try {
      await getPool().execute(
        'UPDATE vaults SET name = ? WHERE id = ? AND owner_id = ?',
        [name.trim(), vaultId, ownerId],
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw inputError('A vault with that name already exists', 409);
      }
      throw error;
    }

    return { id: Number(vaultId), name: name.trim() };
  },

  // Deletes the vault with every folder and note inside it. Posts backed by
  // those notes come off the blog feed first, so no orphan stays published.
  async deleteVault(ownerId, vaultId) {
    if (!/^\d+$/.test(String(vaultId))) return false;
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return false;

    const [notes] = await getPool().execute(
      'SELECT id FROM notes WHERE vault_id = ?',
      [vaultId],
    );
    for (const note of notes) {
      await PostService.unpublishPost(ownerId, vaultId, note.id);
    }

    const connection = await getPool().getConnection();
    try {
      await connection.beginTransaction();

      await connection.execute('DELETE FROM notes WHERE vault_id = ?', [vaultId]);

      // Folders reference their parents, so children go first.
      const [folders] = await connection.execute(
        `WITH RECURSIVE tree AS (
           SELECT id, 0 AS depth
           FROM folders
           WHERE vault_id = ? AND parent_folder_id IS NULL
           UNION ALL
           SELECT f.id, t.depth + 1
           FROM folders f
           JOIN tree t ON f.vault_id = ? AND f.parent_folder_id = t.id
         )
         SELECT id FROM tree ORDER BY depth DESC`,
        [vaultId, vaultId],
      );
      for (const folder of folders) {
        await connection.execute(
          'DELETE FROM folders WHERE vault_id = ? AND id = ?',
          [vaultId, folder.id],
        );
      }

      const [result] = await connection.execute(
        'DELETE FROM vaults WHERE id = ? AND owner_id = ?',
        [vaultId, ownerId],
      );
      await connection.commit();
      return result.affectedRows > 0;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
};
