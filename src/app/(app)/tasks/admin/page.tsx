import { redirect } from "next/navigation";

// Retired (blueprint D15): the legacy admin task screen crashed on load. Its
// work lives in /tasks, so the old URL keeps working by redirecting there.
export default function Page() {
  redirect("/tasks");
}
