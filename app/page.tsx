import Link from "next/link";
import { readState } from "@/lib/store";
import { SiteShell } from "@/components/SiteShell";
import { StatusPill } from "@/components/tournament";
import { CATEGORY_STATUS_AZ } from "@/lib/view";
import { HeroArenaTile } from "@/components/HeroArenaTile";
import { ArrowRight, Robot, Users, Trophy, CornersOut } from "@phosphor-icons/react/dist/ssr";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const state = await readState();
  const featured = state.categories[0];

  return (
    <SiteShell active="/" eventName={state.eventName}>
      {/* Hero — asymmetric split */}
      <section className="relative mb-10 md:mb-14">
        <div className="grid md:grid-cols-2 gap-6 md:gap-10 items-center">
          <div className="fade-up" style={{ animationDelay: "0ms" }}>
            <span className="chip border-primary/40 bg-primary/10 !text-primary mb-5">
              Mini Sumo · Lego Sumo
            </span>
            <h1 className="font-display text-5xl md:text-6xl lg:text-7xl font-bold tracking-tighter leading-[0.95]">
              {state.eventName}
            </h1>
            <p className="text-muted mt-5 text-lg leading-relaxed max-w-[60ch]">
              Robotlar qruplara bölünür, hər robot bir-biri ilə yarışıb bal toplayır və canlı
              pley-off bracket-ində çempionluğa qədər irəliləyir. Hər robota öz unikal kodu verilir.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link href="/monitor" className="btn btn-primary">
                Canlı monitoru aç
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/admin" className="btn btn-ghost">
                Admin panel
              </Link>
            </div>
          </div>

          <HeroArenaTile
            eventName={state.eventName}
            category={featured}
            totalCategories={state.categories.length}
            totalRobots={state.categories.reduce((sum, c) => sum + c.robots.length, 0)}
          />
        </div>
      </section>

      {/* Categories — bento grid */}
      <div className="flex items-end justify-between mb-5">
        <div>
          <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight">Kateqoriyalar</h2>
          <p className="text-sm text-faint mt-1">Yarışın bütün kateqoriyaları və cari vəziyyəti</p>
        </div>
        <span className="text-sm text-faint num">{state.categories.length} kateqoriya</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {state.categories.map((c, i) => {
          const robotCount = c.robots.length;
          const groupCount = c.groups.length;
          const isFeatured = i === 0;
          const champion = c.championId
            ? c.robots.find((r) => r.id === c.championId)?.name ?? null
            : null;

          return (
            <div
              key={c.id}
              className={cn(
                "panel p-5 md:p-6 flex flex-col gap-4 fade-up",
                isFeatured && "md:col-span-2 md:row-span-1",
              )}
              style={{ animationDelay: `${80 + i * 60}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl md:text-2xl font-semibold">{c.name}</h3>
                  <p className="text-xs text-faint mt-0.5">{CATEGORY_STATUS_AZ[c.status]}</p>
                </div>
                <StatusPill status={c.status} />
              </div>

              <div
                className={cn(
                  "grid gap-2",
                  isFeatured ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3",
                )}
              >
                <Stat label="Robot" value={robotCount} icon={<Robot className="w-3.5 h-3.5" />} />
                <Stat label="Qrup" value={groupCount || "—"} icon={<Users className="w-3.5 h-3.5" />} />
                {isFeatured && (
                  <Stat
                    label="Görüş"
                    value={c.matches.filter((m) => m.aId && m.bId).length}
                    icon={<CornersOut className="w-3.5 h-3.5" />}
                  />
                )}
                <Stat
                  label={champion ? "Çempion" : "Çempion"}
                  value={champion ?? "—"}
                  small
                  icon={<Trophy className="w-3.5 h-3.5" />}
                />
              </div>

              <div className="mt-auto pt-2">
                <Link
                  href={`/monitor?category=${c.id}`}
                  className="btn btn-ghost w-full md:w-auto text-sm"
                >
                  Nəticələrə bax
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* How it works — horizontal timeline */}
      <section className="mt-14 md:mt-20">
        <div className="mb-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight">Necə işləyir?</h2>
          <p className="text-sm text-faint mt-1">Dörd addımdə robot yarışından çempiona qədər</p>
        </div>

        <div className="relative">
          {/* connecting line */}
          <div className="hidden md:block absolute top-8 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-transparent via-line-strong to-transparent" />

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {[
              ["1", "Qeydiyyat", "Admin robotları qeyd edir — sistem hər birinə unikal kod yaradır."],
              ["2", "Qruplar", "Robotlar qruplara bölünür, hər robot bir-biri ilə yarışır."],
              ["3", "Pley-off", "Eyni qrupdakılar yalnız finalda qarşılaşacaq şəkildə bracket qurulur."],
              ["4", "Canlı", "Nəticələr böyük ekranda real vaxtda yenilənir."],
            ].map(([n, t, d], i) => (
              <div
                key={n}
                className="relative fade-up"
                style={{ animationDelay: `${300 + i * 80}ms` }}
              >
                <div className="flex md:flex-col items-start md:items-center gap-4 md:gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-surface-2 border border-line flex items-center justify-center shrink-0">
                    <span className="font-display text-2xl font-bold text-primary">{n}</span>
                  </div>
                  <div className="md:text-center">
                    <div className="font-semibold text-lg">{t}</div>
                    <p className="text-sm text-muted mt-1 leading-relaxed">{d}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

function Stat({
  label,
  value,
  small,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  small?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-surface border border-line p-3">
      <div className="flex items-center gap-1.5 text-faint mb-1.5">
        {icon}
        <span className="text-[0.65rem] uppercase tracking-wider">{label}</span>
      </div>
      <div
        className={cn(
          "text-fg truncate",
          small ? "text-sm font-semibold" : "num text-2xl font-bold",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(" ");
}
