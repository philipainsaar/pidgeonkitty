import { redirect } from "next/navigation";
// Studio V4 lives inside the original Welcome screen, never in a second iframe.
export default function LegacyStyleStudioRoute(){ redirect("/snowboard"); }
