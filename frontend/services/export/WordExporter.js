import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

import { NoteExporter } from "./NoteExporter.js";
import { validateNote, getFileName, downloadBlob, markdownParser } from "./ExportUtils.js";

const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
];

const CODE_FONT = "Consolas";
const CODE_FILL = "F3F4F6";
const LINK_COLOR = "0563C1";
const ORDERED_REF = "ordered-list";

// Inline tokens (bold, italic, strike, code, links) -> docx runs.
function inlineToRuns(children = []) {
  const runs = [];
  let bold = false;
  let italics = false;
  let strike = false;
  let href = null;
  let linkRuns = null;

  const add = (run) => (linkRuns ?? runs).push(run);
  const style = () => ({ bold, italics, strike });

  for (const child of children) {
    switch (child.type) {
      case "text":
        add(new TextRun({ text: child.content, ...style(), ...(href ? { color: LINK_COLOR, underline: {} } : {}) }));
        break;
      case "code_inline":
        add(new TextRun({ text: child.content, ...style(), font: CODE_FONT, shading: { type: ShadingType.CLEAR, fill: CODE_FILL } }));
        break;
      case "softbreak":
      case "hardbreak":
        add(new TextRun({ break: 1 }));
        break;
      case "image":
        add(new TextRun({ text: `[image: ${child.content || "image"}]`, italics: true }));
        break;
      case "strong_open": bold = true; break;
      case "strong_close": bold = false; break;
      case "em_open": italics = true; break;
      case "em_close": italics = false; break;
      case "s_open": strike = true; break;
      case "s_close": strike = false; break;
      case "link_open":
        href = child.attrGet("href");
        linkRuns = [];
        break;
      case "link_close":
        if (linkRuns.length) runs.push(new ExternalHyperlink({ link: href, children: linkRuns }));
        href = null;
        linkRuns = null;
        break;
      default:
        break;
    }
  }
  return runs;
}

function numberingConfig() {
  const levels = Array.from({ length: 6 }, (_, level) => ({
    level,
    format: LevelFormat.DECIMAL,
    text: `%${level + 1}.`,
    alignment: AlignmentType.START,
    style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
  }));
  return { config: [{ reference: ORDERED_REF, levels }] };
}

// Markdown source -> docx Document. Exported separately so it can be tested without a browser.
export function buildWordDocument(note) {
  const tokens = markdownParser.parse(note.content, {});
  const children = [];
  const lists = []; // { ordered, instance }
  let quoteDepth = 0;
  let nextInstance = 1;
  let blockKind = null; // "heading:<n>" | "paragraph"
  let table = null; // { rows: [], cells: [], header: boolean }

  const quoteProps = () =>
    quoteDepth
      ? {
          indent: { left: 360 * quoteDepth },
          border: { left: { style: BorderStyle.SINGLE, size: 12, space: 8, color: "9CA3AF" } },
        }
      : {};

  for (const token of tokens) {
    switch (token.type) {
      case "heading_open":
        blockKind = `heading:${Number(token.tag.slice(1)) - 1}`;
        break;
      case "paragraph_open":
        blockKind = "paragraph";
        break;
      case "bullet_list_open":
        lists.push({ ordered: false });
        break;
      case "ordered_list_open":
        lists.push({ ordered: true, instance: nextInstance++ });
        break;
      case "bullet_list_close":
      case "ordered_list_close":
        lists.pop();
        break;
      case "blockquote_open":
        quoteDepth += 1;
        break;
      case "blockquote_close":
        quoteDepth -= 1;
        break;
      case "table_open":
        table = { rows: [] };
        break;
      case "tr_open":
        table.cells = [];
        break;
      case "th_open":
      case "td_open":
        table.header = token.type === "th_open";
        break;
      case "tr_close":
        table.rows.push(new TableRow({ children: table.cells }));
        break;
      case "table_close":
        children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: table.rows }));
        children.push(new Paragraph({}));
        table = null;
        break;
      case "inline": {
        const runs = inlineToRuns(token.children);

        if (table) {
          table.cells.push(
            new TableCell({
              shading: table.header ? { type: ShadingType.CLEAR, fill: "E5E7EB" } : undefined,
              children: [
                new Paragraph({
                  children: table.header ? [new TextRun({ text: token.content, bold: true })] : runs,
                }),
              ],
            }),
          );
          break;
        }

        if (blockKind?.startsWith("heading:")) {
          children.push(new Paragraph({ heading: HEADINGS[Number(blockKind.split(":")[1])], children: runs, ...quoteProps() }));
        } else if (lists.length) {
          const list = lists[lists.length - 1];
          const level = Math.min(lists.length - 1, 5);
          children.push(
            new Paragraph({
              children: runs,
              ...(list.ordered
                ? { numbering: { reference: ORDERED_REF, level, instance: list.instance } }
                : { bullet: { level } }),
            }),
          );
        } else {
          children.push(new Paragraph({ children: runs, spacing: { after: 160 }, ...quoteProps() }));
        }
        break;
      }
      case "fence":
      case "code_block": {
        const lines = token.content.replace(/\n$/, "").split("\n");
        lines.forEach((line, index) => {
          children.push(
            new Paragraph({
              shading: { type: ShadingType.CLEAR, fill: CODE_FILL },
              spacing: { after: index === lines.length - 1 ? 160 : 0 },
              children: [new TextRun({ text: line, font: CODE_FONT, size: 20 })],
              ...quoteProps(),
            }),
          );
        });
        break;
      }
      case "hr":
        children.push(
          new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 1, color: "9CA3AF" } } }),
        );
        break;
      default:
        break;
    }
  }

  return new Document({
    title: note.title || "Untitled Note",
    numbering: numberingConfig(),
    sections: [{ children: children.length ? children : [new Paragraph({})] }],
  });
}

export class WordExporter extends NoteExporter {
  async export(note) {
    validateNote(note);
    const blob = await Packer.toBlob(buildWordDocument(note));
    downloadBlob(blob, getFileName(note, "docx"));
  }
}
