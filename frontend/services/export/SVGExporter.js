import { toSvg } from "html-to-image";
import { ImageExporter } from "./ImageExporter.js";

export class SVGExporter extends ImageExporter {
  get extension() {
    return "svg";
  }

  capture(node, options) {
    return toSvg(node, options);
  }
}
