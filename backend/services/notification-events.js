
import { Subject } from '../models/Observer.js';
import { NotificationService } from './notification-service.js';

class NotificationObserver {
  async update(event) {
    await NotificationService.createForEvent(event);
  }
}

class NotificationEventBus extends Subject {
  constructor() {
    super();
    this.subscribe(new NotificationObserver());
  }

  // Subject.notify() is synchronous in the existing project.
  // This method allows us to wait for database operations.
  async publish(event) {
    await Promise.all(
      this._observers.map((observer) => observer.update(event))
    );
  }
}

export const notificationEvents = new NotificationEventBus();
