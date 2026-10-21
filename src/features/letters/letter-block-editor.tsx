"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Bold, Copy, GripVertical, Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import {
  dropTarget,
  move,
  newBlock,
  withBold,
  withInsert,
  type Block,
  type Edit,
} from "./blocks";

/*
 * A letter's paragraphs, as blocks.
 *
 * One card per paragraph. Grab the handle and drag a card to move it; the
 * up/down buttons do exactly the same thing, because a drag handle on its own
 * cannot be worked without a mouse. Everything else — add, duplicate, delete,
 * bold, insert a placeholder — is a button, so none of the letter's markup has
 * to be remembered as syntax.
 *
 * The list is the template's `body` array and nothing more; the reordering and
 * text rules live in `blocks.ts`.
 */

type Props = {
  blocks: Block[];
  onChange: (blocks: Block[]) => void;
  /** the chips this letter offers; they differ between the letters */
  placeholders: { token: string; meaning: string }[];
  disabled?: boolean;
};

export function LetterBlockEditor({ blocks, onChange, placeholders, disabled }: Props) {
  /** the card the caret is in, so the placeholder chips know where to insert */
  const [activeId, setActiveId] = useState<string>();
  /** the card being dragged, and the gap it is hovering over */
  const [dragId, setDragId] = useState<string>();
  const [overIndex, setOverIndex] = useState<number>();

  const fields = useRef(new Map<string, HTMLTextAreaElement>());
  const register = (id: string) => (el: HTMLTextAreaElement | null) => {
    if (el) fields.current.set(id, el);
    else fields.current.delete(id);
  };

  const setText = (id: string, text: string) =>
    onChange(blocks.map((block) => (block.id === id ? { ...block, text } : block)));

  const addAt = (index: number) => {
    const block = newBlock();
    const next = [...blocks];
    next.splice(index, 0, block);
    onChange(next);
    // let the new card mount before putting the caret in it
    requestAnimationFrame(() => fields.current.get(block.id)?.focus());
  };

  const duplicate = (index: number) => {
    const next = [...blocks];
    next.splice(index + 1, 0, newBlock(blocks[index].text));
    onChange(next);
  };

  /** Rewrites the selection in a card and puts the caret back where it belongs. */
  const edit = (id: string | undefined, apply: (value: string, start: number, end: number) => Edit) => {
    if (!id) return;
    const field = fields.current.get(id);
    if (!field) return;
    const [text, caret] = apply(field.value, field.selectionStart, field.selectionEnd);
    setText(id, text);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(caret, caret);
    });
  };

  const stopDrag = () => {
    setDragId(undefined);
    setOverIndex(undefined);
  };

  const drop = (over: number) => {
    const from = blocks.findIndex((block) => block.id === dragId);
    if (from >= 0) onChange(move(blocks, from, dropTarget(from, over)));
    stopDrag();
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">
        Drag a paragraph by its handle to move it, or use the arrows. Select text and press{" "}
        <strong className="font-semibold text-ink-2">Bold</strong> to make it bold.
      </p>

      <ol className="flex flex-col">
        {blocks.map((block, index) => (
          <li key={block.id}>
            <Gap
              index={index}
              active={dragId !== undefined && overIndex === index}
              disabled={disabled}
              onAdd={() => addAt(index)}
              onOver={() => setOverIndex(index)}
              onDrop={() => drop(index)}
            />

            <article
              draggable={dragId === block.id}
              onDragEnd={stopDrag}
              onDragOver={(event) => {
                if (!dragId) return;
                event.preventDefault();
                // past the halfway line the card belongs after this one
                const box = event.currentTarget.getBoundingClientRect();
                setOverIndex(event.clientY - box.top > box.height / 2 ? index + 1 : index);
              }}
              onDrop={(event) => {
                event.preventDefault();
                drop(overIndex ?? index);
              }}
              className={cn(
                "group rounded-2xl bg-canvas/60 p-2 ring-1 ring-line transition-[box-shadow,opacity] duration-200",
                dragId === block.id && "opacity-40",
                activeId === block.id && "ring-brand-100"
              )}
            >
              <div className="flex items-center gap-1 px-1 pb-1">
                <button
                  type="button"
                  aria-label={`Drag paragraph ${index + 1} to reorder`}
                  disabled={disabled}
                  onPointerDown={() => !disabled && setDragId(block.id)}
                  onPointerUp={stopDrag}
                  className="cursor-grab rounded-md p-1 text-subtle hover:bg-well hover:text-ink active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <GripVertical size={15} />
                </button>
                <span className="text-[11px] font-semibold tabular-nums text-muted">{index + 1}</span>

                <div className="ml-auto flex items-center gap-0.5 opacity-60 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100">
                  <Tool
                    label={`Move paragraph ${index + 1} up`}
                    disabled={disabled || index === 0}
                    onClick={() => onChange(move(blocks, index, index - 1))}
                  >
                    <ArrowUp size={14} />
                  </Tool>
                  <Tool
                    label={`Move paragraph ${index + 1} down`}
                    disabled={disabled || index === blocks.length - 1}
                    onClick={() => onChange(move(blocks, index, index + 1))}
                  >
                    <ArrowDown size={14} />
                  </Tool>
                  <Tool label={`Duplicate paragraph ${index + 1}`} disabled={disabled} onClick={() => duplicate(index)}>
                    <Copy size={14} />
                  </Tool>
                  <Tool
                    label={`Delete paragraph ${index + 1}`}
                    disabled={disabled || blocks.length === 1}
                    onClick={() => onChange(blocks.filter((other) => other.id !== block.id))}
                    className="hover:text-brand"
                  >
                    <Trash2 size={14} />
                  </Tool>
                </div>
              </div>

              <GrowingField
                ref={register(block.id)}
                value={block.text}
                disabled={disabled}
                placeholder="Paragraph text…"
                aria-label={`Paragraph ${index + 1}`}
                onFocus={() => setActiveId(block.id)}
                onValueChange={(text) => setText(block.id, text)}
              />
            </article>
          </li>
        ))}

        <Gap
          index={blocks.length}
          active={dragId !== undefined && overIndex === blocks.length}
          disabled={disabled}
          onAdd={() => addAt(blocks.length)}
          onOver={() => setOverIndex(blocks.length)}
          onDrop={() => drop(blocks.length)}
        />
      </ol>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-canvas/60 p-3 ring-1 ring-line">
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => edit(activeId, withBold)}
        >
          <Bold size={14} /> Bold
        </Button>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Insert</span>
        {placeholders.map((placeholder) => (
          <button
            key={placeholder.token}
            type="button"
            disabled={disabled}
            title={placeholder.meaning}
            onClick={() =>
              edit(activeId ?? blocks[0]?.id, (value, start, end) => withInsert(value, start, end, placeholder.token))
            }
            className="rounded-full bg-well px-2.5 py-1 font-mono text-[11px] text-ink-2 transition-colors duration-200 hover:bg-brand-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {placeholder.token}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- pieces ---------- */

/** The space between two cards: the drop target, and where a new one is added. */
function Gap({
  index,
  active,
  disabled,
  onAdd,
  onOver,
  onDrop,
}: {
  index: number;
  active: boolean;
  disabled?: boolean;
  onAdd: () => void;
  onOver: () => void;
  onDrop: () => void;
}) {
  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        onOver();
      }}
      onDrop={(event) => {
        event.preventDefault();
        onDrop();
      }}
      className="group/gap relative flex h-5 items-center justify-center"
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 h-0.5 rounded-full bg-brand transition-opacity duration-200",
          active ? "opacity-100" : "opacity-0"
        )}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={`Add a paragraph at position ${index + 1}`}
        onClick={onAdd}
        className="z-1 flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted opacity-0 ring-1 ring-line transition-opacity duration-200 hover:text-ink focus-visible:opacity-100 group-hover/gap:opacity-100 disabled:hidden"
      >
        <Plus size={12} /> Add
      </button>
    </div>
  );
}

function Tool({
  label,
  onClick,
  disabled,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded-md p-1 text-subtle transition-colors duration-200 hover:bg-well hover:text-ink disabled:cursor-not-allowed disabled:opacity-30",
        className
      )}
    >
      {children}
    </button>
  );
}

/** A textarea that grows with its text, so no paragraph is edited through a scrollbar. */
function GrowingField({
  ref,
  value,
  onValueChange,
  ...props
}: Omit<ComponentProps<"textarea">, "onChange" | "value" | "ref"> & {
  ref: (el: HTMLTextAreaElement | null) => void;
  value: string;
  onValueChange: (value: string) => void;
}) {
  const own = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const field = own.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={(el) => {
        own.current = el;
        ref(el);
      }}
      rows={2}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      className="w-full resize-none overflow-hidden rounded-xl bg-surface px-3 py-2 text-[13px] leading-5 text-ink outline-none ring-1 ring-line placeholder:text-subtle focus:ring-2 focus:ring-brand-100 disabled:text-ink-2"
      {...props}
    />
  );
}
