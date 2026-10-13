import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  /** "surface" = white card, "well" = recessed grey panel */
  tone?: "surface" | "well";
};

export function Card({ children, tone = "surface", className = "", ...props }: CardProps) {
  const toneClass = tone === "well" ? "bg-well" : "bg-surface ring-1 ring-line";

  return (
    <div className={`rounded-3xl ${toneClass} ${className}`} {...props}>
      {children}
    </div>
  );
}
