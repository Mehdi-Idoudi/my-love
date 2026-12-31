import Link from "next/link";
import { publicConfig } from "@/lib/config/public";

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label={`${publicConfig.appName} home`}>
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <path d="M20 2.5 36 20 20 37.5 4 20 20 2.5Z" stroke="currentColor" strokeWidth="1.5" />
          <path d="M20 27.5 12.5 20c-4.2-4.6 2.1-9.8 7.5-3.9 5.4-5.9 11.7-.7 7.5 3.9L20 27.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      </span>
      <span>{publicConfig.appName}<span className="brand-dot">.</span></span>
    </Link>
  );
}

