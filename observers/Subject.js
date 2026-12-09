// OBSERVER PATTERN - the Subject (also called "Observable").
//
// A subject keeps a list of observers and tells all of them when something happens.
// It knows nothing about what the observers do with the news: they only need an
// `update(event)` method. That is what lets us add new ways to notify people
// (email, push, ...) later without touching the subject.

export class Subject {
  #observers = new Set();

  // Start telling this observer about events. Returns a function that undoes it.
  attach(observer) {
    if (typeof observer?.update !== 'function') {
      throw new TypeError('An observer needs an update(event) method.');
    }
    this.#observers.add(observer);
    return () => this.detach(observer);
  }

  // Stop telling this observer about events.
  detach(observer) {
    this.#observers.delete(observer);
  }

  get observerCount() {
    return this.#observers.size;
  }

  // Tell every observer. One observer failing must not stop the others,
  // so each failure is logged and the rest still run.
  async notify(event) {
    const results = await Promise.allSettled(
      [...this.#observers].map((observer) => observer.update(event)),
    );
    for (const result of results) {
      if (result.status === 'rejected') console.error('Observer failed:', result.reason);
    }
    return results.filter((result) => result.status === 'fulfilled').length;
  }
}
