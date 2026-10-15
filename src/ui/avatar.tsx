import type { PersonRef } from "@/queries/dashboard";
import { initials, fullName } from "@/features/dashboard/lib/metrics";

// Identity tints: fixed per person (hashed id), never by rank.
const tints = [
  "bg-[#fde2e3] text-[#a3161b] dark:bg-[#3d2022] dark:text-[#f5a9ab]",
  "bg-[#e7e7ea] text-[#404040] dark:bg-[#34343b] dark:text-[#d6d4da]",
  "bg-[#fbe9d7] text-[#8a4b10] dark:bg-[#3b2c1b] dark:text-[#f0c18f]",
  "bg-[#e3ecf7] text-[#24507f] dark:bg-[#1f2d3d] dark:text-[#9cc2ec]",
  "bg-[#e6f2e8] text-[#2c6a3a] dark:bg-[#1e3324] dark:text-[#9fd6ab]",
  "bg-[#efe6f6] text-[#5c3483] dark:bg-[#2f2339] dark:text-[#cfb0e6]",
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
