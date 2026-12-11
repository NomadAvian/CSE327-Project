import { getPool } from '../src/config/db.js';

function inputError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function findOwnedVault(vaultId, ownerId) {
  const [rows] = await getPool().execute(
    'SELECT id, name FROM vaults WHERE id = ? AND owner_id = ?',
    [vaultId, ownerId],
  );
  return rows[0] ?? null;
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
    if (!await findOwnedVault(vaultId, ownerId)) return null;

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
};
