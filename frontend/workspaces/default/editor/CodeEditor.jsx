import { useEffect, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { createEditorForMode } from "../../../../backend/editor/Editor.js";
import { MarkdownRenderer } from "../../../../backend/renderer/RenderStrategy.js";
import { VIEW_MODES } from "../preferences.js";
import TagBar from "./TagBar.jsx";
import ExportMenu from "./ExportMenu.jsx";
import shareIcon from "../../../assets/icons/share.svg";

const SAVE_LABELS = {
  saving: "Saving…",
  saved: "Saved",
  error: "Save failed",
};

export default function CodeEditor({
  value = "",
  title = "",
  onChange,
  tags = [],
  tagSuggestions = [],
  onChangeTags,
  saveStatus = "idle",
  defaultViewMode = "split",
  editorFontSize = 14,
  sourcePostId = null,
  onPublish,
  onUnpublish,
  isPublished = false,
}) {
  const [mode, setMode] = useState(defaultViewMode);

  useEffect(() => {
    setMode(defaultViewMode);
  }, [defaultViewMode]);

  const editor = useMemo(() => createEditorForMode(mode, new MarkdownRenderer()), [mode]);

  const content = value;

  const extensions = useMemo(() => [markdown()], []);

  const { editor: showEditor, preview: showPreview } = editor.capabilities();

  const renderedMarkdown = useMemo(() => {
    editor.edit(content);
    return showPreview ? editor.preview() : "";
  }, [editor, content, showPreview]);


  return (
    <div
      className="editor-container"
      style={{
        "--editor-font-size": `${editorFontSize}px`,
      }}
    >
      <div className="editor-toolbar" role="group" aria-label="Note view mode">
        <div className="editor-toolbar-left">
          {sourcePostId && (
            <span
              className="editor-remote-badge"
              title={`Linked to blog post #${sourcePostId}. Changes can sync from the original.`}
            >
              Remote
            </span>
          )}
          {isPublished && <span className="editor-published-badge">Public</span>}
          {SAVE_LABELS[saveStatus] && (
            <span className="editor-save-status" role="status">{SAVE_LABELS[saveStatus]}</span>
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
        <ExportMenu title={title} content={content} />
        <button
          type="button"
          className="toolbar-share"
          aria-label={isPublished ? "Remove note from public blog feed" : "Make note public"}
          title={isPublished ? "Unpublish from blog" : "Make note public"}
          onClick={isPublished ? onUnpublish : onPublish}
        >
          <img 
            className= {'toolbar-share-icon${isPublished ? " is-published" : ""}'}
            src={shareIcon} 
            alt="" 
            aria-hidden="true" />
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
