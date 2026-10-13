"use client";

import { useRef, useState, type ReactNode } from "react";
import { Download, Printer } from "lucide-react";

import { notify } from "@/lib/toast";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { printElement } from "@/ui/print-dialog";
import { downloadLetterPdf } from "./pdf";

type LetterDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** PDF layout of the legacy viewer (see pdf.ts) */
  placement: "inset" | "full-bleed";
  /** The letter; every element marked `data-letter-page` becomes one PDF page */
  children: ReactNode;
};

/**
 * Letter viewer: the kit's PrintDialog plus the legacy "Download" button.
 * Print is an onClick that prints only the letter (ledger #38: the old
 * `javascript:` links and the internship's dead Print link are fixed).
 */
export function LetterDialog({ open, onOpenChange, title, placement, children }: LetterDialogProps) {
  const documentRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    const root = documentRef.current;
    if (!root) return;
    setDownloading(true);
    try {
      await downloadLetterPdf([...root.querySelectorAll<HTMLElement>("[data-letter-page]")], placement);
    } catch (error) {
      notify.error(error);
    } finally {
      setDownloading(false);
    }
  };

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
          <Button variant="outline" loading={downloading} onClick={download}>
            {!downloading && <Download size={15} />}
            Download
          </Button>
          <Button variant="primary" onClick={() => documentRef.current && printElement(documentRef.current)}>
            <Printer size={15} />
            Print
          </Button>
        </>
      }
    >
      {/* The letter keeps its legacy 850px width (same PDF on every screen); phones scroll it sideways */}
      <div className="-mx-6 overflow-x-auto">
        <div ref={documentRef} className="mx-auto w-[850px] print:w-auto">
          <style>{"@page { size: A4; }"}</style>
          {children}
        </div>
      </div>
    </Dialog>
  );
}
