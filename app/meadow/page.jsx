import { redirect } from "next/navigation";
// The snow meadow is the first page now; its old address still leads there.
export default function OldMeadowRoute() { redirect("/"); }
