import { Observer } from '../models/Observer.js';
import { logger } from '../utils/logger.js';

export class SessionAuditObserver extends Observer {
  // event shpae: {type (enum), userId, expiresAt (opt)}
  update(event) {
    const details = event.expiresAt
      ? ` | session UUID assigned | expires ${new Date(event.expiresAt).toISOString()}`
      : '';

    logger.info(`SESSION ${event.type} | user ${event.userId}${details}`, {
      occurredAt: new Date().toISOString(),
    });
  }
}
