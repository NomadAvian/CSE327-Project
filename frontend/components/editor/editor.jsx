import { useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { BaseEditor } from "../../../main/editor/BaseEditor.js";
import { MarkdownRenderer } from "../../../main/renderer/RenderStrategy.js";
import shareIcon from "../../assets/icons/share.svg";

const MODES = [
  { id: "editor", label: "Edit" },
  { id: "split", label: "Split" },
  { id: "preview", label: "View" },
];

export default function CodeEditor({ value, onChange }) {
  const [mode, setMode] = useState("split");
  const editor = useMemo(() => new BaseEditor(new MarkdownRenderer()), []); // pass strategy (default = markdown)

  const renderedMarkdown = useMemo(() => {
    editor.edit(value);
    return editor.preview();
  }, [editor, value]);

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
              value={value}
              height="100%"
              width="100%"
              theme="dark"
              extensions={[markdown()]}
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
