import { describe, expect, test } from "bun:test";
import { createPlateEditor } from "platejs/react";
import {
  derivePlugins,
  supportedElements,
  supportedMarks,
} from "../../src/content/capabilities.ts";
import { fromWire, toWire } from "../../src/content/wire.ts";

// Drives the adapter through a *real* Plate editor: every valid document must
// survive an edit session (normalization + edits) and round-trip losslessly,
// with every inserted node coming back id-complete. The companion check that
// the emission also validates against `@voila/content`'s `richText()` schema
// lives in that repo, where both packages are present.

const elements = Object.keys(supportedElements);
const marks = Object.keys(supportedMarks);

function editorFor(value: ReadonlyArray<unknown>) {
  const { plugins, components } = derivePlugins(elements, marks);
  return createPlateEditor({ plugins, components, value: fromWire(value as never) as never });
}

describe("edit session — real Plate editor", () => {
  test("a document with an unsupported node survives create + normalize untouched", () => {
    const doc = [
      { id: "p", type: "paragraph", children: [{ text: "intro", bold: true }] },
      {
        id: "t",
        type: "table",
        children: [
          {
            id: "r",
            type: "table-row",
            children: [{ id: "c", type: "table-cell", children: [{ text: "cell" }] }],
          },
        ],
      },
      {
        id: "ul",
        type: "bullet-list",
        children: [{ id: "li", type: "list-item", children: [{ text: "item" }] }],
      },
    ];
    const editor = editorFor(doc);
    editor.tf.normalize({ force: true });
    const out = toWire(editor.children);
    expect(out).toEqual(doc);
  });

  test("an edit that inserts a fresh node still emits a valid, id-complete document", () => {
    const editor = editorFor([{ id: "p", type: "paragraph", children: [{ text: "hi" }] }]);
    // A node inserted mid-session arrives without an id; the editor (node-id
    // plugin) and toWire's backfill both guarantee one.
    editor.tf.insertNodes({ type: "p", children: [{ text: "added" }] }, { at: [1] });
    const out = toWire(editor.children) as ReadonlyArray<{ id: string }>;
    expect(out).toHaveLength(2);
    expect(out[1]?.id).toBeTruthy();
  });
});
