// Observer helpers for the workspace.
// useWorkspace publishes events (note changed, tabs changed)

import { Observer, Subject } from '../../../backend/models/Observer.js';

export const WorkspaceEvent = Object.freeze({
  NOTE_CHANGED: 'note:changed',
  NOTE_SAVING: 'note:saving',
  NOTE_SAVED: 'note:saved',
  TABS_CHANGED: 'tabs:changed',
  ERROR: 'error',
});

const TABS_KEY = 'andesite-open-tabs';

export class WorkspaceSubject extends Subject {
  emit(type, payload = {}) {
    this.notify({ type, ...payload });
  }
}

export function readSavedTabs(storage = window.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(TABS_KEY));
    if (saved && Array.isArray(saved.openNoteIds)) return saved;
  } catch {
    // Ignore broken saved data.
  }
  return { openNoteIds: [], activeNoteId: null };
}

// Keeps the open tabs in sync with localStorage.
export class TabPersistenceObserver extends Observer {
  constructor(subject, storage = window.localStorage) {
    super();
    this.subject = subject;
    this.storage = storage;
    subject.subscribe(this);
  }

  update(event) {
    if (event.type !== WorkspaceEvent.TABS_CHANGED) return;
    this.storage.setItem(TABS_KEY, JSON.stringify({
      openNoteIds: event.openNoteIds,
      activeNoteId: event.activeNoteId,
    }));
  }

  dispose() {
    this.subject.unsubscribe(this);
  }
}

// Emits note edits and saves the newest content through the API.
// Emitting lifecycle events so the UI can show "saving"/"saved"
export class AutosaveObserver extends Observer {
  constructor({ subject, saveNote, delay = 2000 }) {
    super();
    this.subject = subject;
    this.saveNote = saveNote;
    this.delay = delay;
    this.pending = new Map();
    subject.subscribe(this);
  }

  update(event) {
    if (event.type === WorkspaceEvent.NOTE_CHANGED) this.schedule(event);
  }

  schedule({ vaultId, noteId, content }) {
    const previous = this.pending.get(noteId);
    if (previous) clearTimeout(previous.timer);

    const item = { vaultId, noteId, content, timer: null };
    item.timer = setTimeout(() => {
      if (this.pending.get(noteId) !== item) return;
      this.pending.delete(noteId);
      this.save(item).catch(() => {
        // The save failure is already published as an error event.
      });
    }, this.delay);
    this.pending.set(noteId, item);
  }

  async save(item) {
    this.subject.emit(WorkspaceEvent.NOTE_SAVING, { noteId: item.noteId });
    try {
      await this.saveNote(item.vaultId, item.noteId, item.content);
      if (!this.pending.has(item.noteId)) { // in case of newer edits
        this.subject.emit(WorkspaceEvent.NOTE_SAVED, { noteId: item.noteId });
      }
    } catch (error) {
      this.subject.emit(WorkspaceEvent.ERROR, {
        message: error.message,
        error,
        noteId: item.noteId,
        source: 'autosave',
      });
      throw error;
    }
  }

  // Save one pending note now. Used before moving or deleting it.
  async flush(noteId) {
    const item = this.pending.get(noteId);
    if (!item) return;
    clearTimeout(item.timer);
    this.pending.delete(noteId);
    await this.save(item);
  }

  // Save every pending note now. Used before signing out.
  async flushAll() {
    const items = [...this.pending.values()];
    this.pending.clear();
    for (const item of items) clearTimeout(item.timer);
    await Promise.all(items.map((item) => this.save(item)));
  }

  dispose() {
    for (const item of this.pending.values()) clearTimeout(item.timer);
    this.pending.clear();
    this.subject.unsubscribe(this);
  }
}
