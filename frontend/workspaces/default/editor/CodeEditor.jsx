import { useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { BaseEditor } from "../../../../backend/editor/BaseEditor.js";
import { MarkdownRenderer } from "../../../../backend/renderer/RenderStrategy.js";
import shareIcon from "../../../assets/icons/share.svg";

const MODES = [
  { id: "editor", label: "Edit" },
  { id: "split", label: "Split" },
  { id: "preview", label: "View" },
];

export default function CodeEditor({ value = "", onChange }) {
  const [mode, setMode] = useState("split");

  // context (BaseEditor) holds the RenderStrategy
  // swap the renderer here to change behavior without touching this component
  const editor = useMemo(() => new BaseEditor(new MarkdownRenderer()), []);

  const content = value;

  const extensions = useMemo(() => [markdown()], []);

  const renderedMarkdown = useMemo(() => {
    editor.edit(content);
    return editor.preview();
  }, [editor, content]);

  const showEditor = mode === "editor" || mode === "split";
  const showPreview = mode === "preview" || mode === "split";


  return (
    <div className="editor-container">
      <div className="editor-toolbar" role="group" aria-label="Note view mode">
        {MODES.map(({ id, label }) => (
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
        <button
          type="button"
          className="toolbar-share"
          aria-label="Make note public"
          title="Make note public"
        >
          <img className="toolbar-share-icon" src={shareIcon} alt="" aria-hidden="true" />
        </button>
      </div>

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
