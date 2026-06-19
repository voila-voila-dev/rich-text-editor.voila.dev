// The rich-text **wire format** — the stored, validated JSON shape this editor
// translates to and from. These structural types are the contract between the
// editor and any content engine that persists a `richText` field; they are
// deliberately self-contained so this package depends on no engine. A consumer
// (e.g. `@voila/content`) defines structurally identical types, so its values
// flow through {@link fromWire} / {@link toWire} without any nominal coupling.

/** A text leaf. `text` is the rendered string; every other key is a mark. */
export interface RichTextLeaf {
  readonly text: string;
  readonly [mark: string]: unknown;
}

/**
 * A block or inline element. `type` discriminates the kind; concrete element
 * shapes extend this with their own attributes (e.g. `url` on a link). `id` is
 * required on every element so the wire document round-trips losslessly.
 */
export interface RichTextElement {
  readonly id: string;
  readonly type: string;
  readonly children: ReadonlyArray<RichTextNode>;
}

export type RichTextNode = RichTextElement | RichTextLeaf;

/** A document is a top-level array of elements (never bare leaves). */
export type RichTextValue = ReadonlyArray<RichTextElement>;
