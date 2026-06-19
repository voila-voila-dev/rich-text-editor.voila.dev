import { describe, expect, test } from "bun:test";
import { createPlateEditor } from "platejs/react";
import {
  derivePlugins,
  supportedElements,
  supportedMarks,
} from "../../src/content/capabilities.ts";
import { toWire } from "../../src/content/wire.ts";

// Autoformat: markdown shortcuts (`# `, `> `, `- `, `**bold**`, …) turn typed
// text into the matching node as you write. The rules are capability-gated — a
// field only offers a shortcut whose result it can persist. The companion check
// that each emission validates against `@voila/content`'s `richText()` schema
// lives in that repo, where both packages are present.

const elements = Object.keys(supportedElements);
const marks = Object.keys(supportedMarks);

function fullEditor(autoformat = true) {
  const { plugins, components } = derivePlugins(elements, marks, {
    autoformat,
  });
  return createPlateEditor({
    plugins,
    components,
    value: [{ type: "p", children: [{ text: "" }] }],
  });
}

/** Types `text` one character at a time from the start of the first block. */
function type(editor: ReturnType<typeof fullEditor>, text: string) {
  editor.tf.select({ path: [0, 0], offset: 0 });
  for (const ch of text) editor.tf.insertText(ch);
}

describe("autoformat — block shortcuts", () => {
  test.each([
    ["# ", "heading-1"],
    ["## ", "heading-2"],
    ["### ", "heading-3"],
    ["> ", "blockquote"],
  ])("%p turns the block into %p", (shortcut, wireType) => {
    const editor = fullEditor();
    type(editor, shortcut);
    const out = toWire(editor.children) as Array<{ type: string }>;
    expect(out[0]?.type).toBe(wireType);
  });

  test("`- ` starts a bulleted list (ul > list-item)", () => {
    const editor = fullEditor();
    type(editor, "- ");
    const out = toWire(editor.children) as Array<{
      type: string;
      children: Array<{ type: string }>;
    }>;
    expect(out[0]?.type).toBe("bullet-list");
    expect(out[0]?.children[0]?.type).toBe("list-item");
  });

  test("`1. ` starts an ordered list", () => {
    const editor = fullEditor();
    type(editor, "1. ");
    const out = toWire(editor.children) as Array<{ type: string }>;
    expect(out[0]?.type).toBe("ordered-list");
  });
});

describe("autoformat — mark shortcuts", () => {
  test("`**bold**` marks the wrapped text bold", () => {
    const editor = fullEditor();
    type(editor, "**hi**");
    const out = toWire(editor.children) as Array<{
      children: Array<{ text: string; bold?: boolean }>;
    }>;
    const leaf = out[0]?.children.find((c) => c.text === "hi");
    expect(leaf?.bold).toBe(true);
  });

  test("`` `code` `` marks the wrapped text as inline code", () => {
    const editor = fullEditor();
    type(editor, "`x`");
    const out = toWire(editor.children) as Array<{
      children: Array<{ text: string; code?: boolean }>;
    }>;
    const leaf = out[0]?.children.find((c) => c.text === "x");
    expect(leaf?.code).toBe(true);
  });
});

describe("autoformat — gating", () => {
  test("opting out leaves typed markdown as literal text", () => {
    const editor = fullEditor(false);
    type(editor, "# ");
    const out = toWire(editor.children) as Array<{
      type: string;
      children: Array<{ text: string }>;
    }>;
    expect(out[0]?.type).toBe("paragraph");
    expect(out[0]?.children[0]?.text).toBe("# ");
  });

  test("a restricted field offers no shortcut for a kind it can't persist", () => {
    // Only paragraph + bold allowed: `# ` has no enabled heading plugin, so the
    // shortcut can't fire and the text stays literal.
    const { plugins, components } = derivePlugins(["paragraph"], ["bold"]);
    const editor = createPlateEditor({
      plugins,
      components,
      value: [{ type: "p", children: [{ text: "" }] }],
    });
    editor.tf.select({ path: [0, 0], offset: 0 });
    for (const ch of "# ") editor.tf.insertText(ch);
    const out = toWire(editor.children) as Array<{
      type: string;
      children: Array<{ text: string }>;
    }>;
    expect(out[0]?.type).toBe("paragraph");
    expect(out[0]?.children[0]?.text).toBe("# ");
    // …but the bold shortcut it *does* allow still works.
    for (const ch of "**b**") editor.tf.insertText(ch);
    const out2 = toWire(editor.children) as Array<{
      children: Array<{ text: string; bold?: boolean }>;
    }>;
    expect(out2[0]?.children.some((c) => c.text === "b" && c.bold)).toBe(true);
  });
});
