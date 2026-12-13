import { NoteExporter } from "./NoteExporter.js";
import { validateNote, getFileName, downloadDataUrl, renderMarkdown } from "./ExportUtils.js";

const EXPORT_WIDTH = 800;

// Always light, whatever the app theme is, so exported images are readable anywhere.
const EXPORT_CSS = `
.note-export { box-sizing: border-box; width: ${EXPORT_WIDTH}px; padding: 40px; background: #ffffff; color: #1f2328;
  font: 16px/1.6 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; overflow-wrap: anywhere; }
.note-export h1, .note-export h2, .note-export h3, .note-export h4, .note-export h5, .note-export h6 { margin: 1.2em 0 0.5em; line-height: 1.25; }
.note-export h1 { font-size: 2em; border-bottom: 1px solid #d0d7de; padding-bottom: 0.3em; }
.note-export h2 { font-size: 1.5em; border-bottom: 1px solid #d0d7de; padding-bottom: 0.3em; }
.note-export h3 { font-size: 1.25em; }
.note-export > :first-child { margin-top: 0; }
.note-export p, .note-export ul, .note-export ol, .note-export pre, .note-export blockquote, .note-export table { margin: 0 0 1em; }
.note-export ul, .note-export ol { padding-left: 2em; }
.note-export code { font-family: Consolas, "SFMono-Regular", Menlo, monospace; font-size: 0.9em; background: #eff1f3; padding: 0.15em 0.35em; border-radius: 4px; }
.note-export pre { background: #f6f8fa; padding: 14px 16px; border-radius: 6px; white-space: pre-wrap; }
.note-export pre code { background: none; padding: 0; }
.note-export blockquote { margin-left: 0; padding: 0 1em; color: #57606a; border-left: 4px solid #d0d7de; }
.note-export a { color: #0969da; }
.note-export img { max-width: 100%; }
.note-export table { border-collapse: collapse; }
.note-export th, .note-export td { border: 1px solid #d0d7de; padding: 6px 12px; }
.note-export th { background: #f6f8fa; }
.note-export hr { border: 0; border-top: 1px solid #d0d7de; margin: 1.5em 0; }
`;

// Template for the raster/vector exporters: render the note off-screen, let the
// subclass capture it, then download. Subclasses only supply `extension` and `capture`.
export class ImageExporter extends NoteExporter {
  get extension() {
    throw new Error("ImageExporter subclasses must define extension.");
  }

  async capture(node, options) {
    throw new Error("ImageExporter subclasses must implement capture().");
  }

  async export(note) {
    validateNote(note);

    // The wrapper is parked off-screen; the captured node itself is not positioned,
    // otherwise html-to-image copies the off-screen offset into the picture.
    const wrapper = document.createElement("div");
    wrapper.setAttribute("aria-hidden", "true");
    wrapper.style.cssText = "position:fixed;top:0;left:-10000px;pointer-events:none;";

    const style = document.createElement("style");
    style.textContent = EXPORT_CSS;

    const node = document.createElement("div");
    node.className = "note-export";
    node.innerHTML = renderMarkdown(note.content);

    wrapper.append(style, node);
    document.body.appendChild(wrapper);

    try {
      await document.fonts?.ready;
      await new Promise((resolve) => requestAnimationFrame(resolve));

      // very tall notes would exceed the browser's maximum canvas size at 2x
      const pixelRatio = node.scrollHeight > 6000 ? 1 : 2;
      const dataUrl = await this.capture(node, {
        pixelRatio,
        backgroundColor: "#ffffff",
        skipFonts: true,
        cacheBust: true,
      });

      downloadDataUrl(dataUrl, getFileName(note, this.extension));
    } finally {
      wrapper.remove();
    }
  }
}
