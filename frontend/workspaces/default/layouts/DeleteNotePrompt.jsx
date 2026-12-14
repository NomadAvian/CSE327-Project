import { useEffect, useState } from "react";

const CONFIRM_WORD = "DELETE";

// A typed confirmation for deleting a note that is public on the blog.
// Deleting (Trash or permanent) takes the post off the feed, so the user has to
// type DELETE instead of clicking through a single OK.
export default function DeleteNotePrompt({ note, onClose, onConfirm }) {
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!note) return;
    setWord("");
    setBusy(false);
    setError("");
  }, [note]);

  useEffect(() => {
    if (!note) return undefined;

    function handleKey(event) {
      if (event.key === "Escape" && !busy) onClose();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [note, busy, onClose]);

  if (!note) return null;

  const isTrash = note.folder_kind === "trash";
  const ready = word === CONFIRM_WORD;

  async function submit(event) {
    event.preventDefault();
    if (busy || !ready) return;

    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err.message || "Could not delete this note.");
      setBusy(false);
    }
  }

  return (
    <div
      className="publish-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        className="publish-panel delete-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-prompt-title"
      >
        <header className="publish-header">
          <div>
            <h2 id="delete-prompt-title">
              {isTrash ? "Delete this note permanently?" : "Move this note to Trash?"}
            </h2>
            <p>
              “{note.title}” has been made public. Deleting it unpublishes the
              post. Comments and bookmarks on the post stay.
            </p>
          </div>
          <button
            type="button"
            className="publish-close"
            aria-label="Close dialog"
            disabled={busy}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <form className="publish-form" onSubmit={submit}>
          <label htmlFor="delete-prompt-word">
            Type <strong>{CONFIRM_WORD}</strong> to confirm
          </label>
          <input
            id="delete-prompt-word"
            className="delete-prompt__input"
            type="text"
            value={word}
            placeholder={CONFIRM_WORD}
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
            autoFocus
            onChange={(event) => setWord(event.target.value)}
          />

          {error && <p className="publish-error" role="alert">{error}</p>}

          <div className="publish-actions">
            <button
              type="button"
              className="publish-cancel"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="publish-submit is-danger"
              disabled={busy || !ready}
            >
              {busy ? "Working…" : isTrash ? "Delete permanently" : "Move to Trash"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
