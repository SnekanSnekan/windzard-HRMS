import "server-only";

import { StorageError } from "@/server/storage/supabase";

/*
 * Plain text out of a résumé.
 *
 * PDF and DOCX use `pdf-parse` and `mammoth` — both MIT, both offline. There is
 * no AI service involved anywhere in this path: extraction is text decoding and
 * the field matching in ./parse.ts is regular expressions. Nothing is inferred
 * or invented.
 *
 * Legacy binary .doc has no free, reliable parser. Rather than fail the upload,
 * printable runs are scavenged from the stream, which recovers contact details
 * from most Word-97 documents and nothing at all from some. A .doc that yields
 * too little text is reported as "not extracted" so the admin fills the row in
 * by hand — see the `extracted` flag on the result.
 */

export type ExtractedText = {
  text: string;
  /** false when the file could be read but produced no usable text. */
  extracted: boolean;
  /** Set when extraction failed outright; shown to the admin, not thrown. */
  error?: string;
};

/** Below this, whatever came back is noise rather than a document. */
const MIN_USEFUL_CHARS = 40;

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
};

/** Printable runs from a binary stream, in document order. */
function scavengePrintable(buffer: Buffer): string {
  const out: string[] = [];
  let run = "";
  for (const byte of buffer) {
    // tab, newline and the printable ASCII range; Word-97 stores text as
    // either CP1252 bytes or UTF-16LE, and both leave ASCII readable this way
    const printable = byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte <= 126);
    if (printable) {
      run += String.fromCharCode(byte);
    } else {
      if (run.length >= 4) out.push(run);
      run = "";
    }
  }
  if (run.length >= 4) out.push(run);
  return out.join("\n");
}

/**
 * @param bytes the file as stored
 * @param filename used only to choose a decoder
 */
export async function extractResumeText(bytes: Buffer, filename: string): Promise<ExtractedText> {
  const extension = extensionOf(filename);

  try {
    if (extension === "pdf") {
      // imported lazily so a résumé parser is never pulled into an unrelated route
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: bytes });
      try {
        const result = await parser.getText();
        const text = String(result?.text ?? "");
        return { text, extracted: text.trim().length >= MIN_USEFUL_CHARS };
      } finally {
        // releases the pdfjs worker; a leaked one keeps the process alive
        await parser.destroy().catch(() => {});
      }
    }

    if (extension === "docx") {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer: bytes });
      const text = String(result?.value ?? "");
      return { text, extracted: text.trim().length >= MIN_USEFUL_CHARS };
    }

    if (extension === "doc") {
      const text = scavengePrintable(bytes);
      return {
        text,
        extracted: text.trim().length >= MIN_USEFUL_CHARS,
        ...(text.trim().length < MIN_USEFUL_CHARS
          ? { error: "This .doc could not be read automatically. Please enter the details." }
          : {}),
      };
    }

    return { text: "", extracted: false, error: `${extension || "This file"} is not a résumé format` };
  } catch (error) {
    /*
     * A corrupt or password-protected file must not fail the whole batch — the
     * admin still gets a row to fill in by hand. The reason is returned, never
     * thrown, and the driver text is kept out of it.
     */
    console.error("resume extraction failed:", error instanceof Error ? error.message : error);
    if (error instanceof StorageError) throw error;
    return { text: "", extracted: false, error: "This file could not be read. Please enter the details." };
  }
}
