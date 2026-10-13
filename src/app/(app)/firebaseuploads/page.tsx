import { redirect } from "next/navigation";

// Retired (blueprint D15): an unlinked upload test page over the events API.
// Uploads now live in the notice and event forms.
export default function Page() {
  redirect("/events");
}
