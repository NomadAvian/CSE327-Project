import { randomUUID } from 'node:crypto';
import { Subject } from '../models/Observer.js';
import { SessionAuditObserver } from './SessionAuditObserver.js';
import { logger } from '../utils/logger.js';

// enum of session states
export const SessionEvent = Object.freeze({
  CREATED: 'CREATED',
  DESTROYED: 'DESTROYED',
  EXPIRED: 'EXPIRED',
});

export const SESSION_TTL = 7 * 24 * 60 * 60 * 1000; // 7days
const EXPIRY_CHECK_INTERVAL = 5 * 60 * 1000; // 5min

// singleton session manager
// also a subject which publishes session events to session audit observer
export class SessionManager extends Subject {
  static #instance = null;
  #sessions = new Map();

  constructor(ttlMs = SESSION_TTL) {
    if (SessionManager.#instance) {
      throw new Error('SessionManager is a singleton. Use SessionManager.getInstance().');
    }

    super();
    this.subscribe(new SessionAuditObserver()); // subscribe to session logger
    this.ttlMs = ttlMs;
    this.expiryTimer = setInterval(() => this.removeExpiredSessions(), EXPIRY_CHECK_INTERVAL);
    this.expiryTimer.unref(); // lets the server close w/o waiting for expiry time completion

    SessionManager.#instance = this;
  }

  static getInstance() {
    if (SessionManager.#instance === null) {
      SessionManager.#instance = new SessionManager();
    }
    return SessionManager.#instance;
  }

  createSession(user) {
    const userId = Number(user?.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new TypeError('createSession needs a user with a numeric id.');
    }

    const id = randomUUID();
    const expiresAt = Date.now() + this.ttlMs;
    this.#sessions.set(id, { userId, expiresAt });
    this.#logSessionEvent({ type: SessionEvent.CREATED, userId, expiresAt });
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
    this.#logSessionEvent({ type: SessionEvent.DESTROYED, userId: session.userId });
    return true;
  }

  removeExpiredSessions() {
    const now = Date.now();
    for (const [id, session] of this.#sessions) {
      if (session.expiresAt <= now) this.expire(id);
    }
  }

  expire(id) {
    const session = this.#sessions.get(id);
    if (!session) return;

    this.#sessions.delete(id);
    this.#logSessionEvent({ type: SessionEvent.EXPIRED, userId: session.userId });
  }

  get size() {
    return this.#sessions.size;
  }

  #logSessionEvent(event) {
      this.notify(event);
  }
}
