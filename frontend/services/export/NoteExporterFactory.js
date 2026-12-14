import { MarkdownExporter } from "./MarkdownExporter.js";
import { TextExporter } from "./TextExporter.js";
import { WordExporter } from "./WordExporter.js";
import { PNGExporter } from "./PNGExporter.js";
import { JPGExporter } from "./JPGExporter.js";
import { SVGExporter } from "./SVGExporter.js";

// One entry per format. To add a format: write an exporter and add a line here;
// the export menu is built from this list, so no UI change is needed.
const EXPORTERS = {
  md: { label: "Markdown (.md)", create: () => new MarkdownExporter() },
  txt: { label: "Plain text (.txt)", create: () => new TextExporter() },
  docx: { label: "Word (.docx)", create: () => new WordExporter() },
  svg: { label: "SVG image (.svg)", create: () => new SVGExporter() },
  png: { label: "PNG image (.png)", create: () => new PNGExporter() },
  jpg: { label: "JPG image (.jpg)", create: () => new JPGExporter() },
};

export class NoteExporterFactory {
  static create(format) {
    const entry = EXPORTERS[format];
    if (!entry) throw new Error(`Unsupported export format: ${format}`);
    return entry.create();
  }

  static formats() {
    return Object.entries(EXPORTERS).map(([id, { label }]) => ({ id, label }));
  }
}
