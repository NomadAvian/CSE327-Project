import { useEffect, useRef, useState } from "react";
import { NoteExporterFactory } from "../../../services/export/NoteExporterFactory.js";

const FORMATS = NoteExporterFactory.formats();

// Toolbar dropdown: pick a format, the factory supplies the matching exporter.
export default function ExportMenu({ title, content }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function handleExport(format) {
    setBusy(true);
    setError("");
    try {
      await NoteExporterFactory.create(format).export({ title, content });
      setOpen(false);
    } catch (err) {
      setError(err.message || "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="export-menu" ref={rootRef}>
      <button
        type="button"
        className="toolbar-export"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Export note"
        disabled={busy}
        onClick={() => setOpen((value) => !value)}
      >
        {busy ? "Exporting…" : "Export"}
      </button>

      {open && (
        <div className="export-menu-list" role="menu">
          {FORMATS.map(({ id, label }) => (
            <button key={id} type="button" role="menuitem" disabled={busy} onClick={() => handleExport(id)}>
              {label}
            </button>
          ))}
          {error && <p className="export-menu-error" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
