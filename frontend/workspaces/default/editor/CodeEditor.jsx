import { useEffect, useMemo, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { createEditorForMode } from "../../../../backend/editor/Editor.js";
import { MarkdownRenderer } from "../../../../backend/renderer/RenderStrategy.js";
import { VIEW_MODES } from "../preferences.js";
import TagBar from "./TagBar.jsx";
import ExportMenu from "./ExportMenu.jsx";
import shareIcon from "../../../assets/icons/share.svg";
import refreshIcon from "../../../assets/icons/refresh.svg";
import chevronIcon from "../../../assets/icons/chevron.svg";

export default function CodeEditor({
  value = "",
  title = "",
  onChange,
  tags = [],
  tagSuggestions = [],
  onChangeTags,
  defaultViewMode = "split",
  editorFontSize = 14,
  sourcePostId = null,
  onPublish,
  onUnpublish,
  onRemoveBookmark,
  isPublished = false,
}) {
  const [mode, setMode] = useState(defaultViewMode);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef(null);

  useEffect(() => {
    setMode(defaultViewMode);
  }, [defaultViewMode]);

  useEffect(() => {
    if (!isPublished && !sourcePostId) setStatusMenuOpen(false);
  }, [isPublished, sourcePostId]);

  useEffect(() => {
    if (!statusMenuOpen) return undefined;

    function handlePointerDown(event) {
      if (!statusMenuRef.current?.contains(event.target)) {
        setStatusMenuOpen(false);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [statusMenuOpen]);

  const editor = useMemo(() => createEditorForMode(mode, new MarkdownRenderer()), [mode]);

  const content = value;

  const extensions = useMemo(() => editor.extensions(), [editor]);

  const { editor: showEditor, preview: showPreview, readingStats: showReadingStats } = editor.capabilities();

  const { renderedMarkdown, readingStats } = useMemo(() => {
    editor.edit(content);
    return {
      renderedMarkdown: showPreview ? editor.preview() : "",
      readingStats: showReadingStats ? editor.readingStats?.() ?? null : null,
    };
  }, [editor, content, showPreview, showReadingStats]);


  return (
    <div
      className="editor-container"
      style={{
        "--editor-font-size": `${editorFontSize}px`,
      }}
    >
      <div className="editor-toolbar" role="group" aria-label="Note view mode">
        <div className="editor-toolbar-left">
          {isPublished ? (
            <div className="editor-status" ref={statusMenuRef}>
              <button
                type="button"
                className="editor-badge editor-badge--published"
                aria-haspopup="menu"
                aria-expanded={statusMenuOpen}
                title="Published to the blog. Manage the post."
                onClick={() => setStatusMenuOpen((open) => !open)}
              >
                Public
                <img
                  className="editor-badge__caret"
                  src={chevronIcon}
                  alt=""
                  aria-hidden="true"
                />
              </button>
              {statusMenuOpen && (
                <div
                  className="editor-status-menu"
                  role="menu"
                  aria-label="Published post actions"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="is-danger"
                    onClick={() => {
                      setStatusMenuOpen(false);
                      onUnpublish?.();
                    }}
                  >
                    Unpublish from blog
                  </button>
                </div>
              )}
            </div>
          ) : sourcePostId ? (
            <div className="editor-status" ref={statusMenuRef}>
              <button
                type="button"
                className="editor-badge editor-badge--bookmarked"
                aria-haspopup="menu"
                aria-expanded={statusMenuOpen}
                title={`Saved from blog post #${sourcePostId}. The public post stays on the blog.`}
                onClick={() => setStatusMenuOpen((open) => !open)}
              >
                Bookmarked
                <img
                  className="editor-badge__caret"
                  src={chevronIcon}
                  alt=""
                  aria-hidden="true"
                />
              </button>
              {statusMenuOpen && (
                <div
                  className="editor-status-menu"
                  role="menu"
                  aria-label="Bookmarked note actions"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setStatusMenuOpen(false);
                      window.location.assign(`/blog?post=${sourcePostId}`);
                    }}
                  >
                    View original post
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="is-danger"
                    onClick={() => {
                      setStatusMenuOpen(false);
                      onRemoveBookmark?.();
                    }}
                  >
                    Remove bookmark
                  </button>
                </div>
              )}
            </div>
          ) : null}
          {showReadingStats && readingStats && (
            <span
              className="editor-reading-stats"
              title={`${readingStats.characters.toLocaleString()} characters`}
            >
              {readingStats.words.toLocaleString()} words · {readingStats.minutes} min read
            </span>
          )}
        </div>
        {VIEW_MODES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={mode === id ? "active" : ""}
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
        <span
          className="editor-toolbar-divider"
          role="separator"
          aria-orientation="vertical"
        />
        <ExportMenu title={title} content={content} />
        <button
          type="button"
          className={`toolbar-share${isPublished ? " is-published" : ""}`}
          aria-label={isPublished ? "Update blog post" : "Publish note to the blog"}
          title={isPublished ? "Update the published post" : "Publish to blog"}
          onClick={onPublish}
        >
          <img
            className="toolbar-share-icon"
            src={isPublished ? refreshIcon : shareIcon}
            alt=""
            aria-hidden="true"
          />
        </button>
      </div>

      <TagBar
        tags={tags}
        suggestions={tagSuggestions}
        onChange={(nextTags) => onChangeTags?.(nextTags)}
      />

      <div className="editor-layout">
        {showEditor && (
          <div className="editor-pane">
            <CodeMirror
              className="editor-cm"
              value={content}
              height="100%"
              width="100%"
              theme="dark"
              extensions={extensions}
              onChange={onChange}
            />
          </div>
        )}

        {showPreview && (
          <div
            className="preview-pane"
            dangerouslySetInnerHTML={{ __html: renderedMarkdown }}
          />
        )}
      </div>
    </div>
  );
}
