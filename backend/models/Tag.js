// Tag helpers shared by the note API and the workspace UI.
// Tags are stored in the notes.tags JSON column as a string array.

const MAX_TAGS = 50;
const MAX_TAG_LENGTH = 50;

// Mirrors Obsidian's tag rules closely enough: a tag has no spaces, may use
// nested paths (project/alpha), and may contain letters, numbers, -, and _.
export function normalizeTag(value) {
  if (value == null) return '';
  let tag = String(value).trim();
  if (!tag) return '';

  tag = tag.replace(/^#+/, '');
  tag = tag.replace(/\s+/g, '-');
  tag = tag.replace(/[^\p{L}\p{N}_/-]/gu, '');
  tag = tag.replace(/-{2,}/g, '-');
  tag = tag.replace(/^[-/]+|[-/]+$/g, '');

  return tag.slice(0, MAX_TAG_LENGTH);
}

// Accepts an array, a JSON array string, or a comma-separated string.
// Returns normalized tags with case-insensitive duplicates removed.
export function parseTags(value) {
  if (value == null) return [];

  let list;
  if (Array.isArray(value)) {
    list = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        list = Array.isArray(parsed) ? parsed : [];
      } catch {
        list = trimmed.split(',');
      }
    } else {
      list = trimmed.split(',');
    }
  } else {
    return [];
  }

  const seen = new Set();
  const tags = [];
  for (const raw of list) {
    const tag = normalizeTag(raw);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length >= MAX_TAGS) break;
  }
  return tags;
}
