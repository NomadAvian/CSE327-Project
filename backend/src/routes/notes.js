import { Router } from 'express';
import { NoteService } from '../../services/note-service.js';
import { requireAuth } from './auth.js';

export const notesRouter = Router();
notesRouter.use(requireAuth);

notesRouter.get('/', async (request, response) => {
  const notes = await NoteService.listNotes(request.user.id);
  response.json({ notes });
});

notesRouter.get('/:id', async (request, response) => {
  const note = await NoteService.readNote(request.params.id, request.user.id);
  if (!note) return response.status(404).json({ error: 'Note not found.' });
  response.json({ note });
});

notesRouter.post('/', async (request, response) => {
  const note = await NoteService.createNote(request.user.id, request.body ?? {});
  response.status(201).json({ note });
});

notesRouter.put('/:id', async (request, response) => {
  const note = await NoteService.updateNote(
    request.params.id,
    request.user.id,
    request.body ?? {},
  );
  if (!note) return response.status(404).json({ error: 'Note not found.' });
  response.json({ note });
});

notesRouter.delete('/:id', async (request, response) => {
  const deleted = await NoteService.deleteNote(request.params.id, request.user.id);
  if (!deleted) return response.status(404).json({ error: 'Note not found.' });
  response.status(204).end();
});
