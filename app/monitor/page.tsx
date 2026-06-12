"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { CornersOut, WarningCircle } from "@phosphor-icons/react";
import { useTournament } from "@/lib/client";
import {
  BracketView,
  LiveTag,
  MatchHero,
  MatchRow,
  Podium,
  StandingsTable,
  StatusPill,
} from "@/components/tournament";
import { Logo } from "@/components/SiteShell";
import { liveMatch, upcomingMatches, groupNameById } from "@/lib/view";
import { cn } from "@/lib/cn";
import type { Category } from "@/lib/types";

export default function MonitorPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-muted">Yüklənir…</div>}>
      <MonitorInner />
    </Suspense>
  );
}

function MonitorInner() {
  const { state, error, loading } = useTournament(4000);
  const params = useSearchParams();
  const router = useRouter();
  const wanted = params.get("category");

  const categories = state?.categories ?? [];
  const active: Category | undefined = categories.find((c) => c.id === wanted) ?? categories[0];

  const clock = useClock();

  function selectCategory(id: string) {
    router.replace(`/monitor?category=${id}`);
  }

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Top bar */}
      <header className="border-b border-line bg-surface/60 backdrop-blur-xl sticky top-0 z-30">
        <div className="px-4 sm:px-6 h-16 flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 font-display font-bold text-lg shrink-0">
            <Logo className="w-7 h-7" />
            <span className="hidden sm:inline">
              SUMO<span className="text-primary">ARENA</span>
            </span>
          </Link>

          {/* Category switcher */}
          <nav className="relative ml-2 flex items-center gap-1 p-1 rounded-xl bg-surface/60 border border-line overflow-x-auto max-w-[50%] sm:max-w-none">
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => selectCategory(c.id)}
                className={`relative px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  active?.id === c.id ? "text-fg" : "text-muted hover:text-fg"
                }`}
              >
                {active?.id === c.id && (
                  <motion.span
                    layoutId="monitor-cat-pill"
                    className="absolute inset-0 rounded-lg bg-surface-3 border border-line-strong -z-10"
                    transition={{ type: "spring", stiffness: 300, damping: 28 }}
                  />
                )}
                {c.name}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3 shrink-0">
            <span className="num text-muted text-sm hidden sm:block font-mono">{clock}</span>
            <ConnPill ok={!error} loading={loading} />
            <FullscreenButton />
          </div>
        </div>
      </header>

      {error && (
        <div className="bg-live/10 text-live text-sm text-center py-1.5 border-b border-live/20 flex items-center justify-center gap-2">
          <WarningCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 px-4 sm:px-6 py-6 md:py-8">
        {!active ? (
          <Empty>Kateqoriya yoxdur.</Empty>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 mb-6 md:mb-8">
              <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">{active.name}</h1>
              <StatusPill status={active.status} />
              <span className="ml-auto text-sm text-faint hidden sm:block">{state?.eventName}</span>
            </div>
            <CategoryBoard category={active} />
          </>
        )}
      </div>
    </div>
  );
}

