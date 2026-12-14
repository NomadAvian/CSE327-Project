// Singleton pattern: one shared session store for the whole API process
import { randomUUID } from 'node:crypto';
import { Subject } from '../models/Observer.js';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7days
const SWEEP_INTERVAL_MS = 60 * 1000; // 60s

export class SessionManager extends Subject {
  static #instance = null;
  #sessions = new Map();

  constructor(ttlMs = SESSION_TTL_MS) {
    if (SessionManager.#instance) {
      throw new Error('SessionManager is a singleton. Use SessionManager.getInstance().');
    }

    super();
    this.ttlMs = ttlMs;
    this.sweepTimer = setInterval(() => this.sweepExpired(), SWEEP_INTERVAL_MS);
    this.sweepTimer.unref();

    SessionManager.#instance = this;
  }

  static getInstance() {
    SessionManager.#instance ??= new SessionManager();
    return SessionManager.#instance;
  }

  createSession(user) {
    const userId = Number(user?.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new TypeError('createSession needs a user with a numeric id.');
    }

    const id = randomUUID();
    this.#sessions.set(id, { userId, expiresAt: Date.now() + this.ttlMs });
    this.emit('session:created', { id, userId });
    return id;
  }

  getSession(id) {
    const session = this.#sessions.get(id);
    if (!session) return null;

    if (session.expiresAt <= Date.now()) {
      this.expire(id);
      return null;
    }

    return session;
  }

  destroySession(id) {
    const session = this.#sessions.get(id);
    if (!session) return false;

    this.#sessions.delete(id);
    this.emit('session:destroyed', { id, userId: session.userId });
    return true;
  }

  sweepExpired() {
    const now = Date.now();
    for (const [id, session] of this.#sessions) {
      if (session.expiresAt <= now) this.expire(id);
    }
  }

  expire(id) {
    const session = this.#sessions.get(id);
    if (!session) return;

    this.#sessions.delete(id);
    this.emit('session:expired', { id, userId: session.userId });
  }

  get size() {
    return this.#sessions.size;
  }

  emit(type, payload) {
    try {
      this.notify({ type, ...payload });
    } catch (error) {
      console.error('Session observer failed:', error);
    }
  }
}
