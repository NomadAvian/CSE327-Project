import { getPool } from '../src/config/db.js';

export const FolderRepository = {
  async listFolders(vaultId) {
    const [rows] = await getPool().execute(
      `SELECT id, vault_id, parent_folder_id, parent_folder_kind, name, kind
       FROM folders WHERE vault_id = ? ORDER BY id`,
      [vaultId],
    );
    return rows;
  },

  async findFolder(vaultId, folderId) {
    const [rows] = await getPool().execute(
      'SELECT id, vault_id, parent_folder_id, parent_folder_kind, name, kind FROM folders WHERE vault_id = ? AND id = ?',
      [vaultId, folderId],
    );
    return rows[0] ?? null;
  },

  async findRootFolder(vaultId) {
    const [rows] = await getPool().execute(
      "SELECT id, vault_id, parent_folder_id, parent_folder_kind, name, kind FROM folders WHERE vault_id = ? AND kind = 'root'",
      [vaultId],
    );
    return rows[0] ?? null;
  },

  async findTrashFolder(vaultId) {
    const [rows] = await getPool().execute(
      "SELECT id, vault_id, parent_folder_id, parent_folder_kind, name, kind FROM folders WHERE vault_id = ? AND kind = 'trash'",
      [vaultId],
    );
    return rows[0] ?? null;
  },

  async findNamedFolder(vaultId, name, kind = 'normal') {
    const [rows] = await getPool().execute(
      'SELECT id, vault_id, parent_folder_id, parent_folder_kind, name, kind FROM folders WHERE vault_id = ? AND name = ? AND kind = ?',
      [vaultId, name, kind],
    );
    return rows[0] ?? null;
  },
};
