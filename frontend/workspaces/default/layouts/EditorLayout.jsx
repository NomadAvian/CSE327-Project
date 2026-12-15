import CodeEditor from "../editor/CodeEditor.jsx";

// right side: the tab bar and the editor of the active note
export default function EditorLayout({
  openNotes,
  activeNote,
  activeNoteId,
  canEdit,
  onOpenNote,
  onCloseTab,
  onCreateNote,
  onChangeContent,
  onChangeTags,
  tagSuggestions,
  onPublishNote,
  onUnpublishNote,
  onRemoveBookmarkNote,
  unsavedNoteIds = [],
  defaultViewMode,
  editorFontSize,
}) {
  return (
    <main className="workspace" aria-label="Workspace">
      <div className="workspace-content">
        <div className="workspace-tabs" role="tablist" aria-label="Open notes">
          {openNotes.map((note) => (
            <div className={`workspace-tab${activeNoteId === note.id ? " is-active" : ""}`} key={note.id}>
              <button
                type="button"
                role="tab"
                aria-selected={activeNoteId === note.id}
                className="workspace-tab-label"
                onClick={() => onOpenNote(note.id)}
              >
                <span className="workspace-tab-title">{note.title}</span>
                {unsavedNoteIds.includes(note.id) && (
                  <span
                    className="workspace-tab-dirty"
                    role="img"
                    aria-label="Unsaved changes"
                    title="Edited — not saved yet"
                  />
                )}
              </button>
              <button
                type="button"
                className="workspace-tab-close"
                aria-label={`Close ${note.title}`}
                title={`Close ${note.title}`}
                onClick={() => onCloseTab(note.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        {canEdit ? (
          <CodeEditor
            key={activeNote.id}
            value={activeNote.content}
            title={activeNote.title}
            onChange={(content) => onChangeContent(activeNote.id, content)}
            tags={Array.isArray(activeNote.tags) ? activeNote.tags : []}
            tagSuggestions={tagSuggestions}
            onChangeTags={(tags) => onChangeTags?.(activeNote.id, tags)}
            onPublish={() => onPublishNote?.(activeNote)}
            onUnpublish={() => onUnpublishNote?.(activeNote)}
            onRemoveBookmark={() => onRemoveBookmarkNote?.(activeNote)}
            isPublished={activeNote.blog_post_status === "published"}
            defaultViewMode={defaultViewMode}
            editorFontSize={editorFontSize}
            sourcePostId={activeNote.source_post_id}
          />
        ) : (
          <div className="workspace-empty">
            <p>{activeNote ? "This note is in Trash. Restore it to edit." : "No note open."}</p>
            {!activeNote && <button type="button" onClick={onCreateNote}>Create a note</button>}
          </div>
        )}
      </div>
    </main>
  );
}
