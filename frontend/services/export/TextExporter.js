import { NoteExporter } from "./NoteExporter.js";
import { validateNote, getFileName, downloadBlob, markdownToText } from "./ExportUtils.js";

export class TextExporter extends NoteExporter {
  async export(note) {
    validateNote(note);
    const blob = new Blob([markdownToText(note.content)], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, getFileName(note, "txt"));
  }
}
