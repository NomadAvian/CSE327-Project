import { useState, useCallback, useMemo, useEffect } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { BaseEditor } from "../../../main/editor/BaseEditor.js";
import { MarkdownRenderer } from "../../../main/renderer/RenderStrategy.js";

const MODES = [
  { id: "editor", label: "Editor" },
  { id: "split", label: "Split" },
  { id: "preview", label: "Preview" },
];

export default function CodeEditor() {
  const [code, setCode] = useState(() => localStorage.getItem("andesite-demo-note") ?? "# Welcome\n\n- This is an example");
  const [mode, setMode] = useState("split");

  // context (BaseEditor) holds the RenderStrategy
  // swap the renderer here to change behavior without touching this component
  const editor = useMemo(() => new BaseEditor(new MarkdownRenderer()), []);

  const handleChange = useCallback((value) => setCode(value), []);

  useEffect(() => {
    localStorage.setItem("andesite-demo-note", code);
  }, [code]);

  const renderedMarkdown = useMemo(() => {
    editor.edit(code);
    return editor.preview();
  }, [editor, code]);

  const showEditor = mode === "editor" || mode === "split";
  const showPreview = mode === "preview" || mode === "split";

  return (
    <div className="editor-container">
      <div className="editor-toolbar" role="group" aria-label="View mode">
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
      </div>

      <div className="editor-layout">
        {showEditor && (
          <div className="editor-pane">
            <CodeMirror
              className="editor-cm"
              value={code}
              height="100%"
              width="100%"
              theme="dark"
              extensions={[markdown()]}
              onChange={handleChange}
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
