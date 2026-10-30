import type { ReactNode } from "react";
import { Globe, Mail, MapPin, Phone } from "lucide-react";

import { cn } from "@/lib/cn";
import { BrandMark } from "@/ui/brand-mark";
import { LETTERHEAD } from "./template";

/*
 * The letterhead designs a letter can be printed on.
 *
 * Each one is the same A4 sheet with the same company details — logo,
 * masthead, watermark, contact block — arranged differently: where the art
 * sits, how much room the words get, and whether the masthead reads on dark or
 * on white. A letter picks one by key; nothing about its words changes.
 *
 * All four use the house colours. The references these follow were drawn in
 * green, blue and red, but the palette here stays Windzard's: brand red and
 * the deep navy, so a letter is recognisably ours whichever design it uses.
 *
 * Colours are hex, never `oklch()`, because html2canvas-pro reads the computed
 * value when it rasterises the sheet for the PDF (blueprint §9.5).
 */

export const RED = "#e6494c";
export const NAVY = "#28313f";
const NAVY_TOP = "#333e52";
const NAVY_DEEP = "#1b2230";
const SOFT = "#f6f7fa";

export const DESIGN_KEYS = ["wave", "corner", "curve", "band"] as const;
export type DesignKey = (typeof DESIGN_KEYS)[number];
export const DEFAULT_DESIGN: DesignKey = "wave";

/* ---------------------------------------------------------------- pieces */

function Logo({ width = 92, boxed }: { width?: number; boxed?: boolean }) {
  const mark = (
    <BrandMark plain variant="letterhead" src={LETTERHEAD.logo} alt="Windzard Technologies" className="h-auto" style={{ width }} />
  );
  // the logo is red on charcoal, so on a dark panel it needs a white card
  return boxed ? <div className="rounded-[10px] bg-[#ffffff] px-[10px] py-[7px]">{mark}</div> : mark;
}

function CompanyName({ tone, align = "left" }: { tone: "light" | "dark"; align?: "left" | "right" }) {
  return (
    <div
      className={align === "right" ? "text-right" : undefined}
      style={{ color: tone === "light" ? "#ffffff" : NAVY }}
    >
      <p className="text-[12px] font-semibold uppercase leading-[16px] tracking-[0.07em]">Windzard Technologies</p>
      <p className="text-[12px] font-semibold uppercase leading-[16px] tracking-[0.07em]">Private Limited</p>
      <p
        className="mt-[3px] text-[9.5px] italic leading-[13px]"
        style={{ color: tone === "light" ? "#aeb6c6" : "#6b7280" }}
      >
        {LETTERHEAD.tagline}
      </p>
    </div>
  );
}

function ContactItem({
  icon: Icon,
  tone,
  shape = "round",
  wrap,
  children,
}: {
  icon: typeof Phone;
  tone: "light" | "dark";
  shape?: "round" | "square";
  /** only the address is long enough to be worth wrapping */
  wrap?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-[9px]">
      <span
        className={cn("flex size-[18px] shrink-0 items-center justify-center", shape === "round" ? "rounded-full" : "rounded-[4px]")}
        style={{ backgroundColor: RED }}
      >
        <Icon size={10} color="#ffffff" />
      </span>
      <span
        className={cn("text-[10.5px] leading-[14px]", !wrap && "whitespace-nowrap")}
        style={{ color: tone === "light" ? "#dfe3ec" : "#4b5260" }}
      >
        {children}
      </span>
    </li>
  );
}

/**
 * The contact block. `columns` decides whether it stacks, pairs up or spreads
 * across the foot of the page, which is what differs between the designs.
 */
function Contacts({
  tone,
  columns = 1,
  shape = "round",
}: {
  tone: "light" | "dark";
  columns?: 1 | 2 | 3;
  shape?: "round" | "square";
}) {
  const phone = (
    <ContactItem key="phone" icon={Phone} tone={tone} shape={shape}>
      {LETTERHEAD.phone}
    </ContactItem>
  );
  const email = (
    <ContactItem key="email" icon={Mail} tone={tone} shape={shape}>
      {LETTERHEAD.email}
    </ContactItem>
  );
  const site = (
    <ContactItem key="site" icon={Globe} tone={tone} shape={shape}>
      {LETTERHEAD.website}
    </ContactItem>
  );
  const place = (
    <ContactItem key="place" icon={MapPin} tone={tone} shape={shape} wrap>
      {LETTERHEAD.address}
    </ContactItem>
  );

  if (columns === 1) return <ul className="flex flex-col gap-[6px]">{[phone, email, site, place]}</ul>;
  if (columns === 2)
    return (
      <div className="flex gap-[28px]">
        <ul className="flex w-[340px] shrink-0 flex-col gap-[6px]">{[phone, place]}</ul>
        <ul className="flex flex-col gap-[6px]">{[email, site]}</ul>
      </div>
    );
  return (
    <div className="flex items-start justify-between gap-[20px]">
      <ul className="flex flex-col gap-[6px]">{[phone]}</ul>
      <ul className="flex flex-col gap-[6px]">{[email, site]}</ul>
      <ul className="flex flex-col gap-[6px]">{[place]}</ul>
    </div>
  );
}

