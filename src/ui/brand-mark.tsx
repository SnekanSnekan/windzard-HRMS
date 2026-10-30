"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";

import { cn } from "@/lib/cn";

/**
 * The company mark, which has to still be there when an image request is not.
 *
 * The brand files are bundled in `public/`, so nothing about the logo is
 * fetched from a database or an outside host. It still went missing, because
 * `next/image` does not point the browser at the file: by default it renders
 * `/_next/image?url=%2Fbrand%2Fwindzard-mark.webp&w=…`, a request the server
 * answers by transforming the asset. That endpoint is a second dependency
 * alongside the static file — it can fail, be rate-limited or run out of
 * transform quota while `/brand/windzard-mark.webp` itself is served perfectly
 * — and no logo in the app had error handling, so a failed request left a gap.
 *
 * So the bundled asset is requested directly (`unoptimized`), and a request
 * that fails anyway falls through to the next source and finally to whatever
 * `fallback` asks for. The optimiser was never earning its place here: the
 * wordmark is 575×299 and the mark 250×200, smaller than the largest place
 * either is drawn, so the watermarks were being handed the source file
 * unchanged — and served direct, every screen now shares one cached file per
 * asset instead of a separate transform per rendered width.
 */

/** the bundled assets, which are the last source that involves a request */
const BUNDLED = {
  /** the square mark */
  mark: "/brand/windzard-mark.webp",
  /** the full wordmark */
  wordmark: "/brand/windzard-logo.webp",
  /** the letterhead logo, as printed on letters and payslips */
  letterhead: "/assets/windzardtech.png",
} as const;

/** what the fallback spells out: the company, never a stand-in glyph */
const TEXT = { mark: "W", wordmark: "Windzard", letterhead: "Windzard Technologies" } as const;

/** text sized for where each mark is drawn; the caller's className still wins */
const TEXT_CLASS = {
  mark: "w-7 text-lg",
  wordmark: "w-22 text-[15px]",
  letterhead: "text-[13px]",
} as const;

type Shared = {
  /** which bundled asset to draw */
  variant: keyof typeof BUNDLED;
  /** empty when something adjacent already names the company */
  alt?: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
  /**
   * What to draw once every source has failed.
   *
   * `text` for a logo someone is meant to read. `none` for the decorative
   * watermarks and for a mark that sits beside the company name already set in
   * type — there, a second "Windzard" appearing is a worse outcome than the
   * texture quietly going missing, which is the whole point of `aria-hidden`.
   */
  fallback?: "text" | "none";
  /**
   * A configured logo to try before the bundled one. The bundled asset stays
   * the fallback, so a configured path never becomes a single point of failure.
   */
  src?: string | null;
};

/**
 * `plain` renders a bare <img> instead of next/image.
 *
 * Letters and payslips are captured by html2canvas and cloned into a print
 * iframe. Both read the DOM as it stands, so next/image's wrapper and its
 * `loading="lazy"` default are a hazard there — the payslip is captured from an
 * offscreen stage, exactly where a lazy image has not decoded yet. Those
 * documents already request the file directly, so they need the fallback and
 * nothing else; `plain` gives them the same element they have today.
 */
type BrandMarkProps =
  | (Shared & { plain?: false; width: number; height: number })
  | (Shared & { plain: true; width?: number; height?: number });

export function BrandMark({
  variant,
  width,
  height,
  alt = "",
  className,
  style,
  priority,
  fallback = "text",
  plain,
  src,
}: BrandMarkProps) {
  const bundled = BUNDLED[variant];
  // distinct by construction, so no source is ever attempted twice
  const sources = src && src !== bundled ? [src, bundled] : [bundled];
  const [stage, setStage] = useState(0);

  /*
   * `stage` only ever counts up, and past the last source it stops rendering
   * an image at all, which requests nothing. That is what stops a broken asset
   * cycling: there is no path back to a source that has already failed.
   */
  if (stage >= sources.length) {
    if (fallback === "none") return null;
    return (
      <span
        aria-hidden={alt ? undefined : true}
        /* the caller's className carries the sizing and position the image had,
           so the surrounding layout holds whichever source is showing */
        className={cn(
          "inline-flex shrink-0 items-center justify-center font-bold tracking-tight text-brand",
          TEXT_CLASS[variant],
          className
        )}
        style={style}
      >
        {TEXT[variant]}
      </span>
    );
  }

  const source = sources[stage];
  const onError = () => setStage((current) => current + 1);

  if (plain) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- captured by html2canvas; see `plain` above
      <img
        key={source}
        src={source}
        alt={alt}
        aria-hidden={alt ? undefined : true}
        width={width}
        height={height}
        onError={onError}
        className={className}
        style={style}
      />
    );
  }

  return (
    <Image
      /* a fresh element per source: React would otherwise reuse the <img> that
         is already in an error state and the next src would never be fetched */
      key={source}
      src={source}
      alt={alt}
      width={width as number}
      height={height as number}
      priority={priority}
      unoptimized
      onError={onError}
      className={className}
      style={style}
    />
  );
}
