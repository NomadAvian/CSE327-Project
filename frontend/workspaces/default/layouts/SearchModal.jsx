
import { useEffect, useRef, useState } from "react";
import { searchNotes } from "../../../api.js";

export default function SearchModal({
  vaultId,
  folders,
  onClose,
  onOpenNote,
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const inputRef = useRef(null);
  const resultRefs = useRef([]);

  // Focus input when opened
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Live search with a short debounce
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      setError("");
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const data = await searchNotes(vaultId, query.trim());

        if (!cancelled) {
          setResults(data.results ?? []);
          setSelectedIndex(0);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setResults([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, vaultId]);

  // Keep selected result visible
  useEffect(() => {
    resultRefs.current[selectedIndex]?.scrollIntoView({
      block: "nearest",
    });
  }, [selectedIndex]);

  function openResult(note) {
    onOpenNote(String(note.id));
    onClose();
  }

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      onClose();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((current) =>
        Math.min(current + 1, results.length - 1)
      );
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((current) => Math.max(current - 1, 0));
    }

    if (event.key === "Enter" && results[selectedIndex]) {
      event.preventDefault();
      openResult(results[selectedIndex]);
    }
  }

  function getFolderName(note) {
    if (note.folder_name) return note.folder_name;

    const folder = folders.find(
      (item) => item.id === String(note.folder_id)
    );

    return folder?.name ?? "Unknown folder";
  }

  return (
    <div
      className="search-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="search-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Search notes"
      >
        <div className="search-input-wrapper">
          <span className="search-icon">⌕</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            placeholder="Search notes...  ·  use #tag to filter"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Search notes by title or tag"
          />
          <kbd>ESC</kbd>
        </div>

        <div className="search-results">
          {loading && (
            <p className="search-message">Searching...</p>
          )}

          {!loading && error && (
            <p className="search-message">{error}</p>
          )}

          {!loading && !error && query.trim() && results.length === 0 && (
            <p className="search-message">No matching notes found.</p>
          )}

          {!query.trim() && (
            <p className="search-message">
              Start typing to search your notes.
            </p>
          )}

          {results.map((note, index) => (
            <button
              key={note.id}
              ref={(element) => {
                resultRefs.current[index] = element;
              }}
              type="button"
              className={`search-result ${
                selectedIndex === index ? "is-selected" : ""
              }`}
              onMouseEnter={() => setSelectedIndex(index)}
              onClick={() => openResult(note)}
            >
              <span className="search-result-title">
                {note.title}
              </span>
              <span className="search-result-folder">
                {getFolderName(note)}
              </span>
            </button>
          ))}
        </div>

        <div className="search-footer">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>esc close</span>
        </div>
      </section>
    </div>
  );
}
