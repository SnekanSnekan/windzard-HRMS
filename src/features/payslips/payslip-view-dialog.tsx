"use client";

import { useRef, useState } from "react";
import { Download, Printer } from "lucide-react";

import { formatMonth } from "@/lib/dates";
import { notify } from "@/lib/toast";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { printElement } from "@/ui/print-dialog";
import { downloadPdf } from "./pdf";
import { PayslipTemplate } from "./payslip-template";
import type { Payslip, PayslipUser } from "./types";

type PayslipViewDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: PayslipUser | null | undefined;
  payslip: Payslip | null | undefined;
};

/**
 * The payslip viewer used by /payslips and /payslip-requests (one template).
 * Same mechanism as PrintDialog (onClick print of the document only, ledger #38),
 * plus the legacy "Download" PDF button, which PrintDialog has no slot for.
 */
export function PayslipViewDialog({ open, onOpenChange, employee, payslip }: PayslipViewDialogProps) {
  const documentRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    if (!documentRef.current) return;
    setDownloading(true);
    try {
      // legacy file name: the period, e.g. "September - 2026", with no ".pdf"
      await downloadPdf(documentRef.current, `${formatMonth(payslip?.payslipDateAndTime)}`);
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
      // the legacy modal had an empty title
      title={<span className="sr-only">Payslip</span>}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={() => documentRef.current && printElement(documentRef.current)}>
            <Printer size={15} />
            Print
          </Button>
          <Button variant="primary" loading={downloading} onClick={download}>
            {!downloading && <Download size={15} />}
            Download
          </Button>
        </>
      }
    >
      <div className="-mx-2 overflow-x-auto rounded-2xl bg-[#ffffff] ring-1 ring-line">
        <PayslipTemplate ref={documentRef} employee={employee} payslip={payslip} />
      </div>
    </Dialog>
  );
}
