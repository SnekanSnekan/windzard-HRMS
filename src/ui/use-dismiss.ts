"use client";

import { useEffect, useRef, type RefObject } from "react";

type Target = RefObject<HTMLElement | null>;

/**
 * Closes a transient surface when the next interaction happens outside it.
 *
 * `pointerdown` rather than `click`, for two reasons: it is one event for
 * mouse, touch and pen alike, so a tap on a phone is handled without a second
 * listener; and it fires before `click`, so the surface is gone by the time the
 * click lands on whatever was underneath. Listening in the CAPTURE phase means
 * a child that calls `stopPropagation` — a drag handle, a menu row — cannot
 * quietly leave the surface stuck open.
 *
 * Several targets are accepted because a floating panel usually is not inside
 * its own trigger. Keeping the trigger in the list matters: a pointer landing
 * on it counts as INSIDE, so the trigger's own handler does the toggling and
 * the two do not fight — dismiss-then-reopen would otherwise make the button
 * look dead.
 *
 * Escape closes as well, which costs nothing here and is what a keyboard user
 * will try first.
 *
 * The callback and the target list are read through refs, so the listeners are
 * attached once per open/closed change rather than on every render. Nothing is
 * attached at all while closed.
 */
export function useDismissOnOutside(targets: Target | Target[], open: boolean, onDismiss: () => void) {
  const latest = useRef(onDismiss);
  const list = useRef<Target[]>([]);

  useEffect(() => {
    latest.current = onDismiss;
    list.current = Array.isArray(targets) ? targets : [targets];
  });

  useEffect(() => {
    if (!open) return;

    const isInside = (node: Node) => list.current.some((target) => target.current?.contains(node));

    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !isInside(event.target)) latest.current();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") latest.current();
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);
}
