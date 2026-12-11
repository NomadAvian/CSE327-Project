import { getPool } from '../src/config/db.js';

export const VaultRepository = {
  async findOwnedVault(vaultId, ownerId) {
    const [rows] = await getPool().execute(
      'SELECT id, name FROM vaults WHERE id = ? AND owner_id = ?',
      [vaultId, ownerId],
    );
    return rows[0] ?? null;
  },
};
