import { NoteExporter } from "./NoteExporter.js";
import { validateNote, getFileName, downloadBlob } from "./ExportUtils.js";

// The editor already stores Markdown, so this is a direct export.
export class MarkdownExporter extends NoteExporter {
  async export(note) {
    validateNote(note);
    const blob = new Blob([note.content], { type: "text/markdown;charset=utf-8" });
    downloadBlob(blob, getFileName(note, "md"));
  }
}
