"use client";

import { useRef, type ReactNode } from "react";
import { Printer } from "lucide-react";

import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";

type PrintDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** verbatim print button label from the legacy view (default "Print") */
  printLabel?: string;
  /** The document itself (payslip, letter). Only this prints. */
  children: ReactNode;
};

/**
 * Read-only document view with a Print button (replaces the legacy view
 * modals with react-to-print). Printing copies only the document, with the
 * page's stylesheets, into a hidden iframe, so the shell never reaches the paper.
 */
export function PrintDialog({ open, onOpenChange, title, printLabel = "Print", children }: PrintDialogProps) {
  const documentRef = useRef<HTMLDivElement>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button variant="primary" onClick={() => documentRef.current && printElement(documentRef.current)}>
            <Printer size={15} />
            {printLabel}
          </Button>
        </>
      }
    >
      <div ref={documentRef} className="bg-white text-black">
        {children}
      </div>
    </Dialog>
  );
}

/**
 * Print one element: a hidden iframe gets the page's styles and a copy of the
 * element.
 *
 * `sheetStyle` is the CSS for the sheet itself. The default 12mm margin suits a
 * document that is meant to sit inside the paper; a full-bleed letterhead passes
 * its own rule so the dark band still reaches the edge of the page.
 */
export function printElement(element: HTMLElement, sheetStyle = "@page{margin:12mm}body{background:#fff}") {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const target = frame.contentDocument!;
  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((node) => node.outerHTML).join("");
  target.open();
  target.write(`<!doctype html><html><head><meta charset="utf-8">${styles}<style>${sheetStyle}</style></head><body class="wz-app">${element.outerHTML}</body></html>`);
  target.close();
  const run = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  };
  // wait for copied stylesheets and images
  if (target.readyState === "complete") setTimeout(run, 300);
  else frame.onload = () => setTimeout(run, 300);
}