function CategoryBoard({ category }: { category: Category }) {
  const live = liveMatch(category);
  const queue = upcomingMatches(category, 6);

  if (category.status === "registration") {
    return <RegistrationBoard category={category} />;
  }

  return (
    <div className="space-y-8">
      {category.status === "finished" && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 100, damping: 20 }}
          className="panel p-6 md:p-8"
        >
          <div className="flex items-center gap-2 mb-4">
            <TrophyIcon />
            <h2 className="font-display text-xl md:text-2xl font-semibold">Final nəticələri</h2>
          </div>
          <Podium category={category} />
        </motion.section>
      )}

      {/* Hero + queue */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          {live ? (
            <>
              <span className="w-2 h-2 rounded-full bg-live live-dot" />
              <h2 className="font-display text-lg font-semibold">Canlı görüş</h2>
              <LiveTag />
            </>
          ) : (
            <h2 className="font-display text-lg font-semibold">Növbəti görüş</h2>
          )}
        </div>

        <div className="min-h-[40vh] md:min-h-[50vh]">
          {live ? (
            <MatchHero category={category} match={live} />
          ) : queue[0] ? (
            <MatchHero category={category} match={queue[0]} />
          ) : (
            <Empty>Hazırda planlaşdırılmış görüş yoxdur.</Empty>
          )}
        </div>

        {queue.length > 0 && (
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-muted mb-3">Növbədə</h3>
            <div className="relative overflow-hidden rounded-2xl border border-line bg-surface/40 py-3">
              <div className="flex gap-4 animate-marquee whitespace-nowrap">
                {[...queue.slice(live ? 0 : 1), ...queue.slice(live ? 0 : 1)].map((m, i) => (
                  <div
                    key={`${m.id}-${i}`}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-2 border border-line text-sm"
                  >
                    <span className="chip !text-[0.6rem]">
                      {m.stage === "group" ? groupNameById(category, m.groupId) : "Pley-off"}
                    </span>
                    <span className="text-muted">{slotLabel(category, m, "a")}</span>
                    <span className="text-faint">—</span>
                    <span className="text-muted">{slotLabel(category, m, "b")}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Bento: standings / bracket */}
      <section className="grid grid-cols-1 lg:grid-cols-[2fr_3fr] gap-6">
        {category.status === "group_stage" ? (
          <>
            <div>
              <h2 className="font-display text-lg font-semibold mb-3">Qrup cədvəlləri</h2>
              <div className="space-y-4">
                {category.groups.map((g) => (
                  <StandingsTable key={g.id} category={category} group={g} />
                ))}
              </div>
            </div>
            <div className="panel p-4 md:p-6">
              <h2 className="font-display text-lg font-semibold mb-3">Növbəti görüşlər</h2>
              <div className="space-y-3">
                {queue.slice(0, 4).map((m) => (
                  <MatchRow
                    key={m.id}
                    category={category}
                    match={m}
                    groupName={m.stage === "group" ? groupNameById(category, m.groupId) : undefined}
                  />
                ))}
                {queue.length === 0 && <Empty>Hazırda planlaşdırılmış görüş yoxdur.</Empty>}
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <h2 className="font-display text-lg font-semibold mb-3">Qrup nəticələri</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {category.groups.map((g) => (
                  <StandingsTable key={g.id} category={category} group={g} />
                ))}
              </div>
            </div>
            <div className="panel p-4 md:p-6">
              <h2 className="font-display text-lg font-semibold mb-3">Pley-off bracket-i</h2>
              <BracketView category={category} />
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function RegistrationBoard({ category }: { category: Category }) {
  return (
    <div className="space-y-6">
      <div className="panel p-6 md:p-8 flex flex-wrap items-center gap-6">
        <div className="num text-6xl md:text-7xl font-bold text-primary">{category.robots.length}</div>
        <div>
          <div className="font-display text-2xl font-semibold">Robot qeydiyyatda</div>
          <p className="text-muted text-sm mt-1 max-w-[50ch]">
            Qeydiyyat davam edir — robotlar admin tərəfindən əlavə olunur və canlı görünür.
          </p>
        </div>
      </div>

      {category.robots.length === 0 ? (
        <Empty>Hələ qeydiyyat yoxdur.</Empty>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {category.robots
            .slice()
            .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))
            .map((r, i) => (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 100, damping: 20, delay: i * 0.03 }}
                className="panel p-4 flex items-center gap-3"
              >
                <div className="num text-xs text-primary font-bold bg-primary/10 border border-primary/30 rounded-md px-2 py-1 shrink-0">
                  {r.code}
                </div>
                <div className="min-w-0">
                  <div className="font-medium truncate">{r.name}</div>
                  {r.team && <div className="text-xs text-faint truncate">{r.team}</div>}
                </div>
              </motion.div>
            ))}
        </div>
      )}
    </div>
  );
}

// ── bits ─────────────────────────────────────────────────────────────────────

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="panel p-10 text-center text-muted flex flex-col items-center gap-3">
      <WarningCircle className="w-6 h-6 text-faint" />
      {children}
    </div>
  );
}

function ConnPill({ ok, loading }: { ok: boolean; loading: boolean }) {
  return (
    <span className="chip">
      <span
        className={`w-2 h-2 rounded-full ${ok ? "bg-win" : "bg-live"} ${loading ? "blink" : ""}`}
      />
      {ok ? "canlı" : "bağlantı"}
    </span>
  );
}

function FullscreenButton() {
  const [fs, setFs] = useState(false);
  function toggle() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setFs(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setFs(false)).catch(() => {});
    }
  }
  return (
    <button onClick={toggle} className="btn btn-ghost !py-1.5 !px-2.5 text-xs" title="Tam ekran">
      <CornersOut className={cn("w-4 h-4", fs && "text-primary")} />
    </button>
  );
}

function TrophyIcon() {
  return (
    <svg className="w-5 h-5 text-gold" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M7 4h10v2c0 2.5-1.5 4.5-4 5.3V13h2v2h-6v-2h2v-1.7C8.5 10.5 7 8.5 7 6V4zm2 2v.5c0 1.5 1 2.5 2.5 2.5h1c1.5 0 2.5-1 2.5-2.5V6H9zM5 4H3v2c0 2 1.5 3.5 3.5 3.7-.3-.9-.5-1.8-.5-2.7V4zm14 0h-2v3c0 .9-.2 1.8-.5 2.7C18.5 9.5 20 8 20 6V4zM8 15h8v2H8v-2zm-1 4h10v2H7v-2z" />
    </svg>
  );
}

function useClock() {
  const fmt = () =>
    new Date().toLocaleTimeString("az-AZ", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  const [now, setNow] = useState(() => fmt());
  useEffect(() => {
    const id = setInterval(() => setNow(fmt()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function slotLabel(category: Category, match: import("@/lib/types").Match, slot: "a" | "b"): string {
  const id = slot === "a" ? match.aId : match.bId;
  const source = slot === "a" ? match.aSource : match.bSource;
  const robot = id ? category.robots.find((r) => r.id === id) : undefined;
  if (robot) return robot.name;
  if (source) return source;
  return "—";
}
