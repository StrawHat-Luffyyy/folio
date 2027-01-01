import { redirect } from "next/navigation";

/** The editor always opens one site, and the dashboard is where people pick it. */
export default function EditorPage() {
  redirect("/dashboard");
}
