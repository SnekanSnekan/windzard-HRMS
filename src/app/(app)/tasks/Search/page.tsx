import { redirect } from "next/navigation";

// Retired (blueprint D15): the legacy filter panel was also reachable as a
// route, where typing threw. It is now the filter panel of /tasks.
export default function Page() {
  redirect("/tasks");
}
