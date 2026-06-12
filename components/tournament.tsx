// Presentational tournament components shared by the monitor, admin and home.
// Pure render — no data fetching, no client-only hooks.
import {
  Check,
  CornersOut,
  Medal,
  MedalMilitary,
  Trophy,
  Warning,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { computeStandings } from "@/lib/engine";
import type { Category, CategoryStatus, Group, Match, RoundKey } from "@/lib/types";
import { ROUND_AZ, ROUND_SHORT_AZ, robotById, slotCode, slotLabel } from "@/lib/view";
import { cn } from "@/lib/cn";

const STATUS_STYLE: Record<CategoryStatus, string> = {
  registration: "text-cyan border-cyan/40 bg-cyan/10",
  group_stage: "text-primary border-primary/40 bg-primary/10",
  knockout: "text-amber border-amber/40 bg-amber/10",
  finished: "text-gold border-gold/40 bg-gold/10",
};

const STATUS_LABEL: Record<CategoryStatus, string> = {
  registration: "Qeydiyyat",
  group_stage: "Qrup mərhələsi",
  knockout: "Pley-off",
  finished: "Bitdi",
};

export function StatusPill({ status, className }: { status: CategoryStatus; className?: string }) {
  return (
    <span className={cn("chip border !text-current", STATUS_STYLE[status], className)}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function LiveTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "chip border-live/50 bg-live/15 !text-live live-dot font-bold",
        className,
      )}
    >
      <span className="inline-block w-2 h-2 rounded-full bg-live" />
      CANLI
    </span>
  );
}

export function GroupBadge({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md bg-surface-3 border border-line-strong text-muted font-bold num w-6 h-6 text-xs",
        className,
      )}
    >
      {name}
    </span>
  );
}

export function RoundTag({ roundKey, short }: { roundKey: RoundKey; short?: boolean }) {
  const isFinal = roundKey === "F";
  return (
    <span
      className={cn(
        "chip",
        isFinal && "border-gold/50 bg-gold/10 !text-gold font-bold",
        roundKey === "3P" && "border-bronze/50 bg-bronze/10 !text-bronze",
      )}
    >
      {short ? ROUND_SHORT_AZ[roundKey] : ROUND_AZ[roundKey]}
    </span>
  );
}

// ── Standings ──────────────────────────────────────────────────────────────

