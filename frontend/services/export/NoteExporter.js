// Strategy interface: every export format implements export(note).
// `note` is { title: string, content: string } where content is the Markdown source.
export class NoteExporter {
  async export(note) {
    throw new Error(`${this.constructor.name} must implement export(note).`);
  }
}
