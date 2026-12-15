// Strategy Pattern
// <<interface>> RenderStrategy -> MarkdownRenderer, PlainTextRenderer, HtmlRenderer
// BaseEditor holds a strategy: RenderStrategy

import DOMPurify from 'dompurify';
import MarkdownIt from 'markdown-it';
import { highlightCode } from './highlight.js';

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  highlight(code, language) {
    const highlighted = highlightCode(code, language);
    // Returning '' lets markdown-it fall back to escaped plain code for
    // unknown or missing languages.
    return highlighted ? `<pre class="hljs"><code>${highlighted}</code></pre>` : '';
  },
});
const htmlOnly = { USE_PROFILES: { html: true } };

// <<interface>> RenderStrategy
export class RenderStrategy {
  render(content) {
    throw new Error('render() must be implemented');
  }
}

// MarkdownRenderer
export class MarkdownRenderer extends RenderStrategy {
  render(content) {
    return DOMPurify.sanitize(markdown.render(content), htmlOnly);
  }
}

// PlainTextRenderer
export class PlainTextRenderer extends RenderStrategy {
  render(content) {
    return DOMPurify.sanitize(content, htmlOnly);
  }
}

// HtmlRenderer
export class HtmlRenderer extends RenderStrategy {
  render(content) {
    return DOMPurify.sanitize(content, htmlOnly);
  }
}

const renderers = Object.freeze({
  markdown: new MarkdownRenderer(),
  plaintext: new PlainTextRenderer(),
  html: new HtmlRenderer(),
});

// dispatcher for callers
export function renderNote(content, format) {
  const renderer = renderers[format];

  if (!renderer) {
    throw new Error(`Unsupported note format: ${format}`);
  }

  return renderer.render(content);
}
