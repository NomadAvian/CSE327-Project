import { Router } from 'express';
import { NoteService } from '../main/services/note-service.js';

export const notesRouter = Router();

// local note CRUD – all persistence goes through NoteService (SQLite)

notesRouter.get('/', async (_request, response) => {
  const notes = await NoteService.listNotes();
  response.json({ notes });
});

notesRouter.get('/:id', async (request, response) => {
  const note = await NoteService.readNote(request.params.id);
  if (!note) {
    response.status(404).json({ error: 'Note not found' });
    return;
  }
  response.json({ note });
});

notesRouter.post('/', async (request, response) => {
  const note = await NoteService.createNote(request.body ?? {});
  response.status(201).json({ note });
});

notesRouter.put('/:id', async (request, response) => {
  const note = await NoteService.updateNote(request.params.id, request.body ?? {});
  if (!note) {
    response.status(404).json({ error: 'Note not found' });
    return;
  }
  response.json({ note });
});

notesRouter.delete('/:id', async (request, response) => {
  const deleted = await NoteService.purgeNote(request.params.id);
  if (!deleted) {
    response.status(404).json({ error: 'Note not found' });
    return;
  }
  response.status(204).end();
});
