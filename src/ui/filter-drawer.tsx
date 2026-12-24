"use client";

import { useState, type ReactNode } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/ui/button";

/**
 * A "Filters" button that opens the filters in a drawer from the right — the
 * All Tasks / Sales Tasks layout. Put it beside the page title (Page's
 * `titleAside`). Filters apply as they change; the drawer only holds them.
 */
export function FilterDrawer({ active, onReset, children }: { active: number; onReset: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex items-center gap-2">
        <Button className="h-11 px-6 text-sm" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <SlidersHorizontal size={17} className="text-brand" />
          Filters
          {active > 0 && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand">{active}</span>}
        </Button>
        {active > 0 && (
          <Button size="sm" variant="ghost" onClick={onReset}>
            <RotateCcw size={13} />
            Reset
          </Button>
        )}
      </div>

      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/30 duration-150 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
          <DialogPrimitive.Popup
            aria-describedby={undefined}
            className="wz-app fixed inset-y-1 right-1 z-50 flex w-full max-w-[680px] flex-col rounded-3xl bg-surface text-sm text-ink shadow-2xl ring-1 ring-line outline-none duration-200 data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right"
          >
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <SlidersHorizontal size={16} aria-hidden="true" />
                </span>
                <DialogPrimitive.Title className="text-[15px] font-semibold">Filters{active > 0 ? ` (${active})` : ""}</DialogPrimitive.Title>
              </div>
              <DialogPrimitive.Close
                aria-label="Close"
                className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-well hover:text-ink"
              >
                <X size={16} aria-hidden="true" />
              </DialogPrimitive.Close>
            </header>

            <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 gap-3 overflow-y-auto px-5 py-4 sm:grid-cols-2">{children}</div>

            <footer className="flex justify-end gap-2 border-t border-line px-5 py-4">
              <Button onClick={onReset}>
                <RotateCcw size={13} />
                Reset
              </Button>
              <Button variant="primary" onClick={() => setOpen(false)}>
                Done
              </Button>
            </footer>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
