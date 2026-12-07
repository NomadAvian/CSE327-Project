// singleton pattern
// keeps login sessions in-memory map, until logout or server restart
// auth router uses SessionManager to generate and het tokens of the users
import { randomUUID } from 'node:crypto';

export class SessionManager {
  static instance = null;

  static getInstance() {
    if (!SessionManager.instance) {
      SessionManager.instance = new SessionManager();
    }
    return SessionManager.instance;
  }

  constructor() {
    this.sessions = new Map();
  }

  createSession(user) {
    const id = randomUUID();
    this.sessions.set(id, user);
    return id;
  }

  getSession(id) {
    return this.sessions.get(id) ?? null;
  }

  destroySession(id) {
    this.sessions.delete(id);
  }
}
