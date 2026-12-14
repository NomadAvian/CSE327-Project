import { useEffect, useMemo, useRef, useState } from "react";
import { parseTags } from "../../../../backend/models/Tag.js";

// Obsidian-style tag row: existing tags are chips, and the input adds/removes
// them. Values are persisted by useWorkspace through the note API.
export default function TagBar({ tags = [], suggestions = [], onChange }) {
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const blurTimer = useRef(null);

  useEffect(() => () => clearTimeout(blurTimer.current), []);

  const selectedKeys = useMemo(
    () => new Set(tags.map((tag) => tag.toLowerCase())),
    [tags],
  );

  const available = useMemo(() => {
    const needle = draft.trim().toLowerCase();
    return suggestions
      .filter((tag) => !selectedKeys.has(tag.toLowerCase()))
      .filter((tag) => !needle || tag.toLowerCase().includes(needle))
      .slice(0, 8);
  }, [suggestions, selectedKeys, draft]);

  const activePosition = Math.min(activeIndex, Math.max(available.length - 1, 0));
  const highlighted = available[activePosition];

  function commit(raw) {
    const additions = parseTags(raw).filter(
      (tag) => !selectedKeys.has(tag.toLowerCase()),
    );
    if (additions.length) onChange([...tags, ...additions]);
    setDraft("");
    setActiveIndex(0);
  }

  function remove(tag) {
    onChange(tags.filter((item) => item !== tag));
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commit(draft || highlighted || "");
      return;
    }

    if (event.key === "Tab" && !draft.trim() && highlighted) {
      event.preventDefault();
      commit(highlighted);
      return;
    }

    if (event.key === "Backspace" && draft === "" && tags.length) {
      event.preventDefault();
      remove(tags[tags.length - 1]);
      return;
    }

    if (event.key === "ArrowDown" && available.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (Math.min(current, available.length - 1) + 1) % available.length);
      return;
    }

    if (event.key === "ArrowUp" && available.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (
        (Math.min(current, available.length - 1) - 1 + available.length) % available.length
      ));
      return;
    }

    if (event.key === "Escape") {
      setOpen(false);
    }
  }

  function handleBlur() {
    clearTimeout(blurTimer.current);
    blurTimer.current = setTimeout(() => {
      setOpen(false);
      if (draft.trim()) commit(draft);
    }, 120);
  }

  return (
    <div className="tag-bar">
      <span className="tag-bar-label">Tags</span>
      <ul className="tag-list">
        {tags.map((tag) => (
          <li className="tag-pill" key={tag}>
            <span className="tag-pill-text">#{tag}</span>
            <button
              type="button"
              className="tag-pill-remove"
              aria-label={`Remove tag ${tag}`}
              title={`Remove #${tag}`}
              onClick={() => remove(tag)}
            >
              ×
            </button>
          </li>
        ))}

        <li className="tag-input-wrap">
          <input
            ref={inputRef}
            className="tag-input"
            value={draft}
            placeholder={tags.length ? "Add tag…" : "Add a tag…"}
            role="combobox"
            aria-label="Add a tag"
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-expanded={open && available.length > 0}
            aria-controls="tag-suggestions"
            onChange={(event) => {
              setDraft(event.target.value);
              setOpen(true);
              setActiveIndex(0);
            }}
            onFocus={() => setOpen(true)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
          />

          {open && available.length > 0 && (
            <ul className="tag-suggestions" id="tag-suggestions" role="listbox" aria-label="Tag suggestions">
              {available.map((tag, index) => (
                <li key={tag}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === activePosition}
                    className={`tag-suggestion${index === activePosition ? " is-active" : ""}`}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      clearTimeout(blurTimer.current);
                      commit(tag);
                      inputRef.current?.focus();
                    }}
                  >
                    #{tag}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </li>
      </ul>
    </div>
  );
}
