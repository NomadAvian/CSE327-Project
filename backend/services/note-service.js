import { getPool } from '../src/config/db.js';

const formats = new Set(['markdown', 'plaintext', 'html']);
const fields = 'id, title, content, format, tags, created_at, updated_at';

function inputError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function validId(id) {
  return /^\d+$/.test(id);
}

function noteValues(body, existing = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw inputError('Invalid note.');
  }
  const title = body.title === undefined
    ? existing.title ?? 'Untitled'
    : typeof body.title === 'string' ? body.title.trim() : null;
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

export const NoteService = {
  async listNotes(ownerId) {
    const [notes] = await getPool().execute(
      `SELECT ${fields} FROM notes WHERE owner_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC, id DESC`,
      [ownerId],
    );
    return notes;
  },

  async readNote(id, ownerId) {
    if (!validId(id)) return null;
    return findNote(id, ownerId);
  },

  async createNote(ownerId, payload) {
    const note = noteValues(payload);
    const [result] = await getPool().execute(
      'INSERT INTO notes (owner_id, title, content, format, tags) VALUES (?, ?, ?, ?, ?)',
      [ownerId, note.title, note.content, note.format, JSON.stringify(note.tags)],
    );
    return findNote(result.insertId, ownerId);
  },

  async updateNote(id, ownerId, payload) {
    if (!validId(id)) return null;
    const existing = await findNote(id, ownerId);
    if (!existing) return null;
    const note = noteValues(payload, existing);
    await getPool().execute(
      `UPDATE notes SET title = ?, content = ?, format = ?, tags = ?
       WHERE id = ? AND owner_id = ? AND deleted_at IS NULL`,
      [note.title, note.content, note.format, JSON.stringify(note.tags), id, ownerId],
    );
    return findNote(id, ownerId);
  },

  async deleteNote(id, ownerId) {
    if (!validId(id)) return false;
    const [result] = await getPool().execute(
      'UPDATE notes SET deleted_at = UTC_TIMESTAMP() WHERE id = ? AND owner_id = ? AND deleted_at IS NULL',
      [id, ownerId],
    );
    return result.affectedRows > 0;
  },
};
