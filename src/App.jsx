import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CodeEditor from "./components/editor/editor";
import LoginPage from "./components/auth/LoginPage.jsx";
import SignupPage from "./components/auth/SignupPage.jsx";
import { listNotes, saveNote, updateNote, deleteNote, renameNote } from "./api.js";

const DEFAULT_NOTE = {
  title: "Welcome",
  content: "# Welcome\n\n- This is an example",
  format: "markdown",
  tags: [],
};

export default function App() {
  const path = window.location.pathname;

  const [notes, setNotes] = useState([]);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [status, setStatus] = useState("loading");
  const [nameDraft, setNameDraft] = useState("");
  const [nameError, setNameError] = useState("");
  const nameInputRef = useRef(null);

  const activeNote = useMemo(
    () => notes.find((note) => note.id === activeNoteId) ?? null,
    [notes, activeNoteId],
  )

  useEffect(() => {
    setNameDraft(activeNote?.title ?? "");
    setNameError("");
  }, [activeNote?.id, activeNote?.title]);

  // Always reconcile the sidebar with what is actually stored in the database.
  const refreshNotes = useCallback(async () => {
    const existing = await listNotes();
    setNotes(existing);
    return existing;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadWorkspace() {
      try {
        let existing = await listNotes();
        if (cancelled) return;

        if (existing.length === 0) {
          const created = await saveNote({ ...DEFAULT_NOTE });
          if (cancelled) return;
          existing = [created];
        }

        setNotes(existing);
        setActiveNoteId((current) => (
          current != null && existing.some((note) => note.id === current)
            ? current
            : existing[0]?.id ?? null
        ));
        setStatus("ready");
      } catch {
        if (!cancelled) {
          setNotes([{ id: null, ...DEFAULT_NOTE }]);
          setActiveNoteId(null);
          setStatus("error");
        }
      }
    }

    loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, []);

  const openNote = useCallback((note) => {
    setActiveNoteId(note.id);
  }, []);

  const handleContentChange = useCallback(async (content) => {
    const note = notes.find((candidate) => candidate.id === activeNoteId);
    if (!note) return;

    try {
      if (note.id != null) {
        const saved = await updateNote(note.id, { content });
        setNotes((previous) => previous.map((candidate) => (
          candidate.id === note.id ? { ...candidate, ...saved } : candidate
        )));
      } else {
        const created = await saveNote({ ...note, content });
        const existing = await refreshNotes();
        setActiveNoteId(created.id ?? existing[0]?.id ?? null);
      }
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [notes, activeNoteId, refreshNotes]);

  const handleCreateNote = useCallback(async () => {
    try {
      const created = await saveNote({ content: "", format: "markdown", tags: [] });
      const existing = await refreshNotes();
      setActiveNoteId(created.id ?? existing[0]?.id ?? null);
      setStatus("ready");
      requestAnimationFrame(() => {
        nameInputRef.current?.focus();
        nameInputRef.current?.select();
      });
    } catch {
      setStatus("error");
    }
  }, [refreshNotes]);

  const handleDeleteNote = useCallback(async (id) => {
    if (id == null) return;
    try {
      await deleteNote(id);
      const existing = await refreshNotes();
      setActiveNoteId((current) => (current === id ? existing[0]?.id ?? null : current));
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [refreshNotes]);

  const commitName = useCallback(async () => {
    const note = activeNote;
    if (!note || note.id == null) return;

    const title = nameDraft.trim();
    if (!title) {
      setNameError("Note name cannot be empty.");
      return;
    }
    if (title === note.title) {
      setNameError("");
      return;
    }

    try {
      const saved = await renameNote(note.id, title);
      setNotes((previous) => previous.map((candidate) => (
        candidate.id === note.id ? { ...candidate, ...saved } : candidate
      )));
      setNameError("");
      setStatus("ready");
    } catch (error) {
      setNameError(
        error?.status === 409
          ? "That name is already taken."
          : error?.message || "Could not rename the note.",
      );
    }
  }, [activeNote, nameDraft]);

  const handleNameSubmit = useCallback((event) => {
    event.preventDefault();
    commitName();
  }, [commitName]);

  if (path === "/signup") return <SignupPage />;
  if (path !== "/demo") return <LoginPage />;

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Notes">
        <a className="brand" href="/">Andesite</a>
        <p className="sidebar-caption">Demo workspace</p>

        <section className="sidebar-notes" aria-labelledby="sidebar-notes-title">
          <div className="sidebar-notes__header">
            <h2 className="sidebar-section-title" id="sidebar-notes-title">Notes</h2>
            <div className="sidebar-notes__actions">
              <button type="button" className="sidebar-action" onClick={handleCreateNote}>
                New
              </button>
              <button
                type="button"
                className="sidebar-action"
                onClick={() => handleDeleteNote(activeNoteId)}
                disabled={!activeNote || activeNote.id == null}
              >
                Delete
              </button>
            </div>
          </div>

          <form className="sidebar-notes__name" onSubmit={handleNameSubmit}>
            <input
              ref={nameInputRef}
              className="sidebar-title-input"
              type="text"
              value={nameDraft}
              onChange={(event) => {
                setNameDraft(event.target.value);
                setNameError("");
              }}
              onBlur={commitName}
              placeholder={activeNote ? "Note name" : "No note selected"}
              aria-label="Note name"
              aria-invalid={nameError ? "true" : undefined}
              maxLength={255}
              disabled={!activeNote || activeNote.id == null}
            />
          </form>

          {nameError && (
            <p className="sidebar-notes__name-error" role="alert">{nameError}</p>
          )}

          {status === "error" && (
            <p className="sidebar-notes__error" role="alert">
              Could not reach the note database. Make sure the API is running
              (npm run api, or use npm run dev to start everything).
            </p>
          )}

          {notes.length === 0 ? (
            <p className="sidebar-notes__empty">No notes yet.</p>
          ) : (
            <ul className="sidebar-notes__list">
              {notes.map((note) => (
                <li key={note.id ?? `draft-${note.title}`}>
                  <button
                    type="button"
                    className="note-list-item"
                    aria-current={note.id === activeNoteId ? "page" : undefined}
                    onClick={() => openNote(note)}
                  >
                    {note.title || "Untitled"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

      <main className="workspace" aria-label="Workspace">
        <CodeEditor note={activeNote} onContentChange={handleContentChange} />
      </main>
    </div>
  );
}
