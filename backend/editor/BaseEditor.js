// Strategy Pattern (context)
// - strategy: RenderStrategy
// - handler:  NoteHandler
// + open(note), edit(content), preview(): String, raw(): String

import { MarkdownRenderer } from '../renderer/RenderStrategy.js';

// <<interface>> Editor
export class Editor {
  open(note) { throw new Error('Not implemented'); }
  edit(content) { throw new Error('Not implemented'); }
}

// BaseEditor (context)
export class BaseEditor extends Editor {
  constructor(strategy = new MarkdownRenderer(), handler = null) {
    super();
    this.strategy = strategy;
    this.handler = handler;
    this._note = null;
    this._content = '';
  }

  setStrategy(strategy) {
    this.strategy = strategy;
  }

  open(note) {
    this._note = note;
    this._content = note.content ?? '';
  }

  edit(content) {
    this._content = content;
  }

  preview() {
    return this.strategy.render(this._content);
  }

  raw() {
    return this._content;
  }

  // CodeMirror extensions supplied by this editor layer. Decorators add to
  // this list when they enable editor features such as fenced-code parsing.
  extensions() {
    return [];
  }

  // Which UI capabilities the editor currently has.
  capabilities() {
    return { editor: false, preview: false, autocomplete: false };
  }
}
