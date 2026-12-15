// Syntax highlighting for fenced code blocks in the preview pane.
// Uses highlight.js with a small, explicit language set so the bundle only
// carries what notes are likely to use.

import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';

// Each registerLanguage() call also registers the language's aliases, so
// ```js, ```ts, ```html, ```py, ```sh, etc. all resolve without extra work.
for (const [name, language] of Object.entries({
  javascript,
  typescript,
  xml,
  css,
  json,
  python,
  sql,
  bash,
})) {
  hljs.registerLanguage(name, language);
}

// highlight.js calls the XML grammar "HTML, XML" but only aliases `html`,
// `xhtml`, and `svg`. Editors commonly use `htm`, so accept that too.
hljs.registerAliases(['htm'], { languageName: 'xml' });

// Returns highlighted HTML, or '' when the language is unknown so callers can
// fall back to plain escaped code.
export function highlightCode(code, language) {
  if (!language || !hljs.getLanguage(language)) {
    return '';
  }

  return hljs.highlight(code, {
    language,
    ignoreIllegals: true,
  }).value;
}
