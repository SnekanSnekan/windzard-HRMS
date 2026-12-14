"use client";

import { ExternalLink } from "lucide-react";

import { Button } from "@/ui/button";
import type { TableColumn } from "@/ui/data-table";
import { InternshipForm } from "./internship-form";
import { InternshipLetterView } from "./internship-letter-view";
import { LettersPage } from "./letters-page";
import { letterKind, ymd, type Internship } from "./lib";

/* Column titles verbatim from internships/page.js (" Name" has a leading space) */
const columns: TableColumn<Internship>[] = [
  { id: "firstName", header: " Name", value: (row) => row.user?.firstName, sortable: true },
  { id: "email", header: "Email", value: (row) => row.user?.email },
  { id: "mobileNumber", header: "Mobile", value: (row) => row.user?.mobileNumber },
  { id: "internshipLetterType", header: "Letter type", value: (row) => row.internshipLetterType, sortable: true },
  // the page's local getDateFormat: YYYY-MM-DD; a missing date shows "-" instead of 1970-01-01 (ledger #44)
  { id: "completionDate", header: "Completion Date", value: (row) => ymd(row.completionDate) },
  { id: "remarks", header: "Remarks", value: (row) => row.remarks ?? undefined },
  { id: "signedBy", header: "Signed By", value: (row) => row.signedBy?.email },
];

/** Dialog titles from the LETTER TYPE option labels */
const letterTitle = (type?: string) =>
  letterKind(type) === "joining"
    ? "Joining Letter"
    : letterKind(type) === "completion"
      ? "Completion  Letter"
      : "Internship Letter";

export function InternshipsPage() {
  return (
    <LettersPage<Internship>
      endpoint="/api/internships"
      module="LT-ISS"
      title="Internships"
      // Add / Edit open as full pages, like Add User
      editorRoute="/internships"
      modalTitle={{ create: "Create Intership Letter", update: "Update Intership Letter" }}
      columns={columns}
      Form={InternshipForm}
      viewAction={(row, open) => (
        <Button
          size="icon-sm"
          aria-label="View letter"
          title="View letter"
          // orange (#feae44) view button as in the legacy table
          className="bg-[#feae44] text-white ring-0 hover:bg-[#f39c26]"
          onClick={() => open(row)}
        >
          <ExternalLink size={14} />
        </Button>
      )}
      viewer={(record, open, onOpenChange) =>
        record && (
          <InternshipLetterView
            record={record}
            open={open}
            onOpenChange={onOpenChange}
            title={letterTitle(record.internshipLetterType)}
          />
        )
      }
    />
  );
}
