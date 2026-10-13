"use client";

import { Toaster as Sonner } from "sonner";

/** House toast layer (blueprint §9.1); toast texts are passed through unchanged. */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      toastOptions={{
        classNames: {
          toast: "!rounded-2xl !font-sans !text-[13px] !shadow-lg !ring-1 !ring-line !border-0",
          success: "[&_[data-icon]]:!text-brand",
          error: "!bg-brand !text-white",
        },
      }}
    />
  );
}
