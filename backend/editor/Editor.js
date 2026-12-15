// Decorator Pattern (editor)
//   <<interface>> Editor
//     + open(note: LocalNote)
//     + edit(content: String)
//
//   BaseEditor  (implements Editor)
//     - strategy: RenderStrategy
//     - handler:  NoteHandler (dont need it for now...)
//     + open(note), edit(content), preview(): String, raw(): String
//     + extensions(): CodeMirror Extension[]
//
//   EditorDecorator  (wraps Editor)
//     # wrapped: Editor
//     + open(note), edit(content)
//
//   SyntaxHighlightDecorator, LivePreviewDecorator, LinkAutocompleteDecorator,
//   ReadingStatsDecorator extends EditorDecorator

import { LanguageDescription } from '@codemirror/language';
import { markdown } from '@codemirror/lang-markdown';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';

import { Editor, BaseEditor } from './BaseEditor.js';
export { Editor, BaseEditor };

const WORDS_PER_MINUTE = 200;

// Fenced code blocks are parsed with the language named after the opening
// fence. The language packages are loaded lazily so the editor bundle only
// pays for the languages a note actually uses.
const CODE_LANGUAGES = [
  LanguageDescription.of({
    name: 'HTML',
    alias: ['html', 'htm', 'xhtml'],
    support: html(),
  }),
  LanguageDescription.of({
    name: 'CSS',
    alias: ['css'],
    support: css(),
  }),
  LanguageDescription.of({
    name: 'JavaScript',
    alias: ['js', 'javascript', 'mjs', 'cjs', 'node'],
    support: javascript(),
  }),
  LanguageDescription.of({
    name: 'JSX',
    alias: ['jsx'],
    support: javascript({ jsx: true }),
  }),
  LanguageDescription.of({
    name: 'TypeScript',
    alias: ['ts', 'typescript'],
    support: javascript({ typescript: true }),
  }),
  LanguageDescription.of({
    name: 'TSX',
    alias: ['tsx'],
    support: javascript({ jsx: true, typescript: true }),
  }),
  LanguageDescription.of({
    name: 'JSON',
    alias: ['json'],
    load: () => import('@codemirror/lang-json').then(({ json }) => json()),
  }),
  LanguageDescription.of({
    name: 'Python',
    alias: ['py', 'python'],
    load: () => import('@codemirror/lang-python').then(({ python }) => python()),
  }),
  LanguageDescription.of({
    name: 'SQL',
    alias: ['sql'],
    load: () => import('@codemirror/lang-sql').then(({ sql }) => sql()),
  }),
];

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
  extensions()  { return this.wrapped.extensions?.() ?? []; }

  capabilities() {
    return this.wrapped.capabilities();
  }
}

// SyntaxHighlightDecorator
export class SyntaxHighlightDecorator extends EditorDecorator {
  extensions() {
    // markdown() delegates fenced code blocks to the matching language
    // support, so ```js / ```html / ```python get real syntax highlighting.
    return [...super.extensions(), markdown({ codeLanguages: CODE_LANGUAGES })];
  }

  capabilities() {
    return { ...super.capabilities(), editor: true, syntaxHighlight: true, codeBlockHighlight: true };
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

// ReadingStatsDecorator
export class ReadingStatsDecorator extends EditorDecorator {
  readingStats() {
    const content = String(this.raw() ?? '');
    const words = content.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

    return {
      words,
      characters: content.length,
      minutes: words === 0 ? 0 : Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)),
    };
  }

  capabilities() {
    return { ...super.capabilities(), readingStats: true };
  }
}

// helper: build the full decorated editor in one go
export function createDecoratedEditor(note, strategy, handler) {
  let editor = new BaseEditor(strategy, handler);
  editor.open(note);
  editor = new SyntaxHighlightDecorator(editor);
  editor = new LivePreviewDecorator(editor);
  editor = new LinkAutocompleteDecorator(editor);
  editor = new ReadingStatsDecorator(editor);
  return editor;
}

// Each editor mode is a different set of decorators:
const MODE_DECORATORS = {
  editor: [SyntaxHighlightDecorator, ReadingStatsDecorator],
  split: [SyntaxHighlightDecorator, LivePreviewDecorator, ReadingStatsDecorator],
  preview: [LivePreviewDecorator, ReadingStatsDecorator],
};

export function createEditorForMode(mode, strategy, handler) {
  const decorators = MODE_DECORATORS[mode] ?? MODE_DECORATORS.split;
  let editor = new BaseEditor(strategy, handler);
  for (const Decorator of decorators) {
    editor = new Decorator(editor);
  }
  return editor;
}
