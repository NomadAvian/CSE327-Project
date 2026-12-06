import { Router } from 'express';
import { getPool } from '../config/db.js';
import { requireAuth } from './auth.js';

export const notesRouter = Router();
notesRouter.use(requireAuth);

const formats = new Set(['markdown', 'plaintext', 'html']);
const fields = 'id, title, content, format, tags, created_at, updated_at';

function inputError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function validId(value) {
  return /^\d+$/.test(value);
}

function noteValues(body, existing = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw inputError('Invalid note.');
  }
  const title = body.title === undefined ? existing.title ?? 'Untitled' : typeof body.title === 'string' ? body.title.trim() : null;
  const content = body.content === undefined ? existing.content ?? '' : body.content;
  const format = body.format === undefined ? existing.format ?? 'markdown' : body.format;
  const tags = body.tags === undefined ? existing.tags ?? [] : body.tags;

  if (typeof title !== 'string' || !title || title.length > 255) {
    throw inputError('Note title must be between 1 and 255 characters.');
  }
  if (typeof content !== 'string' || content.length > 1_000_000) {
    throw inputError('Note content is invalid or too large.');
  }
  if (!formats.has(format)) throw inputError('Invalid note format.');
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string' || tag.length > 100)) {
    throw inputError('Note tags must be strings of at most 100 characters.');
  }
  return { title, content, format, tags };
}

async function findNote(id, ownerId) {
  const [rows] = await getPool().execute(
    `SELECT ${fields} FROM notes WHERE id = ? AND owner_id = ? AND deleted_at IS NULL`,
    [id, ownerId],
  );
  return rows[0] ?? null;
}

notesRouter.get('/', async (request, response) => {
  const [notes] = await getPool().execute(
    `SELECT ${fields} FROM notes WHERE owner_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC, id DESC`,
    [request.user.id],
  );
  response.json({ notes });
});

notesRouter.get('/:id', async (request, response) => {
  if (!validId(request.params.id)) return response.status(404).json({ error: 'Note not found.' });
  const note = await findNote(request.params.id, request.user.id);
  if (!note) return response.status(404).json({ error: 'Note not found.' });
  response.json({ note });
});

notesRouter.post('/', async (request, response) => {
  const note = noteValues(request.body);
  const [result] = await getPool().execute(
    'INSERT INTO notes (owner_id, title, content, format, tags) VALUES (?, ?, ?, ?, ?)',
    [request.user.id, note.title, note.content, note.format, JSON.stringify(note.tags)],
  );
  response.status(201).json({ note: await findNote(result.insertId, request.user.id) });
});

notesRouter.put('/:id', async (request, response) => {
  if (!validId(request.params.id)) return response.status(404).json({ error: 'Note not found.' });
  const existing = await findNote(request.params.id, request.user.id);
  if (!existing) return response.status(404).json({ error: 'Note not found.' });

  const note = noteValues(request.body, existing);
  await getPool().execute(
    `UPDATE notes SET title = ?, content = ?, format = ?, tags = ?
     WHERE id = ? AND owner_id = ? AND deleted_at IS NULL`,
    [note.title, note.content, note.format, JSON.stringify(note.tags), request.params.id, request.user.id],
  );
  response.json({ note: await findNote(request.params.id, request.user.id) });
});

notesRouter.delete('/:id', async (request, response) => {
  if (!validId(request.params.id)) return response.status(404).json({ error: 'Note not found.' });
  const [result] = await getPool().execute(
    'UPDATE notes SET deleted_at = UTC_TIMESTAMP() WHERE id = ? AND owner_id = ? AND deleted_at IS NULL',
    [request.params.id, request.user.id],
  );
  if (!result.affectedRows) return response.status(404).json({ error: 'Note not found.' });
  response.status(204).end();
});
