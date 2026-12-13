import test from "node:test";
import assert from "node:assert/strict";
import { Packer } from "docx";
import { getFileName, markdownToText } from "./ExportUtils.js";
import { NoteExporterFactory } from "./NoteExporterFactory.js";
import { buildWordDocument } from "./WordExporter.js";

test("getFileName strips illegal characters and falls back to a default", () => {
  assert.equal(getFileName({ title: 'My: "note"/1' }, "md"), "My_note1.md");
  assert.equal(getFileName({ title: "   " }, "txt"), "Untitled_Note.txt");
  assert.equal(getFileName({}, "png"), "Untitled_Note.png");
});

test("markdownToText removes formatting but keeps snake_case words", () => {
  const text = markdownToText("# Title\n\nSome **bold** and my_snake_case_var and [a link](https://x.dev).\n\n- one\n- two");
  assert.match(text, /^Title/);
  assert.match(text, /Some bold and my_snake_case_var and a link \(https:\/\/x\.dev\)\./);
  assert.match(text, /• one\n• two/);
});

test("factory lists all six formats and rejects unknown ones", () => {
  assert.deepEqual(NoteExporterFactory.formats().map((f) => f.id), ["md", "txt", "docx", "svg", "png", "jpg"]);
  for (const { id } of NoteExporterFactory.formats()) {
    assert.equal(typeof NoteExporterFactory.create(id).export, "function");
  }
  assert.throws(() => NoteExporterFactory.create("pdf"), /Unsupported/);
});

test("Word document builds into a valid .docx archive", async () => {
  const buffer = await Packer.toBuffer(
    buildWordDocument({ title: "T", content: "# H\n\nText **bold**\n\n1. a\n2. b\n\n| A | B |\n|---|---|\n| 1 | 2 |" }),
  );
  assert.equal(buffer.subarray(0, 2).toString(), "PK");
});
