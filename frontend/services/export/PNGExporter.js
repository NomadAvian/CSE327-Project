import { toPng } from "html-to-image";
import { ImageExporter } from "./ImageExporter.js";

export class PNGExporter extends ImageExporter {
  get extension() {
    return "png";
  }

  capture(node, options) {
    return toPng(node, options);
  }
}
