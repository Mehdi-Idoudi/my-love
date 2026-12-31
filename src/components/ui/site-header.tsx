import Link from "next/link";
import { Brand } from "@/components/ui/brand";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <Brand />
        <nav className="site-nav" aria-label="Main navigation">
          <Link href="/#experience" className="nav-experience">The experience</Link>
          <Link href="/game" className="nav-city">Explore city</Link>
          <Link href="/rooms/join" className="nav-join">Join a room</Link>
          <Link href="/rooms/create" className="nav-create">Create room <span aria-hidden="true">↗</span></Link>
        </nav>
      </div>
    </header>
  );
}
