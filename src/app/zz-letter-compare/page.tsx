"use client";

import { useEffect } from "react";

import { InternshipLetter } from "@/features/letters/internship-letter";
import { OfferLetter } from "@/features/letters/offer-letter";
import { RelievingLetter } from "@/features/letters/relieving-letter";
import type { EmployeeLetter, Internship } from "@/features/letters/lib";
import type { DesignKey } from "@/features/letters/designs";
import { DEFAULT_TEMPLATES, LETTER_KEYS } from "@/features/letters/template";

/*
 * Scratch page for checking the printed letters without going through a
 * record: `?letter=joining|completion|offer|relieving&design=wave|corner|curve|band`.
 * Not linked from the app; it exists so a sheet can be rendered and measured
 * on its own, on any of the letterhead designs.
 */

const user = {
  _id: "u1",
  titles: "mr",
  firstName: "Arun",
  lastName: "Kumar",
  userCode: "WZ1042",
  email: "arun@example.com",
  workingShift: "Day",
  designation: { _id: "g1", name: "Software Engineer" },
  workLocation: { _id: "w1", name: "Chennai" },
  joinedDate: "2025-01-06T00:00:00.000Z",
  basicSalary: "10000",
  hra: "4000",
  conveyance: "2000",
  telephoneAllowance: "1000",
  otherAllowance: "1000",
  stipend: "0",
};

const signedBy = { _id: "s1", firstName: "Priyanka", lastName: "S", designation: { _id: "g2", name: "HR Manager" } };

const internship = {
  _id: "i1",
  createdAt: "2025-06-02T06:00:00.000Z",
  internshipLetterType: "joining",
  registerNumber: "21CS045",
  workingFor: "Windzard Technologies Private Limited",
  institutionName: "Anna University",
  completionDate: "2025-04-06T00:00:00.000Z",
  department: { _id: "d1", name: "Software Development" },
  signedBy,
  user,
} as unknown as Internship;

const employeeLetter = {
  _id: "e1",
  createdAt: "2025-06-02T06:00:00.000Z",
  letterType: "Offer",
  relievedDate: "2025-09-30T00:00:00.000Z",
  signedBy,
  user,
} as unknown as EmployeeLetter;

export default function Page() {
  useEffect(() => {
    // what the Download button would produce, without saving a file
    (window as unknown as Record<string, unknown>).__pdfInfo = async () => {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      const pages = [];
      for (const node of document.querySelectorAll<HTMLElement>("[data-letter-page]")) {
        const canvas = await html2canvas(node, { scale: 2, backgroundColor: "#ffffff", logging: false });
        const props = pdf.getImageProperties(canvas.toDataURL("image/png"));
        const ratio = Math.min(pw / props.width, ph / props.height);
        pages.push({
          node: `${node.offsetWidth}x${node.offsetHeight}`,
          canvas: `${canvas.width}x${canvas.height}`,
          placedMm: `${(props.width * ratio).toFixed(1)}x${(props.height * ratio).toFixed(1)}`,
          scaledDown: ratio * props.width < pw - 0.5,
        });
      }
      return { pageMm: `${pw.toFixed(1)}x${ph.toFixed(1)}`, pages };
    };

    /*
     * Is every word on the page readable against what the design puts behind
     * it? The sheet is captured with its glyphs made transparent, leaving the
     * art, and each run of text is then scored against the pixels underneath
     * with the WCAG contrast formula.
     */
    (window as unknown as Record<string, unknown>).__legibility = async (page = 0) => {
      const sheet = document.querySelectorAll<HTMLElement>("[data-letter-page]")[page];
      const box = sheet.getBoundingClientRect();

      const runs: { text: string; colour: string; x: number; y: number; w: number; h: number }[] = [];
      const walk = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        if (!node.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const r = range.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        runs.push({
          text: node.textContent.trim().slice(0, 40),
          colour: getComputedStyle(node.parentElement as Element).color,
          x: r.left - box.left,
          y: r.top - box.top,
          w: r.width,
          h: r.height,
        });
      }

      const hide = document.createElement("style");
      hide.textContent = "[data-letter-page] *{color:transparent !important}";
      document.head.appendChild(hide);
      const { default: html2canvas } = await import("html2canvas-pro");
      const canvas = await html2canvas(sheet, { scale: 1, backgroundColor: "#ffffff", logging: false });
      hide.remove();

      const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
      const channel = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      };
      const luminance = (r: number, g: number, b: number) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

      const scored = runs.map((run) => {
        const x0 = Math.max(0, Math.round(run.x));
        const x1 = Math.min(canvas.width - 1, Math.round(run.x + run.w));
        const y0 = Math.max(0, Math.round(run.y));
        const y1 = Math.min(canvas.height - 1, Math.round(run.y + run.h));
        const [r, g, b] = (run.colour.match(/[0-9.]+/g) ?? ["0", "0", "0"]).map(Number);
        const ink = luminance(r, g, b);
        const contrast = (l: number) => (Math.max(ink, l) + 0.05) / (Math.min(ink, l) + 0.05);

        // a glyph box is mostly gaps, so one stray pixel at its edge means
        // nothing; what matters is how much of the background the ink is lost
        // against
        let seen = 0;
        let poor = 0;
        let worst = 21;
        for (let y = y0; y <= y1; y += 2) {
          for (let x = x0; x <= x1; x += 2) {
            const i = (y * canvas.width + x) * 4;
            const c = contrast(luminance(pixels[i], pixels[i + 1], pixels[i + 2]));
            seen += 1;
            if (c < 3) poor += 1;
            if (c < worst) worst = c;
          }
        }
        const share = seen ? poor / seen : 0;
        return { text: run.text, ratio: Math.round(worst * 10) / 10, share: Math.round(share * 100) };
      });

      scored.sort((a, b) => b.share - a.share || a.ratio - b.ratio);
      return { runs: scored.length, worst: scored.slice(0, 3) };
    };
  }, []);

  const query = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const which = query.get("letter");
  const design = (query.get("design") ?? undefined) as DesignKey | undefined;

  return (
    <div id="capture" style={{ width: 794, margin: "0 auto", background: "#fff" }}>
      {which === "offer" && (
        <OfferLetter
          record={employeeLetter}
          design={design}
          template={{ ...DEFAULT_TEMPLATES[LETTER_KEYS.offer], design }}
        />
      )}
      {which === "relieving" && (
        <RelievingLetter
          record={{ ...employeeLetter, letterType: "Relieving" }}
          design={design}
          template={{ ...DEFAULT_TEMPLATES[LETTER_KEYS.relieving], design }}
        />
      )}
      {which === "completion" && (
        <InternshipLetter
          record={{ ...internship, internshipLetterType: "completion" } as Internship}
          template={{ ...DEFAULT_TEMPLATES[LETTER_KEYS.completion], design }}
        />
      )}
      {(which === null || which === "joining") && (
        <InternshipLetter record={internship} template={{ ...DEFAULT_TEMPLATES[LETTER_KEYS.joining], design }} />
      )}
    </div>
  );
}
