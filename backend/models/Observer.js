// SessionManager uses Subject to publish session audit events.
// NotificationEventBus uses Subject to publish post and note events.

// <<interface>> Observer
export class Observer {
  update(event) {
    throw new Error('update() must be implemented');
  }
}

// <<interface>> Subject
export class Subject {
  constructor() {
    this._observers = [];
  }

  subscribe(observer) {
    this._observers.push(observer);
  }

  unsubscribe(observer) {
    this._observers = this._observers.filter((o) => o !== observer);
  }

  notify(event) {
    for (const o of this._observers) o.update(event);
  }
}
