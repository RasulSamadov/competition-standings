// Shared display helpers (Azerbaijani labels + match/slot resolution).
import type { Category, CategoryStatus, Match, Robot, RoundKey } from "./types";

export const CATEGORY_STATUS_AZ: Record<CategoryStatus, string> = {
  registration: "Qeydiyyat",
  group_stage: "Qrup mərhələsi",
  knockout: "Pley-off",
  finished: "Bitdi",
};

export const ROUND_AZ: Record<RoundKey, string> = {
  R32: "1/16 final",
  R16: "1/8 final",
  QF: "Çərək final",
  SF: "Yarımfinal",
  F: "FİNAL",
  "3P": "3-cü yer oyunu",
};

export const ROUND_SHORT_AZ: Record<RoundKey, string> = {
  R32: "1/16",
  R16: "1/8",
  QF: "1/4",
  SF: "1/2",
  F: "Final",
  "3P": "3-cü yer",
};

export function robotById(category: Category, id: string | null): Robot | undefined {
  if (!id) return undefined;
  return category.robots.find((r) => r.id === id);
}

export function groupNameById(category: Category, id: string | null): string {
  if (!id) return "";
  return category.groups.find((g) => g.id === id)?.name ?? "";
}

/** Label for a match slot: robot name, the source placeholder, or a dash. */
export function slotLabel(category: Category, match: Match, slot: "a" | "b"): string {
  const id = slot === "a" ? match.aId : match.bId;
  const source = slot === "a" ? match.aSource : match.bSource;
  const robot = robotById(category, id);
  if (robot) return robot.name;
  if (source) return source;
  return "—";
}

export function slotCode(category: Category, match: Match, slot: "a" | "b"): string | null {
  const id = slot === "a" ? match.aId : match.bId;
  return robotById(category, id)?.code ?? null;
}

export function liveMatch(category: Category): Match | undefined {
  return category.matches.find((m) => m.status === "live");
}

/** Upcoming matches that have both participants resolved, in schedule order. */
export function upcomingMatches(category: Category, limit = 6): Match[] {
  return category.matches
    .filter((m) => m.status === "scheduled" && m.aId && m.bId)
    .sort((a, b) => stageRank(a) - stageRank(b) || a.order - b.order)
    .slice(0, limit);
}

function stageRank(m: Match): number {
  if (m.stage === "group") return 0;
  const order: Record<RoundKey, number> = { R32: 1, R16: 2, QF: 3, SF: 4, "3P": 5, F: 6 };
  return 10 + (m.roundKey ? order[m.roundKey] : 0);
}

export function matchTitle(match: Match): string {
  if (match.stage === "group") return "Qrup görüşü";
  return match.roundKey ? ROUND_AZ[match.roundKey] : "Pley-off";
}

export function finishedCount(category: Category, stage?: Match["stage"]): [number, number] {
  const ms = category.matches.filter((m) => (stage ? m.stage === stage : true));
  const real = ms.filter((m) => m.aId && m.bId);
  const done = real.filter((m) => m.status === "finished").length;
  return [done, real.length];
}

export function podiumPlaces(category: Category): {
  champion?: Robot;
  runnerUp?: Robot;
  third?: Robot;
} {
  return {
    champion: robotById(category, category.championId),
    runnerUp: robotById(category, category.runnerUpId),
    third: robotById(category, category.thirdPlaceId),
  };
}
