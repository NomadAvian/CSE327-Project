import { getPool } from '../src/config/db.js';
import { FolderRepository } from '../repositories/folder-repository.js';
import { VaultRepository } from '../repositories/vault-repository.js';

function inputError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export const FolderService = {
  async listFolders(ownerId, vaultId) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return null;
    return FolderRepository.listFolders(vaultId);
  },

  async createFolder(ownerId, vaultId, { name, parentFolderId } = {}) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return null;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 255
        || ['Root', 'Trash'].includes(name.trim())) {
      throw inputError('Folder name must be between 1 and 255 characters and cannot be Root or Trash.');
    }

    const folders = await this.listFolders(ownerId, vaultId);
    const parentId = parentFolderId ?? folders.find((folder) => folder.kind === 'root')?.id;
    const parent = await FolderRepository.findFolder(vaultId, parentId);
    if (!parent || !['root', 'normal'].includes(parent.kind)) {
      throw inputError('Choose a Root or normal folder in this vault.');
    }

    try {
      const [result] = await getPool().execute(
        `INSERT INTO folders (vault_id, parent_folder_id, parent_folder_kind, name, kind)
         VALUES (?, ?, ?, ?, 'normal')`,
        [vaultId, parent.id, parent.kind, name.trim()],
      );
      return FolderRepository.findFolder(vaultId, result.insertId);
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw inputError('A folder with that name already exists in this vault', 409);
      }
      throw error;
    }
  },

  async renameFolder(ownerId, vaultId, folderId, name) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return null;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 255
        || ['Root', 'Trash'].includes(name.trim())) {
      throw inputError('Folder name must be between 1 and 255 characters');
    }

    const folder = await FolderRepository.findFolder(vaultId, folderId);
    if (!folder || folder.kind !== 'normal') return null;

    try {
      await getPool().execute(
        'UPDATE folders SET name = ? WHERE vault_id = ? AND id = ? AND kind = ?',
        [name.trim(), vaultId, folderId, 'normal'],
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw inputError('A folder with that name already exists in this vault', 409);
      }
      throw error;
    }

    return FolderRepository.findFolder(vaultId, folderId);
  },

  async deleteFolder(ownerId, vaultId, folderId) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return false;
    const folder = await FolderRepository.findFolder(vaultId, folderId);
    if (!folder || folder.kind !== 'normal') return false;

    const [[{ count }]] = await getPool().execute(
      `SELECT (SELECT COUNT(*) FROM notes WHERE vault_id = ? AND folder_id = ?) +
              (SELECT COUNT(*) FROM folders WHERE vault_id = ? AND parent_folder_id = ?) AS count`,
      [vaultId, folderId, vaultId, folderId],
    );
    if (Number(count)) {
      throw inputError('Move or delete the folder contents before deleting this folder.', 409);
    }

    const [result] = await getPool().execute(
      "DELETE FROM folders WHERE vault_id = ? AND id = ? AND kind = 'normal'",
      [vaultId, folderId],
    );
    return result.affectedRows > 0;
  },

  async moveFolder(ownerId, vaultId, folderId, parentFolderId) {
    if (!await VaultRepository.findOwnedVault(vaultId, ownerId)) return false;
    const folder = await FolderRepository.findFolder(vaultId, folderId);
    const parent = await FolderRepository.findFolder(vaultId, parentFolderId);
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
    if (isDescendant) {
      throw inputError('A folder cannot be moved inside itself or one of its descendants.');
    }

    await getPool().execute(
      'UPDATE folders SET parent_folder_id = ?, parent_folder_kind = ? WHERE vault_id = ? AND id = ?',
      [parent.id, parent.kind, vaultId, folderId],
    );
    return true;
  },
};
