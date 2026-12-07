// Decorator Pattern (editor)
//   <<interface>> Editor
//     + open(note: LocalNote)
//     + edit(content: String)
//
//   BaseEditor  (implements Editor)
//     - strategy: RenderStrategy
//     - handler:  NoteHandler (dont need it for now...)
//     + open(note), edit(content), preview(): String, raw(): String
//
//   EditorDecorator  (wraps Editor)
//     # wrapped: Editor
//     + open(note), edit(content)
//
//   SyntaxHighlightDecorator, LivePreviewDecorator, LinkAutocompleteDecorator extends EditorDecorator

import { Editor, BaseEditor } from './BaseEditor.js';
export { Editor, BaseEditor };

// EditorDecorator
export class EditorDecorator extends Editor {
  constructor(wrapped) {
    super();
    this.wrapped = wrapped;
  }
  open(note)    { this.wrapped.open(note); }
  edit(content) { this.wrapped.edit(content); }
  preview()     { return this.wrapped.preview(); }
  raw()         { return this.wrapped.raw(); }

  capabilities() {
    return this.wrapped.capabilities();
  }
}

// SyntaxHighlightDecorator
export class SyntaxHighlightDecorator extends EditorDecorator {
  open(note) {
    super.open(note);
    // TODO: apply CodeMirror syntax highlighting extensions
  }

  edit(content) {
    super.edit(content);
    // TODO: re-run syntax highlight pass
  }

  extra() {
    // Returns syntax-highlighted version of raw content
    // TODO: return highlighter.highlight(this.wrapped.raw())
    return '';
  }

  capabilities() {
    return { ...super.capabilities(), editor: true, syntaxHighlight: true };
  }
}

// LivePreviewDecorator
export class LivePreviewDecorator extends EditorDecorator {
  open(note) {
    super.open(note);
    // TODO: mount preview panel, subscribe to edit events
  }

  edit(content) {
    super.edit(content);
    // TODO: re-render preview panel after each edit
  }

  extra() {
    // Returns rendered HTML for the live preview pane
    return this.wrapped.preview ? this.wrapped.preview() : '';
  }

  capabilities() {
    return { ...super.capabilities(), preview: true, livePreview: true };
  }
}

// LinkAutocompleteDecorator
export class LinkAutocompleteDecorator extends EditorDecorator {
  open(note) {
    super.open(note);
    // TODO: pre-load note titles for autocomplete index
  }

  edit(content) {
    super.edit(content);
    // TODO: detect [[ trigger and show autocomplete suggestions
  }

  extra() {
    // Returns list of autocomplete suggestions for current cursor position
    // TODO: return autocompleteIndex.suggest(currentToken)
    return [];
  }

  capabilities() {
    return { ...super.capabilities(), autocomplete: true };
  }
}

// helper: build the full decorated editor in one go
export function createDecoratedEditor(note, strategy, handler) {
  let editor = new BaseEditor(strategy, handler);
  editor.open(note);
  editor = new SyntaxHighlightDecorator(editor);
  editor = new LivePreviewDecorator(editor);
  editor = new LinkAutocompleteDecorator(editor);
  return editor;
}

// Each editor mode is a different set of decorators:
const MODE_DECORATORS = {
  editor: [SyntaxHighlightDecorator],
  split: [SyntaxHighlightDecorator, LivePreviewDecorator],
  preview: [LivePreviewDecorator],
};

export function createEditorForMode(mode, strategy, handler) {
  const decorators = MODE_DECORATORS[mode] ?? MODE_DECORATORS.split;
  let editor = new BaseEditor(strategy, handler);
  for (const Decorator of decorators) {
    editor = new Decorator(editor);
  }
  return editor;
}
