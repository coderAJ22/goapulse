import { redirect } from "next/navigation";

/**
 * Intelligence is no longer a section of its own: it is part of Explore, Command
 * and Field. Old links and bookmarks land in Command, which asks for sign-in.
 */
export default function IntelligencePage() {
  redirect("/command");
}
