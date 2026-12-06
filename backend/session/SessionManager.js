import { randomUUID } from 'node:crypto';
// shortcut: sessions last until logout or server restart; add expiry for long-running multi-instance deployments.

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
