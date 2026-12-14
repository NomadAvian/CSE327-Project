import { toJpeg } from "html-to-image";
import { ImageExporter } from "./ImageExporter.js";

export class JPGExporter extends ImageExporter {
  get extension() {
    return "jpg";
  }

  // JPEG has no transparency; the white backgroundColor from the base class fills it.
  capture(node, options) {
    return toJpeg(node, { ...options, quality: 0.95 });
  }
}
