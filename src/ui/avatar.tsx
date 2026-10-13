import type { PersonRef } from "@/queries/dashboard";
import { initials, fullName } from "@/features/dashboard/lib/metrics";

// Identity tints: fixed per person (hashed id), never by rank.
const tints = [
  "bg-[#fde2e3] text-[#a3161b]",
  "bg-[#e7e7ea] text-[#404040]",
  "bg-[#fbe9d7] text-[#8a4b10]",
  "bg-[#e3ecf7] text-[#24507f]",
  "bg-[#e6f2e8] text-[#2c6a3a]",
  "bg-[#efe6f6] text-[#5c3483]",
];

function tintFor(id = "") {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return tints[hash % tints.length];
}

type AvatarProps = {
  person?: PersonRef | null;
  size?: "xs" | "sm" | "md";
  className?: string;
};

const sizes = {
  xs: "size-5 text-[9px]",
  sm: "size-7 text-[11px]",
  md: "size-9 text-xs",
};

export function Avatar({ person, size = "sm", className = "" }: AvatarProps) {
  return (
    <span
      title={fullName(person)}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-surface ${sizes[size]} ${tintFor(person?._id)} ${className}`}
    >
      {initials(person)}
    </span>
  );
}
