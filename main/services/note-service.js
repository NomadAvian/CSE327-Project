/**
 * NoteService – local file + SQLite operations.
 * All methods work offline.
 */

import { getDb } from '../db/sqlite.js';
import { LocalNote } from '../models/Note.js';

const MAX_TITLE_LENGTH = 255;
const DEFAULT_TITLE = 'Untitled';

export class NoteTitleConflictError extends Error {
  constructor(title) {
    super(`A note named "${title}" already exists.`);
    this.name = 'NoteTitleConflictError';
    this.code = 'TITLE_CONFLICT';
  }
}

export class NoteTitleInvalidError extends Error {
  constructor(message = 'Note name is invalid') {
    super(message);
    this.name = 'NoteTitleInvalidError';
    this.code = 'INVALID_TITLE';
  }
}

function parseTags(tags) {
  if (Array.isArray(tags)) return tags;
  if (typeof tags === 'string') {
    try {
      const parsed = JSON.parse(tags);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function rowToNote(row) {
  const note = new LocalNote(
    Number(row.id),
    row.content ?? '',
    row.title ?? DEFAULT_TITLE,
    row.format ?? 'markdown',
    parseTags(row.tags),
    row.created_at ? new Date(row.created_at) : new Date(),
  );
  note.format = note.type;
  note.updated_at = row.updated_at ? new Date(row.updated_at) : note.created_at;
  note.deleted_at = row.deleted_at ? new Date(row.deleted_at) : null;
  return note;
}

function normalizeTitle(title) {
  return typeof title === 'string' ? title.trim() : '';
}

function validateTitle(title) {
  if (!title) throw new NoteTitleInvalidError('Note name cannot be empty');
  if (title.length > MAX_TITLE_LENGTH) {
    throw new NoteTitleInvalidError(`Note name must be ${MAX_TITLE_LENGTH} characters or fewer`);
  }
  return title;
}

function titleTaken(title, excludeId = null) {
  const db = getDb();
  if (excludeId == null) {
    return Boolean(db.prepare(
      'SELECT 1 FROM notes WHERE title = ? AND deleted_at IS NULL',
    ).get(title));
  }
  return Boolean(db.prepare(
    'SELECT 1 FROM notes WHERE title = ? AND deleted_at IS NULL AND id != ?',
  ).get(title, Number(excludeId)));
}

function nextAvailableTitle(base = DEFAULT_TITLE) {
  if (!titleTaken(base)) return base;
  let suffix = 2;
  while (titleTaken(`${base} ${suffix}`)) suffix += 1;
  return `${base} ${suffix}`;
}

function isUniqueViolation(error) {
  return typeof error?.message === 'string' && /UNIQUE constraint failed/i.test(error.message);
}

export const NoteService = {
  async listNotes() {
    const rows = getDb().prepare(
      'SELECT * FROM notes WHERE deleted_at IS NULL ORDER BY updated_at DESC, id DESC',
    ).all();
    return rows.map(rowToNote);
  },

  async readNote(id) {
    const row = getDb().prepare(
      'SELECT * FROM notes WHERE id = ? AND deleted_at IS NULL',
    ).get(Number(id));
    return row ? rowToNote(row) : null;
  },

  async createNote(payload) {
    const requested = normalizeTitle(payload?.title);
    const title = requested ? validateTitle(requested) : nextAvailableTitle();
    if (requested && titleTaken(title)) throw new NoteTitleConflictError(title);

    const content = payload?.content ?? '';
    const format = payload?.format ?? 'markdown';
    const tags = payload?.tags ?? [];
    const now = new Date().toISOString();

    try {
      const info = getDb().prepare(
        `INSERT INTO notes (owner_id, title, content, format, tags, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(1, title, content, format, JSON.stringify(tags), now, now);
      const row = getDb().prepare('SELECT * FROM notes WHERE id = ?').get(info.lastInsertRowid);
      return rowToNote(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new NoteTitleConflictError(title);
      throw error;
    }
  },

  async updateNote(id, payload) {
    const existing = await this.readNote(id);
    if (!existing) return null;

    const title = payload?.title === undefined
      ? existing.title
      : validateTitle(normalizeTitle(payload.title));
    if (titleTaken(title, id)) throw new NoteTitleConflictError(title);

    try {
      getDb().prepare(
        `UPDATE notes
         SET title = ?, content = ?, format = ?, tags = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
      ).run(
        title,
        payload?.content ?? existing.content,
        payload?.format ?? existing.type ?? 'markdown',
        JSON.stringify(payload?.tags ?? existing.tags ?? []),
        new Date().toISOString(),
        Number(id),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new NoteTitleConflictError(title);
      throw error;
    }
    return this.readNote(id);
  },

  async renameNote(id, title) {
    const existing = await this.readNote(id);
    if (!existing) return null;

    const nextTitle = validateTitle(normalizeTitle(title));
    if (nextTitle === existing.title) return existing;
    if (titleTaken(nextTitle, id)) throw new NoteTitleConflictError(nextTitle);

    try {
      getDb().prepare(
        'UPDATE notes SET title = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
      ).run(nextTitle, new Date().toISOString(), Number(id));
    } catch (error) {
      if (isUniqueViolation(error)) throw new NoteTitleConflictError(nextTitle);
      throw error;
    }
    return this.readNote(id);
  },

  async softDeleteNote(id) {
    getDb().prepare(
      'UPDATE notes SET deleted_at = datetime(\'now\') WHERE id = ? AND deleted_at IS NULL',
    ).run(Number(id));
    return this.readNote(id);
  },

  async restoreNote(id) {
    getDb().prepare('UPDATE notes SET deleted_at = NULL WHERE id = ?').run(Number(id));
    return this.readNote(id);
  },

  // MVP: notes are hard deleted – file entry and row are removed immediately.
  async purgeNote(id) {
    const result = getDb().prepare('DELETE FROM notes WHERE id = ? AND deleted_at IS NULL').run(Number(id));
    return result.changes > 0;
  },

  async listDeletedNotes() {
    const rows = getDb().prepare(
      'SELECT * FROM notes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC, id DESC',
    ).all();
    return rows.map(rowToNote);
  },
};
