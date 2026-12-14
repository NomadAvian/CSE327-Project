import { Router } from 'express';
import { FolderService } from '../../services/folder-service.js';
import { NoteService } from '../../services/note-service.js';
import { VaultService } from '../../services/vault-service.js';
import { requireAuth } from './auth.js';
import { searchLocalNotes } from '../../search/LocalNoteSearch.js';

export const vaultsRouter = Router();
vaultsRouter.use(requireAuth);

vaultsRouter.get('/', async (request, response) => {
  const vaults = await VaultService.listVaults(request.user.id);
  response.json({ vaults });
});

vaultsRouter.post('/', async (request, response) => {
  const vault = await VaultService.createVault(request.user.id, request.body?.name);
  response.status(201).json({ vault });
});

vaultsRouter.put('/:vaultId', async (request, response) => {
  const vault = await VaultService.renameVault(
    request.user.id,
    request.params.vaultId,
    request.body?.name,
  );
  if (!vault) return response.status(404).json({ error: 'Vault not found.' });
  response.json({ vault });
});

vaultsRouter.delete('/:vaultId', async (request, response) => {
  const deleted = await VaultService.deleteVault(request.user.id, request.params.vaultId);
  if (!deleted) return response.status(404).json({ error: 'Vault not found.' });
  response.status(204).end();
});

vaultsRouter.get('/:vaultId/folders', async (request, response) => {
  const folders = await FolderService.listFolders(request.user.id, request.params.vaultId);
  if (!folders) return response.status(404).json({ error: 'Vault not found.' });
  response.json({ folders });
});

vaultsRouter.post('/:vaultId/folders', async (request, response) => {
  const folder = await FolderService.createFolder(request.user.id, request.params.vaultId, request.body ?? {});
  if (!folder) return response.status(404).json({ error: 'Vault not found.' });
  response.status(201).json({ folder });
});

vaultsRouter.put('/:vaultId/folders/:folderId', async (request, response) => {
  const folder = await FolderService.renameFolder(
    request.user.id,
    request.params.vaultId,
    request.params.folderId,
    request.body?.name,
  );
  if (!folder) return response.status(404).json({ error: 'Folder not found.' });
  response.json({ folder });
});

vaultsRouter.post('/:vaultId/folders/:folderId/move', async (request, response) => {
  const moved = await FolderService.moveFolder(
    request.user.id,
    request.params.vaultId,
    request.params.folderId,
    request.body?.parentFolderId,
  );
  if (!moved) return response.status(404).json({ error: 'Folder not found.' });
  response.status(204).end();
});

vaultsRouter.delete('/:vaultId/folders/:folderId', async (request, response) => {
  const deleted = await FolderService.deleteFolder(request.user.id, request.params.vaultId, request.params.folderId);
  if (!deleted) return response.status(404).json({ error: 'Folder not found.' });
  response.status(204).end();
});

vaultsRouter.delete('/:vaultId/trash', async (request, response) => {
  const deleted = await NoteService.emptyTrash(request.user.id, request.params.vaultId);
  if (deleted === null) return response.status(404).json({ error: 'Vault not found.' });
  response.json({ deleted });
});

vaultsRouter.get('/:vaultId/search', async (request, response, next) => {
  try {
    const result = await searchLocalNotes(
      request.user.id,
      request.params.vaultId,
      request.query.q ?? '',
    );

    if (!result) {
      return response.status(404).json({ error: 'Vault not found.' });
    }

    response.json(result);
  } catch (error) {
    next(error);
  }
});

vaultsRouter.get('/:vaultId/notes', async (request, response) => {
  const notes = await NoteService.listNotes(request.user.id, request.params.vaultId);
  if (!notes) return response.status(404).json({ error: 'Vault not found.' });
  response.json({ notes });
});

vaultsRouter.post('/:vaultId/notes', async (request, response) => {
  const note = await NoteService.createNote(request.user.id, request.params.vaultId, request.body ?? {});
  if (!note) return response.status(404).json({ error: 'Vault not found.' });
  response.status(201).json({ note });
});

vaultsRouter.get('/:vaultId/notes/:noteId', async (request, response) => {
  const note = await NoteService.readNote(request.user.id, request.params.vaultId, request.params.noteId);
  if (!note) return response.status(404).json({ error: 'Note not found.' });
  response.json({ note });
});

vaultsRouter.put('/:vaultId/notes/:noteId', async (request, response) => {
  const note = await NoteService.updateNote(
    request.user.id,
    request.params.vaultId,
    request.params.noteId,
    request.body ?? {},
  );
  if (!note) return response.status(404).json({ error: 'Note not found.' });
  response.json({ note });
});

vaultsRouter.post('/:vaultId/notes/:noteId/move', async (request, response) => {
  const moved = await NoteService.moveNote(
    request.user.id,
    request.params.vaultId,
    request.params.noteId,
    request.body ?? {},
  );
  if (!moved) return response.status(404).json({ error: 'Note not found.' });
  response.status(204).end();
});

vaultsRouter.delete('/:vaultId/notes/:noteId', async (request, response) => {
  const deleted = await NoteService.permanentlyDeleteNote(
    request.user.id,
    request.params.vaultId,
    request.params.noteId,
  );
  if (!deleted) return response.status(404).json({ error: 'Note not found.' });
  response.status(204).end();
});
