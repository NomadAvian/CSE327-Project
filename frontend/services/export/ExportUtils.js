import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";

// html: false => raw HTML typed in a note is never rendered or exported.
export const markdownParser = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
});

export function validateNote(note) {
  if (!note || typeof note.content !== "string") {
    throw new Error("Invalid note content.");
  }
}

export function getFileName(note, extension) {
  const title = (note.title || "Untitled Note")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 100);

  return `${title || "Untitled_Note"}.${extension}`;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDataUrl(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function renderMarkdown(content) {
  return DOMPurify.sanitize(markdownParser.render(content));
}

function inlineToText(children = []) {
  let text = "";
  let href = null;
  for (const child of children) {
    switch (child.type) {
      case "text":
      case "code_inline":
        text += child.content;
        break;
      case "softbreak":
      case "hardbreak":
        text += "\n";
        break;
      case "image":
        text += child.content;
        break;
      case "link_open":
        href = child.attrGet("href");
        break;
      case "link_close":
        // keep the URL when it differs from the visible text
        if (href && !text.endsWith(href)) text += ` (${href})`;
        href = null;
        break;
      default:
        break;
    }
  }
  return text;
}

// Markdown -> plain text, built from the parsed token stream
// (so snake_case_words, math, etc. are not mangled by regexes).
export function markdownToText(content) {
  const tokens = markdownParser.parse(content, {});
  const out = [];
  const lists = [];
  let quoteDepth = 0;
  let pendingPrefix = null;
  let row = null;

  const quote = () => "> ".repeat(quoteDepth);
  const push = (text) => {
    const lines = text.split("\n");
    for (const line of lines) out.push(quote() + line);
  };

  for (const token of tokens) {
    switch (token.type) {
      case "bullet_list_open":
        lists.push({ ordered: false, n: 0 });
        break;
      case "ordered_list_open":
        lists.push({ ordered: true, n: 0 });
        break;
      case "bullet_list_close":
      case "ordered_list_close":
        lists.pop();
        if (lists.length === 0) out.push("");
        break;
      case "list_item_open": {
        const list = lists[lists.length - 1];
        list.n += 1;
        pendingPrefix = "  ".repeat(lists.length - 1) + (list.ordered ? `${list.n}. ` : "• ");
        break;
      }
      case "blockquote_open":
        quoteDepth += 1;
        break;
      case "blockquote_close":
        quoteDepth -= 1;
        out.push("");
        break;
      case "tr_open":
        row = [];
        break;
      case "tr_close":
        out.push(row.join("\t"));
        row = null;
        break;
      case "table_close":
        out.push("");
        break;
      case "inline": {
        const text = inlineToText(token.children);
        if (row) {
          row.push(text);
        } else if (pendingPrefix !== null) {
          const indent = " ".repeat(pendingPrefix.length);
          push(pendingPrefix + text.replace(/\n/g, `\n${indent}`));
          pendingPrefix = null;
        } else if (lists.length) {
          push("  ".repeat(lists.length) + text);
        } else {
          push(text);
        }
        break;
      }
      case "paragraph_close":
        if (lists.length === 0 && !token.hidden) out.push("");
        break;
      case "heading_close":
        out.push("");
        break;
      case "fence":
      case "code_block":
        push(token.content.replace(/\n$/, ""));
        out.push("");
        break;
      case "hr":
        out.push("----------", "");
        break;
      default:
        break;
    }
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
