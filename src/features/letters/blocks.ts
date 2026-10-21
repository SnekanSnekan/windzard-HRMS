/*
 * The paragraph blocks behind the template editor.
 *
 * Plain data and plain functions, no React: a block is one paragraph of a
 * letter, and the text in it is the same string the API stores and the letter
 * renders — `**…**` for a bold run, `{{name}}` for a placeholder. Nothing new
 * is invented here, so dragging a paragraph is only a reorder of the array the
 * template already has.
 */

export type Block = { id: string; text: string };

/** Ids only tell two cards apart while the editor is open, so a counter is enough. */
let seq = 0;
const nextId = () => `block-${(seq += 1)}`;

export const newBlock = (text = ""): Block => ({ id: nextId(), text });

export const blocksFrom = (body: string[]): Block[] => body.map(newBlock);

/** What gets saved: trimmed paragraphs, empty cards dropped. */
export const bodyFrom = (blocks: Block[]) => blocks.map((block) => block.text.trim()).filter(Boolean);

export const sameBody = (a: string[], b: string[]) => a.length === b.length && a.every((text, i) => text === b[i]);

/** Moves one item, leaving the list alone if the target is outside it. */
export function move<T>(list: T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/**
 * Where a card dropped over index `over` lands. Splice removes the dragged
 * card first, so a drop below its own position shifts up by one.
 */
export const dropTarget = (from: number, over: number) => (from < over ? over - 1 : over);

/** A rewrite of a textarea's value, with where the caret should end up. */
export type Edit = [text: string, caret: number];

/** Puts `token` where the caret is, replacing any selection. */
export const withInsert = (value: string, start: number, end: number, token: string): Edit => [
  value.slice(0, start) + token + value.slice(end),
  start + token.length,
];

/** Wraps the selection in `**`; with nothing selected the text is left alone. */
export const withBold = (value: string, start: number, end: number): Edit =>
  start === end ? [value, start] : [`${value.slice(0, start)}**${value.slice(start, end)}**${value.slice(end)}`, end + 4];

/** The placeholders a letter can carry, with what each one stands for. */
export const PLACEHOLDERS: { token: string; meaning: string }[] = [
  { token: "{{name}}", meaning: "Title, first and last name" },
  { token: "{{registerNumber}}", meaning: "Register / roll number" },
  { token: "{{department}}", meaning: "Department" },
  { token: "{{company}}", meaning: "Working for" },
  { token: "{{institution}}", meaning: "Institution name" },
  { token: "{{joinedDate}}", meaning: "Joined date" },
  { token: "{{completionDate}}", meaning: "Completion date" },
  { token: "{{stipend}}", meaning: "Total stipend" },
];
