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
  /** called once a copy has actually been issued (downloaded or printed) */
  onIssued?: () => void;
};

/**
 * Letter viewer: the kit's PrintDialog plus the legacy "Download" button.
 * Print is an onClick that prints only the letter (ledger #38: the old
 * `javascript:` links and the internship's dead Print link are fixed).
 */
export function LetterDialog({ open, onOpenChange, title, placement, children, onIssued }: LetterDialogProps) {
  const documentRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    const root = documentRef.current;
    if (!root) return;
    setDownloading(true);
    try {
      await downloadLetterPdf([...root.querySelectorAll<HTMLElement>("[data-letter-page]")], placement);
      onIssued?.();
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
          <Button
            variant="primary"
            // the letterhead and the contact bar bleed to the paper edge, so the
            // sheet takes no margin of its own (the letter supplies its padding)
            onClick={() => {
              if (!documentRef.current) return;
              printElement(documentRef.current, "@page{size:A4;margin:0}body{background:#fff;margin:0}");
              onIssued?.();
            }}
          >
            <Printer size={15} />
            Print
          </Button>
        </>
      }
    >
      {/* The sheet is a real A4 (794px at 96dpi), so preview, print and the PDF
          all show the same page; narrow screens scroll it sideways. */}
      <div className="-mx-6 overflow-x-auto">
        <div ref={documentRef} className="mx-auto w-[794px] print:w-auto">
          {children}
        </div>
      </div>
    </Dialog>
  );
}
