"use client";

import { useRef, useState, type ReactElement, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { CircleAlert } from "lucide-react";

import { Button } from "@/ui/button";

type ConfirmProps = {
  /** Popconfirm title, carried verbatim from the legacy screen */
  title: ReactNode;
  description?: ReactNode;
  okText?: string;
  cancelText?: string;
  onConfirm: () => Promise<unknown> | void;
  /** The element that opens the confirm (rendered as the trigger) */
  children: ReactElement;
};

/** Popover confirm, the house replacement for antd Popconfirm. */
export function Confirm({ title, description, okText = "OK", cancelText = "Cancel", onConfirm, children }: ConfirmProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  // guards the second click of a double-click: `pending` is state, so it is
  // still false on a click dispatched before React has re-rendered the button
  const running = useRef(false);

  /*
   * Fires the action at most once. `loading` disables the OK button, but only
   * from the next render, so a double-click landing in the same tick used to
   * send the request twice — the second DELETE then came back "No record
   * found" and put an error toast over the success one. The ref closes that
   * window synchronously.
   *
   * A rejection is swallowed on purpose: the mutation's own `onError` has
   * already shown the toast, and letting it escape an async onClick would only
   * add an unhandled rejection. The popup stays open on failure so the action
   * can be retried, and closes only once it has succeeded.
   */
  const confirm = async () => {
    if (running.current) return;
    running.current = true;
    setPending(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // handled by the caller's onError
    } finally {
      running.current = false;
      setPending(false);
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger render={children} />
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="end" className="z-50">
          <Popover.Popup className="wz-app w-64 rounded-2xl bg-surface p-4 text-[13px] shadow-xl ring-1 ring-line transition-all data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <div className="flex gap-2.5">
              <CircleAlert size={16} className="mt-0.5 shrink-0 text-brand" />
              <div>
                <Popover.Title className="font-semibold">{title}</Popover.Title>
                {description && <Popover.Description className="mt-1 text-ink-2">{description}</Popover.Description>}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                {cancelText}
              </Button>
              <Button size="sm" variant="primary" loading={pending} onClick={confirm}>
                {okText}
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
