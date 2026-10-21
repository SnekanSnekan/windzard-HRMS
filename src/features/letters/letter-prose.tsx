import { SHEET_NAVY } from "./letter-sheet";
import { toRuns } from "./template";

/*
 * A letter's words, as the template holds them.
 *
 * `**…**` is a bold run and a newline inside a paragraph is a line break, so
 * what an admin types in the template editor comes out the way the issued
 * letters read. Nothing is passed through dangerouslySetInnerHTML.
 */

export function Prose({ text, className }: { text: string; className?: string }) {
  return (
    <p className={className}>
      {toRuns(text).map((run, index) =>
        run.break ? (
          <br key={index} />
        ) : run.bold ? (
          <strong key={index} className="font-semibold" style={{ color: SHEET_NAVY }}>
            {run.text}
          </strong>
        ) : (
          <span key={index}>{run.text}</span>
        )
      )}
    </p>
  );
}