function Note({ tone, className }: { tone: "light" | "dark"; className?: string }) {
  return (
    <p className={cn("text-[8.5px] leading-[12px]", className)} style={{ color: tone === "light" ? "#99a1b0" : "#6b7280" }}>
      {LETTERHEAD.note}
    </p>
  );
}

/** A gradient from the lighter navy to the deep one, keyed per design so two sheets never clash. */
function NavyFill({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0.65" y2="1">
      <stop offset="0" stopColor={NAVY_TOP} />
      <stop offset="1" stopColor={NAVY_DEEP} />
    </linearGradient>
  );
}

type ArtProps = { width: number; height: number; children: ReactNode; at: "top" | "bottom"; name: string };

function Art({ width, height, children, at, name }: ArtProps) {
  return (
    <svg
      data-art={`${name}-${at}`}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-x-0", at === "top" ? "top-0" : "bottom-0")}
    >
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------ the designs */

export type LetterDesign = {
  key: DesignKey;
  name: string;
  summary: string;
  /** the room the letter's words are given inside the sheet */
  body: { top: number; bottom: number; x: number };
  /** art, masthead and contact block; everything that is not the letter */
  Frame: () => ReactNode;
};

/* 1. wave — navy waves at both ends, red ribbons riding them */

const WAVE_BAND = 218;
const WAVE_NAVY = "M0 0 H794 V54 C620 54 560 166 360 166 C210 166 140 140 0 140 Z";
const WAVE_THICK = "M-20 152 C140 152 205 178 360 178 C560 178 620 66 814 66";
const WAVE_THIN = "M-20 186 C140 186 205 212 360 212 C560 212 620 100 814 100";

function WaveArt({ at }: { at: "top" | "bottom" }) {
  const id = `wz-wave-${at}`;
  return (
    <Art name="wave" at={at} width={794} height={WAVE_BAND}>
      <defs>
        <NavyFill id={id} />
      </defs>
      <g transform={at === "bottom" ? `rotate(180 397 ${WAVE_BAND / 2})` : undefined}>
        <path d={WAVE_NAVY} fill={`url(#${id})`} />
        <path d={WAVE_THICK} fill="none" stroke={RED} strokeWidth="18" />
        <path d={WAVE_THIN} fill="none" stroke={RED} strokeWidth="6" />
      </g>
    </Art>
  );
}

const wave: LetterDesign = {
  key: "wave",
  name: "Wave",
  summary: "Navy waves at both ends with red ribbons",
  body: { top: 226, bottom: 232, x: 56 },
  Frame: () => (
    <>
      <WaveArt at="top" />
      <WaveArt at="bottom" />
      <header className="absolute left-[54px] top-[28px] flex items-start gap-[14px]">
        <Logo boxed />
        <div className="pt-[6px]">
          <CompanyName tone="light" />
        </div>
      </header>
      <footer className="absolute inset-x-0 bottom-[24px] pl-[300px] pr-[54px]">
        <Contacts tone="light" />
        <Note tone="light" className="mt-[10px]" />
      </footer>
    </>
  ),
};

/* 2. corner — angled corners top-right and bottom-left, masthead on white */

const CORNER_BAND = 230;
const CORNER_NAVY = "M566 0 H794 V196 C716 154 626 90 566 0 Z";
const CORNER_RED = "M512 0 C594 94 688 160 794 212";

function CornerArt({ at }: { at: "top" | "bottom" }) {
  const id = `wz-corner-${at}`;
  return (
    <Art name="corner" at={at} width={794} height={CORNER_BAND}>
      <defs>
        <NavyFill id={id} />
      </defs>
      <g transform={at === "bottom" ? `rotate(180 397 ${CORNER_BAND / 2})` : undefined}>
        <path d={CORNER_NAVY} fill={`url(#${id})`} />
        <path d={CORNER_RED} fill="none" stroke={RED} strokeWidth="15" />
      </g>
    </Art>
  );
}

const corner: LetterDesign = {
  key: "corner",
  name: "Corner",
  summary: "Angled corners, masthead and contacts on white",
  body: { top: 230, bottom: 196, x: 56 },
  Frame: () => (
    <>
      <CornerArt at="top" />
      <CornerArt at="bottom" />
      <header className="absolute left-[56px] top-[34px] flex items-center gap-[14px]">
        <Logo width={86} />
        <CompanyName tone="dark" />
      </header>
      {/* clear of the bottom-left corner, which reaches x = 282 */}
      <footer className="absolute inset-x-0 bottom-[30px] pl-[300px] pr-[56px]">
        <Contacts tone="dark" />
        <Note tone="dark" className="mt-[8px]" />
      </footer>
    </>
  ),
};

/* 3. curve — soft layered curves across the top, dark foot, masthead on the right */

const CURVE_TOP = 176;
const CURVE_FOOT = 214;

function CurveTop() {
  return (
    <Art name="curve" at="top" width={794} height={CURVE_TOP}>
      <defs>
        <NavyFill id="wz-curve-top" />
      </defs>
      {/* the deepest layer is on top and reaches far enough down the right
          that the masthead sits on it, not on the red */}
      <path d="M0 0 H794 V150 C620 198 520 96 318 140 C198 166 92 158 0 134 Z" fill="url(#wz-curve-top)" />
      <path d="M0 0 H794 V128 C634 176 540 76 326 120 C206 144 94 136 0 112 Z" fill={RED} />
      <path d="M0 0 H794 V104 C650 150 548 54 332 96 C214 114 96 106 0 82 Z" fill={NAVY_DEEP} />
    </Art>
  );
}

function CurveFoot() {
  return (
    <Art name="curve" at="bottom" width={794} height={CURVE_FOOT}>
      <defs>
        <NavyFill id="wz-curve-foot" />
      </defs>
      {/* the dark reaches high enough on the right that the contact block
          never slips onto the white */}
      <path d="M0 214 V60 C150 18 300 54 470 92 C600 120 700 128 794 118 V214 Z" fill={NAVY_DEEP} />
      <path d="M0 214 V104 C160 60 300 96 470 132 C600 160 700 166 794 156 V214 Z" fill="url(#wz-curve-foot)" />
      <path d="M-10 122 C160 78 300 114 470 150 C600 178 700 184 804 174" fill="none" stroke={RED} strokeWidth="7" />
    </Art>
  );
}

const curve: LetterDesign = {
  key: "curve",
  name: "Curve",
  summary: "Layered curves, masthead top right",
  body: { top: 206, bottom: 226, x: 60 },
  Frame: () => (
    <>
      <CurveTop />
      <CurveFoot />
      <header className="absolute right-[56px] top-[24px] flex items-center gap-[12px]">
        <CompanyName tone="light" align="right" />
        <Logo width={78} boxed />
      </header>
      <footer className="absolute inset-x-0 bottom-[18px] px-[56px]">
        <Contacts tone="light" columns={2} />
        <Note tone="light" className="mt-[10px]" />
      </footer>
    </>
  ),
};

/* 4. band — straight bands top and bottom, the logo on a card over the top band */

const BAND_TOP = 128;
const BAND_FOOT = 92;

function BandTop() {
  return (
    <Art name="band" at="top" width={794} height={BAND_TOP}>
      <defs>
        <NavyFill id="wz-band-top" />
      </defs>
      <rect x="0" y="0" width="794" height="100" fill="url(#wz-band-top)" />
      {/* the red starts clear of the masthead, so the tagline stays on the navy */}
      <path d="M470 0 H794 V100 H436 Z" fill={RED} />
      <path d="M0 0 H58 L0 58 Z" fill={RED} />
      <rect x="0" y="100" width="794" height="4" fill={NAVY_DEEP} />
    </Art>
  );
}

function BandFoot() {
  return (
    <Art name="band" at="bottom" width={794} height={BAND_FOOT}>
      <defs>
        <NavyFill id="wz-band-foot" />
      </defs>
      <rect x="0" y="20" width="794" height="72" fill={RED} />
      <path d="M0 20 H286 L170 92 H0 Z" fill="url(#wz-band-foot)" />
      <path d="M736 20 H794 V92 H794 Z" fill={NAVY_DEEP} />
      <rect x="0" y="14" width="794" height="4" fill={NAVY_DEEP} />
    </Art>
  );
}

const band: LetterDesign = {
  key: "band",
  name: "Band",
  summary: "Straight bands, logo on a card, contacts in a row",
  body: { top: 172, bottom: 190, x: 56 },
  Frame: () => (
    <>
      <BandTop />
      <BandFoot />
      <header className="absolute left-[56px] top-[16px] flex items-center gap-[16px]">
        <Logo width={88} boxed />
        <CompanyName tone="light" />
      </header>
      <footer className="absolute inset-x-0 bottom-[104px] px-[56px]">
        <div className="rounded-[12px] px-[16px] py-[12px]" style={{ backgroundColor: SOFT }}>
          <Contacts tone="dark" columns={3} shape="square" />
        </div>
        <Note tone="dark" className="mt-[8px]" />
      </footer>
    </>
  ),
};

export const LETTER_DESIGNS: Record<DesignKey, LetterDesign> = { wave, corner, curve, band };

export const designOf = (key?: string | null): LetterDesign =>
  LETTER_DESIGNS[(key ?? "") as DesignKey] ?? LETTER_DESIGNS[DEFAULT_DESIGN];