export function StandingsTable({
  category,
  group,
  highlightQualifiers = true,
}: {
  category: Category;
  group: Group;
  highlightQualifiers?: boolean;
}) {
  const rows = computeStandings(category, group);
  const adv = category.config.advancePerGroup;

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-line">
        <GroupBadge name={group.name} />
        <h3 className="font-semibold text-fg">{group.name} qrupu</h3>
        <span className="ml-auto text-xs text-faint num">{group.robotIds.length} robot</span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-faint text-[0.68rem] uppercase tracking-wider">
            <th className="text-left font-medium py-2 pl-4 w-8">#</th>
            <th className="text-left font-medium py-2">Robot</th>
            <th className="text-center font-medium py-2 w-9" title="Oyun">O</th>
            <th className="text-center font-medium py-2 w-9" title="Qalib">Q</th>
            <th className="text-center font-medium py-2 w-9" title="Heç-heçə">H</th>
            <th className="text-center font-medium py-2 w-9" title="Məğlub">M</th>
            <th className="text-center font-medium py-2 w-12" title="Fərq">Fərq</th>
            <th className="text-center font-medium py-2 pr-4 w-12" title="Bal">Bal</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const robot = robotById(category, r.robotId);
            const qualifies = highlightQualifiers && r.rank <= adv;
            return (
              <tr key={r.robotId} className={cn("border-t border-line/70", qualifies && "bg-win/5")}>
                <td className="py-2.5 pl-4">
                  <span className={cn("num font-bold", qualifies ? "text-win" : "text-faint")}>
                    {r.rank}
                  </span>
                </td>
                <td className="py-2.5 pr-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {qualifies && <span className="w-1.5 h-1.5 rounded-full bg-win shrink-0" />}
                    <span className="font-medium text-fg truncate">{robot?.name ?? "—"}</span>
                    {robot?.code && (
                      <span className="num text-[0.64rem] text-faint shrink-0">{robot.code}</span>
                    )}
                    {robot?.team && (
                      <span className="text-[0.64rem] text-faint truncate hidden sm:inline">
                        {robot.team}
                      </span>
                    )}
                  </div>
                </td>
                <td className="text-center num text-muted">{r.played}</td>
                <td className="text-center num text-win/90">{r.won}</td>
                <td className="text-center num text-muted">{r.drawn}</td>
                <td className="text-center num text-muted">{r.lost}</td>
                <td
                  className={cn(
                    "text-center num",
                    r.diff > 0 ? "text-win/90" : r.diff < 0 ? "text-live/80" : "text-muted",
                  )}
                >
                  {r.diff > 0 ? `+${r.diff}` : r.diff}
                </td>
                <td className="text-center num font-bold text-fg pr-4">{r.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Match slot rendering ─────────────────────────────────────────────────────

function Slot({
  category,
  match,
  slot,
  align = "left",
  winner,
  big,
}: {
  category: Category;
  match: Match;
  slot: "a" | "b";
  align?: "left" | "right";
  winner: boolean;
  big?: boolean;
}) {
  const label = slotLabel(category, match, slot);
  const code = slotCode(category, match, slot);
  const resolved = Boolean(slot === "a" ? match.aId : match.bId);
  return (
    <div
      className={cn(
        "flex items-center gap-2 min-w-0",
        align === "right" && "flex-row-reverse text-right",
      )}
    >
      <div className="min-w-0">
        <div
          className={cn(
            "truncate font-semibold",
            big ? "text-2xl sm:text-3xl md:text-4xl" : "text-[0.95rem]",
            resolved ? (winner ? "text-fg" : "text-muted") : "text-faint italic",
          )}
        >
          {label}
        </div>
        {code && <div className={cn("num text-faint", big ? "text-sm" : "text-[0.62rem]")}>{code}</div>}
      </div>
      {winner && resolved && (
        <span className={cn("text-win shrink-0", big ? "text-xl" : "text-sm")} aria-label="qalib">
          <Check weight="bold" />
        </span>
      )}
    </div>
  );
}

function ScoreBox({ value, win, big }: { value: number | null; win: boolean; big?: boolean }) {
  return (
    <div
      className={cn(
        "num font-bold rounded-lg flex items-center justify-center border",
        big
          ? "text-4xl sm:text-5xl md:text-6xl w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24"
          : "text-lg w-9 h-9",
        value === null
          ? "text-faint border-line bg-surface"
          : win
            ? "text-win border-win/40 bg-win/10"
            : "text-fg border-line-strong bg-surface-3",
      )}
    >
      {value ?? "–"}
    </div>
  );
}

/** Compact match row for queues, group lists and admin. */
export function MatchRow({
  category,
  match,
  groupName,
}: {
  category: Category;
  match: Match;
  groupName?: string;
}) {
  const aWin = match.status === "finished" && match.winnerId === match.aId;
  const bWin = match.status === "finished" && match.winnerId === match.bId;
  return (
    <div
      className={cn(
        "panel px-3 py-2.5 flex items-center gap-3",
        match.status === "live" && "border-live/50 live-dot",
      )}
    >
      <div className="shrink-0 w-12 text-center">
        {groupName ? (
          <GroupBadge name={groupName} />
        ) : match.roundKey ? (
          <span className="chip">{ROUND_SHORT_AZ[match.roundKey]}</span>
        ) : null}
      </div>
      <div className="flex-1 min-w-0">
        <Slot category={category} match={match} slot="a" winner={aWin} />
        <div className="h-px bg-line my-1.5" />
        <Slot category={category} match={match} slot="b" winner={bWin} />
      </div>
      <div className="flex flex-col items-center gap-1 shrink-0">
        {match.status === "live" && <LiveTag />}
        <div className="flex items-center gap-1.5">
          <ScoreBox value={match.scoreA} win={aWin} />
          <span className="text-faint text-xs">:</span>
          <ScoreBox value={match.scoreB} win={bWin} />
        </div>
      </div>
    </div>
  );
}

/** Large featured match (the live bout on the monitor). */
export function MatchHero({ category, match }: { category: Category; match: Match }) {
  const aWin = match.status === "finished" && match.winnerId === match.aId;
  const bWin = match.status === "finished" && match.winnerId === match.bId;
  const title =
    match.stage === "group" ? "Qrup görüşü" : match.roundKey ? ROUND_AZ[match.roundKey] : "Pley-off";
  return (
    <div
      className={cn(
        "panel relative overflow-hidden p-5 sm:p-8 md:p-10",
        match.status === "live" && "border-live/50",
      )}
    >
      <div className="flex items-center justify-between mb-6 md:mb-8">
        <span className="chip">{title}</span>
        {match.status === "live" ? (
          <LiveTag />
        ) : match.status === "finished" ? (
          <span className="chip border-win/40 bg-win/10 !text-win">Bitdi</span>
        ) : (
          <span className="chip">Növbədə</span>
        )}
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6 md:gap-10">
        <Slot category={category} match={match} slot="a" winner={aWin} big />
        <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
          <ScoreBox value={match.scoreA} win={aWin} big />
          <span className="text-faint font-display text-xl md:text-2xl">:</span>
          <ScoreBox value={match.scoreB} win={bWin} big />
        </div>
        <Slot category={category} match={match} slot="b" align="right" winner={bWin} big />
      </div>
    </div>
  );
}

// ── Knockout bracket ─────────────────────────────────────────────────────────

const COLUMN_ORDER: RoundKey[] = ["R32", "R16", "QF", "SF", "F"];

export function BracketView({ category }: { category: Category }) {
  const ko = category.matches.filter((m) => m.stage === "ko");
  if (ko.length === 0) {
    return <p className="text-muted text-sm">Pley-off hələ başlamayıb.</p>;
  }
  const columns = COLUMN_ORDER.filter((key) => ko.some((m) => m.roundKey === key)).map((key) => ({
    key,
    matches: ko.filter((m) => m.roundKey === key).sort((a, b) => a.order - b.order),
  }));
  const third = ko.find((m) => m.roundKey === "3P");

  return (
    <div className="space-y-5">
      <div className="flex gap-4 sm:gap-6 overflow-x-auto pb-2">
        {columns.map((col) => (
          <div key={col.key} className="min-w-[220px] flex-1 flex flex-col">
            <div className="mb-3 flex justify-center">
              <RoundTag roundKey={col.key} />
            </div>
            <div className="flex-1 flex flex-col justify-around gap-3">
              {col.matches.map((m, i) => (
                <BracketMatch key={m.id} category={category} match={m} index={i} />
              ))}
            </div>
          </div>
        ))}
      </div>
      {third && (
        <div className="max-w-sm">
          <div className="mb-2">
            <RoundTag roundKey="3P" />
          </div>
          <BracketMatch category={category} match={third} index={0} />
        </div>
      )}
    </div>
  );
}

function BracketMatch({ category, match, index }: { category: Category; match: Match; index: number }) {
  const aWin = match.status === "finished" && match.winnerId === match.aId;
  const bWin = match.status === "finished" && match.winnerId === match.bId;
  const isFinal = match.roundKey === "F";
  return (
    <div
      className={cn(
        "panel p-2.5 fade-up",
        match.status === "live" && "border-live/50",
        isFinal && "border-gold/40",
      )}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <BracketSlot category={category} match={match} slot="a" win={aWin} score={match.scoreA} />
      <div className="h-px bg-line my-1.5" />
      <BracketSlot category={category} match={match} slot="b" win={bWin} score={match.scoreB} />
    </div>
  );
}

function BracketSlot({
  category,
  match,
  slot,
  win,
  score,
}: {
  category: Category;
  match: Match;
  slot: "a" | "b";
  win: boolean;
  score: number | null;
}) {
  const label = slotLabel(category, match, slot);
  const resolved = Boolean(slot === "a" ? match.aId : match.bId);
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          "truncate text-sm flex-1",
          resolved ? (win ? "text-fg font-semibold" : "text-muted") : "text-faint italic",
        )}
      >
        {label}
      </span>
      <span className={cn("num text-sm w-6 text-center shrink-0", win ? "text-win font-bold" : "text-faint")}>
        {score ?? "–"}
      </span>
    </div>
  );
}

