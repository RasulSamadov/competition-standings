import Link from "next/link";
import { NavBar } from "./NavBar";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="32" y2="32">
          <stop stopColor="#6a9dff" />
          <stop offset="1" stopColor="#2f6dff" />
        </linearGradient>
      </defs>
      <rect x="3" y="8" width="26" height="18" rx="5" fill="url(#logo-g)" />
      {/* Arena ring / dohyo outline */}
      <ellipse cx="16" cy="19" rx="9" ry="4.5" fill="none" stroke="#070a12" strokeWidth="1.6" />
      {/* Abstract robot chassis */}
      <rect x="11" y="14" width="10" height="6" rx="2" fill="#070a12" />
      {/* Sensor / eye */}
      <circle cx="16" cy="16.5" r="1.2" fill="#4f8bff" />
      {/* Tracks */}
      <rect x="9" y="19.5" width="4" height="2.2" rx="1" fill="#070a12" />
      <rect x="19" y="19.5" width="4" height="2.2" rx="1" fill="#070a12" />
    </svg>
  );
}

export function SiteShell({
  children,
  active,
  eventName = "Robot Sumo Çempionatı",
}: {
  children: React.ReactNode;
  active?: string;
  eventName?: string;
}) {
  const year = new Date().getFullYear();
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/70 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 h-16 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2.5 font-display font-bold text-lg tracking-tight shrink-0">
            <Logo className="w-7 h-7" />
            <span>
              SUMO<span className="text-primary">ARENA</span>
            </span>
          </Link>
          <div className="ml-auto">
            <NavBar active={active} />
          </div>
        </div>
      </header>
      <main className="flex-1 mx-auto max-w-7xl w-full px-4 py-8 sm:py-10">{children}</main>
      <footer className="border-t border-line py-6 text-center text-xs text-faint">
        {eventName} · {year}
      </footer>
    </>
  );
}
