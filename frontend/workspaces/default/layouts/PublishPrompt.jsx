import { useEffect, useState } from "react";
import { BLOG_CATEGORIES } from "../../blog/blog-categories.js";

const DEFAULT_CATEGORY = BLOG_CATEGORIES[0];

// Single-purpose dialog: publish a draft, or update an already published post.
// Removing a post from the feed lives in the "Public" badge menu, so this
// dialog never mixes a destructive action with the main action.
export default function PublishPrompt({ note, onClose, onPublish }) {
  const isPublished = note?.blog_post_status === "published";
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!note) return;
    setCategory(
      BLOG_CATEGORIES.includes(note.blog_post_category)
        ? note.blog_post_category
        : DEFAULT_CATEGORY,
    );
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

  async function submit(event) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError("");
    try {
      await onPublish(category);
      onClose();
    } catch (err) {
      setError(err.message || "Could not publish this note.");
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
        className="publish-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-title"
      >
        <header className="publish-header">
          <div>
            <h2 id="publish-title">
              {isPublished ? "Update published post" : "Publish to the blog"}
            </h2>
            <p>
              {isPublished
                ? "Your changes replace the public post. Comments stay."
                : "This note becomes public in the blog feed."}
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
          <label htmlFor="publish-category">Category</label>
          <select
            id="publish-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            disabled={busy}
          >
            {BLOG_CATEGORIES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>

          {error && <p className="publish-error" role="alert">{error}</p>}

          <div className="publish-actions">
            <button type="button" className="publish-cancel" disabled={busy} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="publish-submit" disabled={busy}>
              {busy ? "Working…" : isPublished ? "Update" : "Publish"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
