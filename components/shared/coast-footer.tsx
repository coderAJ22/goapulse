import Link from "next/link";
import { ArrowUpRight, Waves } from "lucide-react";
export function CoastFooter() {
  return (
    <footer className="pp-footer pp-wrap">
      <Link href="/">
        <Waves size={21} /> PlacePulse
      </Link>
      <span>Experience the place. Understand the place. Improve the place.</span>
      <Link href="/explore/report">
        Report an issue <ArrowUpRight size={17} />
      </Link>
    </footer>
  );
}
