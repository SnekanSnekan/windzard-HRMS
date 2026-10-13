"use client";

import { ExternalLink } from "lucide-react";

import { formatDateTime } from "@/lib/dates";
import { Button } from "@/ui/button";
import type { TableColumn } from "@/ui/data-table";
import { EmployeeLetterForm } from "./employee-letter-form";
import { LetterDialog } from "./letter-dialog";
import { LettersPage } from "./letters-page";
import { isOfferLetter, isRelievingLetter, type EmployeeLetter } from "./lib";
import { OfferLetter } from "./offer-letter";
import { RelievingLetter } from "./relieving-letter";

/* Column titles verbatim from employee-letters/page.js (" Name" has a leading space) */
const columns: TableColumn<EmployeeLetter>[] = [
  { id: "firstName", header: " Name", value: (row) => row.user?.firstName, sortable: true },
  { id: "email", header: "Email", value: (row) => row.user?.email },
  { id: "mobileNumber", header: "Mobile", value: (row) => row.user?.mobileNumber },
  { id: "letterType", header: "Letter type", value: (row) => row.letterType, sortable: true },
  // moment "DD - MMMM - YYYY, h:mm A"; a missing date shows "-" instead of now (ledger #44)
  { id: "joinedDate", header: "Joined Date", value: (row) => formatDateTime(row.user?.joinedDate) },
  { id: "relievedDate", header: "Relieved Date", value: (row) => formatDateTime(row.relievedDate) },
  { id: "reason", header: "Relieved Reason", value: (row) => row.reason },
  { id: "signedBy", header: "Signed By", value: (row) => row.signedBy?.email },
];

export function EmployeeLettersPage() {
  return (
    <LettersPage<EmployeeLetter>
      endpoint="/api/employee-letters"
      title="Employee Letters"
      modalTitle={{ create: "Create Employee Letter", update: "Update Employee Letter" }}
      columns={columns}
      Form={EmployeeLetterForm}
      viewAction={(row, open) =>
        isRelievingLetter(row.letterType) || isOfferLetter(row.letterType) ? (
          <Button
            size="icon-sm"
            aria-label="View letter"
            title="View letter"
            // the offer letter's view button was orange (#feae44) in the legacy table
            className={isOfferLetter(row.letterType) ? "bg-[#feae44] text-white ring-0 hover:bg-[#f39c26]" : undefined}
            onClick={() => open(row)}
          >
            <ExternalLink size={14} />
          </Button>
        ) : null
      }
      viewer={(record, open, onOpenChange) =>
        record && (
          <LetterDialog
            open={open}
            onOpenChange={onOpenChange}
            title={isOfferLetter(record.letterType) ? "Offer Letter" : "Relieving Letter"}
            placement="inset"
          >
            {isOfferLetter(record.letterType) ? <OfferLetter record={record} /> : <RelievingLetter record={record} />}
          </LetterDialog>
        )
      }
    />
  );
}
