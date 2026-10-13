import { toast } from "sonner";

import { ApiError } from "@/lib/http";

/** Show the server's own message (ICPR); errors show the server message too (ledger #45). */
export const notify = {
  success: (message?: string) => message && toast.success(message),
  info: (message?: string) => message && toast(message),
  error: (error: unknown) =>
    toast.error(error instanceof ApiError || error instanceof Error ? error.message : "Something went wrong"),
};