// ── Podium ───────────────────────────────────────────────────────────────────

export function Podium({ category }: { category: Category }) {
  const champion = robotById(category, category.championId);
  const runnerUp = robotById(category, category.runnerUpId);
  const third = robotById(category, category.thirdPlaceId);
  if (!champion) return null;

  const places = [
    {
      rank: 1,
      label: "Çempion",
      robot: champion,
      color: "border-gold/50 bg-gold/10",
      text: "text-gold",
      bar: "bg-gold",
      height: "h-36 md:h-44",
      icon: Trophy,
    },
    {
      rank: 2,
      label: "II yer",
      robot: runnerUp,
      color: "border-silver/40 bg-silver/5",
      text: "text-silver",
      bar: "bg-silver",
      height: "h-24 md:h-32",
      icon: MedalMilitary,
    },
    {
      rank: 3,
      label: "III yer",
      robot: third,
      color: "border-bronze/40 bg-bronze/10",
      text: "text-bronze",
      bar: "bg-bronze",
      height: "h-20 md:h-28",
      icon: Medal,
    },
  ].filter((p) => p.robot);

  return (
    <div className="flex items-end justify-center gap-3 md:gap-5 pt-6">
      {places.map((p) => (
        <div key={p.label} className="flex flex-col items-center w-28 md:w-40">
          <div className={cn("panel w-full p-3 md:p-4 text-center mb-3", p.color)}>
            <p className={cn("text-xs font-bold uppercase tracking-wider", p.text)}>{p.label}</p>
            <p className="text-fg font-semibold mt-1 truncate">{p.robot!.name}</p>
            <p className="num text-xs text-faint">{p.robot!.code}</p>
          </div>
          <div
            className={cn(
              "w-full rounded-t-xl border-t border-x border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] flex items-center justify-center",
              p.bar,
              p.height,
            )}
          >
            <p.icon className={cn("w-6 h-6 md:w-8 md:h-8", p.rank === 1 ? "text-bg" : "text-bg/80")} weight="fill" />
          </div>
          <div className="text-2xl md:text-3xl font-display font-bold text-fg mt-2">{p.rank}</div>
        </div>
      ))}
    </div>
  );
}

// ── Small reusable icon helpers ──────────────────────────────────────────────

export function CloseIcon({ className }: { className?: string }) {
  return <X className={className} />;
}

export function WarningIcon({ className }: { className?: string }) {
  return <Warning className={className} />;
}

export function FullscreenIcon({ className }: { className?: string }) {
  return <CornersOut className={className} />;
}
