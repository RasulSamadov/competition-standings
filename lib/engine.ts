// Pure tournament engine: group draw, round-robin scheduling, standings,
// seeded knockout construction (same-group separation), and the action reducer.
//
// Everything here is deterministic given its inputs except for id/code minting
// and the group-draw shuffle, which use crypto. The reducer never mutates its
// input — it returns a new state — so the API layer can read-modify-write safely.

import {
  Category,
  CategoryConfig,
  DEFAULT_CONFIG,
  Group,
  Match,
  Robot,
  RoundKey,
  StandingRow,
  TournamentState,
} from "./types";
import { generateNumericCode, newId } from "./codes";

// ──────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────

const clone = <T>(v: T): T => structuredClone(v);

function touch(state: TournamentState): TournamentState {
  state.version += 1;
  state.updatedAt = new Date().toISOString();
  return state;
}

/** Fisher–Yates shuffle using crypto randomness. */
function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const r = new Uint32Array(1);
    globalThis.crypto.getRandomValues(r);
    const j = r[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const nextPow2 = (n: number): number => {
  let p = 1;
  while (p < n) p *= 2;
  return Math.max(p, 1);
};

const groupLetter = (i: number): string => String.fromCharCode(65 + i); // A, B, C...

function roundKeyForMatchCount(matchCount: number): RoundKey {
  const teams = matchCount * 2;
  if (teams <= 2) return "F";
  if (teams <= 4) return "SF";
  if (teams <= 8) return "QF";
  if (teams <= 16) return "R16";
  return "R32";
}

/** Standard single-elimination seed order: positions hold seed numbers 1..n. */
function standardSeedOrder(n: number): number[] {
  let seeds = [1, 2];
  let size = 2;
  while (size < n) {
    const next: number[] = [];
    const sum = size * 2 + 1;
    for (const s of seeds) {
      next.push(s);
      next.push(sum - s);
    }
    seeds = next;
    size *= 2;
  }
  return seeds;
}

// ──────────────────────────────────────────────────────────────────────────
// Selectors
// ──────────────────────────────────────────────────────────────────────────

export function getCategory(state: TournamentState, id: string): Category | undefined {
  return state.categories.find((c) => c.id === id);
}

export function getRobot(category: Category, id: string | null): Robot | undefined {
  if (!id) return undefined;
  return category.robots.find((r) => r.id === id);
}

/** Compute the live standings table for one group. */
export function computeStandings(category: Category, group: Group): StandingRow[] {
  const cfg = category.config;
  const rows = new Map<string, StandingRow>();
  for (const id of group.robotIds) {
    rows.set(id, {
      robotId: id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      scoreFor: 0,
      scoreAgainst: 0,
      diff: 0,
      points: 0,
      rank: 0,
    });
  }

  const matches = category.matches.filter(
    (m) =>
      m.stage === "group" &&
      m.groupId === group.id &&
      m.status === "finished" &&
      m.aId &&
      m.bId &&
      m.scoreA != null &&
      m.scoreB != null,
  );

  for (const m of matches) {
    const a = rows.get(m.aId!);
    const b = rows.get(m.bId!);
    if (!a || !b) continue;
    const sa = m.scoreA!;
    const sb = m.scoreB!;
    a.played++;
    b.played++;
    a.scoreFor += sa;
    a.scoreAgainst += sb;
    b.scoreFor += sb;
    b.scoreAgainst += sa;
    if (sa > sb) {
      a.won++;
      b.lost++;
      a.points += cfg.winPoints;
      b.points += cfg.lossPoints;
    } else if (sa < sb) {
      b.won++;
      a.lost++;
      b.points += cfg.winPoints;
      a.points += cfg.lossPoints;
    } else {
      a.drawn++;
      b.drawn++;
      a.points += cfg.drawPoints;
      b.points += cfg.drawPoints;
    }
  }

  const name = (id: string) => getRobot(category, id)?.name ?? "";
  const arr = [...rows.values()];
  arr.forEach((r) => (r.diff = r.scoreFor - r.scoreAgainst));
  arr.sort(
    (x, y) =>
      y.points - x.points ||
      y.diff - x.diff ||
      y.scoreFor - x.scoreFor ||
      y.won - x.won ||
      name(x.robotId).localeCompare(name(y.robotId)),
  );
  arr.forEach((r, i) => (r.rank = i + 1));
  return arr;
}

// ──────────────────────────────────────────────────────────────────────────
// Group draw + round-robin scheduling
// ──────────────────────────────────────────────────────────────────────────

function makeMatch(
  categoryId: string,
  stage: Match["stage"],
  groupId: string | null,
  roundKey: RoundKey | null,
  order: number,
  aId: string | null,
  bId: string | null,
  aSource: string | null = null,
  bSource: string | null = null,
): Match {
  return {
    id: newId("mt"),
    categoryId,
    stage,
    groupId,
    roundKey,
    order,
    aId,
    bId,
    aSource,
    bSource,
    scoreA: null,
    scoreB: null,
    status: "scheduled",
    winnerId: null,
    feedsMatchId: null,
    feedsSlot: null,
    feedsLoseMatchId: null,
    feedsLoseSlot: null,
  };
}

/** Round-robin (circle method) match list for one group. */
function roundRobinMatches(category: Category, group: Group, startOrder: number): Match[] {
  const ids: (string | null)[] = group.robotIds.slice();
  if (ids.length % 2 === 1) ids.push(null); // bye marker
  const n = ids.length;
  const half = n / 2;
  const arr = ids.slice();
  const out: Match[] = [];
  let order = startOrder;

  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < half; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      if (a != null && b != null) {
        out.push(makeMatch(category.id, "group", group.id, null, order++, a, b));
      }
    }
    // rotate, keeping the first element fixed
    const fixed = arr[0];
    const rest = arr.slice(1);
    rest.unshift(rest.pop()!);
    arr.splice(0, arr.length, fixed, ...rest);
  }
  return out;
}

/** Normalized organization key used for separation; empty team = unconstrained. */
function orgKeyOf(robot: Robot): string | null {
  const t = robot.team.trim().toLowerCase();
  return t ? t : null;
}

/**
 * Draw groups from the registered robots and generate the round-robin schedule.
 *
 * FIFA-pot style organization separation: robots are bucketed by their `team`
 * (organization), the largest organizations are placed first, and each robot
 * goes to the emptiest group with the fewest robots from its organization.
 * Same-org robots only share a group when an organization has more robots
 * than there are groups. Group sizes always stay within 1 of each other.
 */
export function drawGroups(category: Category): void {
  const n = category.robots.length;
  const size = Math.max(2, category.config.groupSize);
  const numGroups = Math.max(1, Math.ceil(n / size));

  const groups: Group[] = [];
  for (let g = 0; g < numGroups; g++) {
    groups.push({ id: newId("grp"), name: groupLetter(g), robotIds: [] });
  }

  // Bucket robots by organization; robots without a team are free agents.
  const byOrg = new Map<string, Robot[]>();
  const freeAgents: Robot[][] = [];
  for (const robot of shuffle(category.robots)) {
    const key = orgKeyOf(robot);
    if (!key) {
      freeAgents.push([robot]);
      continue;
    }
    const bucket = byOrg.get(key);
    if (bucket) bucket.push(robot);
    else byOrg.set(key, [robot]);
  }
  // Largest organizations first; equal-sized buckets in random order.
  const buckets = shuffle([...byOrg.values(), ...freeAgents]).sort(
    (a, b) => b.length - a.length,
  );

  // Level fill: only the currently smallest groups are eligible, which keeps
  // group sizes within 1 of each other; among them prefer the group with the
  // fewest robots of the same organization (random tie-break via shuffle).
  const orgCounts = groups.map(() => new Map<string, number>());
  for (const bucket of buckets) {
    for (const robot of bucket) {
      const key = orgKeyOf(robot);
      const minSize = Math.min(...groups.map((g) => g.robotIds.length));
      let best = -1;
      let bestCollisions = Infinity;
      for (const gi of shuffle(groups.map((_, i) => i))) {
        if (groups[gi].robotIds.length !== minSize) continue;
        const collisions = key ? (orgCounts[gi].get(key) ?? 0) : 0;
        if (collisions < bestCollisions) {
          bestCollisions = collisions;
          best = gi;
        }
      }
      groups[best].robotIds.push(robot.id);
      robot.groupId = groups[best].id;
      if (key) orgCounts[best].set(key, (orgCounts[best].get(key) ?? 0) + 1);
    }
  }

  category.groups = groups;
  let order = 0;
  const matches: Match[] = [];
  for (const group of groups) {
    const ms = roundRobinMatches(category, group, order);
    order += ms.length;
    matches.push(...ms);
  }
  category.matches = matches;
  category.status = "group_stage";
  category.championId = null;
  category.runnerUpId = null;
  category.thirdPlaceId = null;
}

// ──────────────────────────────────────────────────────────────────────────
// Knockout construction
// ──────────────────────────────────────────────────────────────────────────

interface Entrant {
  robotId: string | null;
  /** Display label for the source, e.g. "A1", or "—" for a bye. */
  label: string;
}

interface Qualifier {
  robotId: string;
  groupIndex: number;
  rankInGroup: number;
  points: number;
  diff: number;
  scoreFor: number;
  label: string;
}

const BYE: Entrant = { robotId: null, label: "—" };

/** Collect qualifiers per rank across groups. */
function collectQualifiers(category: Category): Qualifier[][] {
  const adv = category.config.advancePerGroup;
  const byRank: Qualifier[][] = Array.from({ length: adv }, () => []);
  category.groups.forEach((group, gi) => {
    const standings = computeStandings(category, group);
    for (let r = 0; r < adv; r++) {
      const row = standings[r];
      if (!row) continue;
      byRank[r].push({
        robotId: row.robotId,
        groupIndex: gi,
        rankInGroup: r + 1,
        points: row.points,
        diff: row.diff,
        scoreFor: row.scoreFor,
        label: `${group.name}${r + 1}`,
      });
    }
  });
  return byRank;
}

/**
 * Build the first-round pairs as a RANDOM draw (football / Champions-League
 * style) that still keeps same-group qualifiers maximally apart: a group's two
 * qualifiers always land in opposite bracket halves, so they can only meet in
 * the final. (Their semifinal losers may meet in the 3rd-place match.)
 *
 * The first half of the returned pairs is the TOP bracket half, the second the
 * BOTTOM half — so recursive winner-vs-winner pairing keeps the halves intact.
 *
 * One raw draw attempt; `seedPairs` below redraws and keeps the attempt with
 * the best same-organization separation.
 */
function seedPairsOnce(category: Category): [Entrant, Entrant][] {
  const adv = category.config.advancePerGroup;
  const byRank = collectQualifiers(category);
  const numGroups = category.groups.length;
  const toEntrant = (q: Qualifier): Entrant => ({ robotId: q.robotId, label: q.label });

  // adv == 1 → fully random single-elimination of the group winners.
  if (adv === 1) {
    return seededPairsFromRanked(shuffle(byRank[0]).map(toEntrant));
  }

  // adv == 2, even group count → random draw WITH guaranteed separation.
  if (adv === 2 && numGroups % 2 === 0 && numGroups >= 2) {
    const winners = byRank[0];
    const runners = byRank[1];
    const wByGroup = new Map(winners.map((q) => [q.groupIndex, q]));
    const rByGroup = new Map(runners.map((q) => [q.groupIndex, q]));

    // Randomly pick which groups send their WINNER to the top half (their
    // runner then goes to the bottom) — balanced so the halves stay equal.
    const order = shuffle(Array.from({ length: numGroups }, (_, i) => i));
    const winnerTop = new Set(order.slice(0, numGroups / 2));

    const topWinners: Entrant[] = [];
    const topRunners: Entrant[] = [];
    const botWinners: Entrant[] = [];
    const botRunners: Entrant[] = [];
    for (let g = 0; g < numGroups; g++) {
      const w = wByGroup.get(g);
      const r = rByGroup.get(g);
      if (winnerTop.has(g)) {
        if (w) topWinners.push(toEntrant(w));
        if (r) botRunners.push(toEntrant(r));
      } else {
        if (w) botWinners.push(toEntrant(w));
        if (r) topRunners.push(toEntrant(r));
      }
    }

    const P = nextPow2(winners.length + runners.length);
    const perHalf = P / 2;
    // Shuffle each pot, mirror-pair (winner vs runner, byes to the top seeds),
    // then shuffle the slot order within each half (separation is unaffected).
    const topList = padHalf(shuffle(topWinners), shuffle(topRunners), perHalf);
    const botList = padHalf(shuffle(botWinners), shuffle(botRunners), perHalf);
    return [...shuffle(mirrorPairs(topList)), ...shuffle(mirrorPairs(botList))];
  }

  // Fallback (adv >= 3 or odd group count): fully random bracket, best-effort.
  const all: Qualifier[] = [];
  for (let r = 0; r < adv; r++) all.push(...byRank[r]);
  return seededPairsFromRanked(shuffle(all).map(toEntrant));
}

/** Round (1-based) at which two bracket slots would meet; log2(P) = the final. */
function meetRound(a: number, b: number): number {
  let r = 0;
  while (a !== b) {
    a >>= 1;
    b >>= 1;
    r++;
  }
  return r;
}

/**
 * Penalty for same-organization entrants meeting early: a first-round meeting
 * costs P/2, the final costs 1. Lower is better; 0 means no shared orgs.
 */
function orgSeparationPenalty(category: Category, pairs: [Entrant, Entrant][]): number {
  const slots = pairs.flat().map((e) => e.robotId);
  const orgs = slots.map((id) => {
    const robot = getRobot(category, id ?? null);
    return robot ? orgKeyOf(robot) : null;
  });
  const P = slots.length;
  let penalty = 0;
  for (let i = 0; i < P; i++) {
    if (!orgs[i]) continue;
    for (let j = i + 1; j < P; j++) {
      if (orgs[j] === orgs[i]) penalty += P >> meetRound(i, j);
    }
  }
  return penalty;
}

/**
 * FIFA-style draw: redraw up to 64 times and keep the attempt where robots
 * from the same organization sit maximally far apart in the bracket (they
 * meet as late as possible — ideally only in the final). Every attempt
 * already preserves the same-group separation guarantee.
 */
function seedPairs(category: Category): [Entrant, Entrant][] {
  let best: [Entrant, Entrant][] = [];
  let bestPenalty = Infinity;
  for (let i = 0; i < 64 && bestPenalty > 0; i++) {
    const pairs = seedPairsOnce(category);
    const penalty = orgSeparationPenalty(category, pairs);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      best = pairs;
    }
  }
  return best;
}

/**
 * Build a half: winners first, runners next, byes last. Mirror-pairing then
 * gives byes to the strongest winners (front), and never pairs two byes for
 * realistic group counts (2/4/6/8 groups, 2 advancing).
 */
function padHalf(winners: Entrant[], runners: Entrant[], perHalf: number): Entrant[] {
  const filled = winners.length + runners.length;
  const byes = Math.max(0, perHalf - filled);
  return [...winners, ...runners, ...Array.from({ length: byes }, () => BYE)];
}

/** Mirror-pair a half list: (H[0],H[last]), (H[1],H[last-1])... */
function mirrorPairs(half: Entrant[]): [Entrant, Entrant][] {
  const pairs: [Entrant, Entrant][] = [];
  for (let i = 0; i < half.length / 2; i++) {
    pairs.push([half[i], half[half.length - 1 - i]]);
  }
  return pairs;
}

/** Place ranked entrants into standard seed positions, padding with byes. */
function seededPairsFromRanked(ranked: Entrant[]): [Entrant, Entrant][] {
  const P = nextPow2(ranked.length);
  const order = standardSeedOrder(P); // seed numbers, 1-based, in position order
  const slots: Entrant[] = order.map((seed) => ranked[seed - 1] ?? BYE);
  const pairs: [Entrant, Entrant][] = [];
  for (let i = 0; i < slots.length; i += 2) {
    pairs.push([slots[i], slots[i + 1]]);
  }
  return pairs;
}

/** Build the full knockout match graph from first-round pairs. */
function buildBracketMatches(category: Category, pairs: [Entrant, Entrant][]): Match[] {
  const all: Match[] = [];
  let order = 0;

  // Round 0
  const firstKey = roundKeyForMatchCount(pairs.length);
  let prevRound: Match[] = pairs.map(([a, b]) =>
    makeMatch(
      category.id,
      "ko",
      null,
      firstKey,
      order++,
      a.robotId,
      b.robotId,
      a.robotId ? null : a.label,
      b.robotId ? null : b.label,
    ),
  );
  all.push(...prevRound);

  // Subsequent rounds until the final (1 match).
  while (prevRound.length > 1) {
    const count = prevRound.length / 2;
    const key = roundKeyForMatchCount(count);
    const prevKey = prevRound[0].roundKey!;
    const round: Match[] = [];
    for (let i = 0; i < count; i++) {
      const m = makeMatch(
        category.id,
        "ko",
        null,
        key,
        order++,
        null,
        null,
        `${prevKey}${i * 2 + 1} qalibi`,
        `${prevKey}${i * 2 + 2} qalibi`,
      );
      round.push(m);
      prevRound[i * 2].feedsMatchId = m.id;
      prevRound[i * 2].feedsSlot = "a";
      prevRound[i * 2 + 1].feedsMatchId = m.id;
      prevRound[i * 2 + 1].feedsSlot = "b";
    }
    all.push(...round);
    prevRound = round;
  }

  // Third-place playoff fed by the two semifinal losers (if a SF round exists).
  const semis = all.filter((m) => m.roundKey === "SF");
  if (semis.length === 2) {
    const third = makeMatch(
      category.id,
      "ko",
      null,
      "3P",
      order++,
      null,
      null,
      "SF1 məğlubu",
      "SF2 məğlubu",
    );
    semis[0].feedsLoseMatchId = third.id;
    semis[0].feedsLoseSlot = "a";
    semis[1].feedsLoseMatchId = third.id;
    semis[1].feedsLoseSlot = "b";
    all.push(third);
  }

  resolveByes(all);
  return all;
}

/** Auto-finish first-round matches that contain a bye and propagate the winner. */
function resolveByes(matches: Match[]): void {
  const byId = new Map(matches.map((m) => [m.id, m]));
  for (const m of matches) {
    if (m.status !== "scheduled") continue;
    const aBye = m.aId === null && m.aSource === "—";
    const bBye = m.bId === null && m.bSource === "—";
    if (aBye && bBye) continue; // pathological; leave for manual handling
    const winner = aBye ? m.bId : bBye ? m.aId : null;
    if (winner === null) continue;
    m.status = "finished";
    m.winnerId = winner;
    m.scoreA = null;
    m.scoreB = null;
    if (m.feedsMatchId) {
      const target = byId.get(m.feedsMatchId);
      if (target) {
        if (m.feedsSlot === "a") {
          target.aId = winner;
          target.aSource = null;
        } else {
          target.bId = winner;
          target.bSource = null;
        }
      }
    }
  }
}

/** Returns true when this category has a guaranteed same-group separation. */
export function hasSeparationGuarantee(category: Category): boolean {
  const adv = category.config.advancePerGroup;
  const g = category.groups.length;
  return adv === 1 || (adv === 2 && g >= 2 && g % 2 === 0);
}

// ──────────────────────────────────────────────────────────────────────────
// Knockout progression
// ──────────────────────────────────────────────────────────────────────────

function propagateKnockout(category: Category, match: Match): void {
  const byId = new Map(category.matches.map((m) => [m.id, m]));
  const loserId =
    match.winnerId && match.aId && match.bId
      ? match.winnerId === match.aId
        ? match.bId
        : match.aId
      : null;

  if (match.feedsMatchId && match.winnerId) {
    const t = byId.get(match.feedsMatchId);
    if (t) {
      if (match.feedsSlot === "a") {
        t.aId = match.winnerId;
        t.aSource = null;
      } else {
        t.bId = match.winnerId;
        t.bSource = null;
      }
    }
  }
  if (match.feedsLoseMatchId && loserId) {
    const t = byId.get(match.feedsLoseMatchId);
    if (t) {
      if (match.feedsLoseSlot === "a") {
        t.aId = loserId;
        t.aSource = null;
      } else {
        t.bId = loserId;
        t.bSource = null;
      }
    }
  }

  // Update podium + finished status.
  const final = category.matches.find((m) => m.roundKey === "F");
  const third = category.matches.find((m) => m.roundKey === "3P");
  if (final?.status === "finished" && final.winnerId) {
    category.championId = final.winnerId;
    category.runnerUpId = final.winnerId === final.aId ? final.bId : final.aId;
  }
  if (third?.status === "finished" && third.winnerId) {
    category.thirdPlaceId = third.winnerId;
  }
  const finalDone = final?.status === "finished";
  const thirdDone = !third || third.status === "finished";
  if (finalDone && thirdDone) {
    category.status = "finished";
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Reducer
// ──────────────────────────────────────────────────────────────────────────

export type Action =
  | { type: "SET_EVENT_NAME"; eventName: string }
  | { type: "CREATE_CATEGORY"; name: string; config?: Partial<CategoryConfig> }
  | { type: "UPDATE_CATEGORY"; categoryId: string; name?: string; config?: Partial<CategoryConfig> }
  | { type: "DELETE_CATEGORY"; categoryId: string }
  | { type: "REGISTER_ROBOT"; categoryId: string; name: string; team: string }
  | { type: "REMOVE_ROBOT"; categoryId: string; robotId: string }
  | { type: "DRAW_GROUPS"; categoryId: string }
  | { type: "RESET_CATEGORY"; categoryId: string }
  | { type: "SET_MATCH_LIVE"; categoryId: string; matchId: string }
  | { type: "CLEAR_LIVE"; categoryId: string }
  | { type: "SET_SCORE"; categoryId: string; matchId: string; scoreA: number; scoreB: number }
  | { type: "REOPEN_MATCH"; categoryId: string; matchId: string }
  | { type: "START_KNOCKOUT"; categoryId: string };

export class EngineError extends Error {}

function emptyCategory(name: string, config?: Partial<CategoryConfig>): Category {
  return {
    id: newId("cat"),
    name: name.trim(),
    status: "registration",
    config: { ...DEFAULT_CONFIG, ...config },
    robots: [],
    groups: [],
    matches: [],
    championId: null,
    runnerUpId: null,
    thirdPlaceId: null,
    createdAt: new Date().toISOString(),
  };
}

export function initialState(): TournamentState {
  return {
    version: 0,
    updatedAt: new Date().toISOString(),
    eventName: "Robot Sumo Çempionatı",
    categories: [emptyCategory("Mini Sumo"), emptyCategory("Lego Sumo")],
  };
}

export function applyAction(prev: TournamentState, action: Action): TournamentState {
  const state = clone(prev);

  const requireCategory = (id: string): Category => {
    const c = getCategory(state, id);
    if (!c) throw new EngineError("Kateqoriya tapılmadı.");
    return c;
  };

  switch (action.type) {
    case "SET_EVENT_NAME": {
      const name = action.eventName.trim();
      if (!name) throw new EngineError("Tədbir adı boş ola bilməz.");
      state.eventName = name;
      break;
    }

    case "CREATE_CATEGORY": {
      const name = action.name.trim();
      if (!name) throw new EngineError("Kateqoriya adı boş ola bilməz.");
      if (state.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        throw new EngineError("Bu adda kateqoriya artıq mövcuddur.");
      }
      state.categories.push(emptyCategory(name, action.config));
      break;
    }

    case "UPDATE_CATEGORY": {
      const c = requireCategory(action.categoryId);
      if (action.name !== undefined) {
        const name = action.name.trim();
        if (!name) throw new EngineError("Kateqoriya adı boş ola bilməz.");
        c.name = name;
      }
      if (action.config) {
        if (c.status !== "registration") {
          throw new EngineError("Tənzimləmələr yalnız qeydiyyat mərhələsində dəyişdirilə bilər.");
        }
        c.config = { ...c.config, ...action.config };
      }
      break;
    }

    case "DELETE_CATEGORY": {
      requireCategory(action.categoryId);
      state.categories = state.categories.filter((c) => c.id !== action.categoryId);
      break;
    }

    case "REGISTER_ROBOT": {
      const c = requireCategory(action.categoryId);
      if (c.status !== "registration") {
        throw new EngineError("Qeydiyyat bu kateqoriya üçün bağlıdır.");
      }
      const name = action.name.trim();
      const team = action.team.trim();
      if (!name) throw new EngineError("Robotun adı boş ola bilməz.");
      const existing = new Set(c.robots.map((r) => r.code));
      const robot: Robot = {
        id: newId("rbt"),
        code: generateNumericCode(existing),
        name,
        team,
        groupId: null,
        registeredAt: new Date().toISOString(),
      };
      c.robots.push(robot);
      break;
    }

    case "REMOVE_ROBOT": {
      const c = requireCategory(action.categoryId);
      if (c.status !== "registration") {
        throw new EngineError("Robotlar yalnız qeydiyyat mərhələsində silinə bilər.");
      }
      c.robots = c.robots.filter((r) => r.id !== action.robotId);
      break;
    }

    case "DRAW_GROUPS": {
      const c = requireCategory(action.categoryId);
      if (c.status !== "registration") {
        throw new EngineError("Püşkatma yalnız qeydiyyat mərhələsindən sonra mümkündür.");
      }
      if (c.robots.length < 2) {
        throw new EngineError("Püşk üçün ən azı 2 robot lazımdır.");
      }
      drawGroups(c);
      break;
    }

    case "RESET_CATEGORY": {
      const c = requireCategory(action.categoryId);
      c.status = "registration";
      c.groups = [];
      c.matches = [];
      c.championId = null;
      c.runnerUpId = null;
      c.thirdPlaceId = null;
      c.robots.forEach((r) => (r.groupId = null));
      break;
    }

    case "SET_MATCH_LIVE": {
      const c = requireCategory(action.categoryId);
      const m = c.matches.find((x) => x.id === action.matchId);
      if (!m) throw new EngineError("Görüş tapılmadı.");
      if (m.status === "finished") throw new EngineError("Bitmiş görüş canlı edilə bilməz.");
      if (!m.aId || !m.bId) throw new EngineError("Görüşün hər iki iştirakçısı müəyyən deyil.");
      c.matches.forEach((x) => {
        if (x.status === "live") x.status = "scheduled";
      });
      m.status = "live";
      break;
    }

    case "CLEAR_LIVE": {
      const c = requireCategory(action.categoryId);
      c.matches.forEach((x) => {
        if (x.status === "live") x.status = "scheduled";
      });
      break;
    }

    case "SET_SCORE": {
      const c = requireCategory(action.categoryId);
      const m = c.matches.find((x) => x.id === action.matchId);
      if (!m) throw new EngineError("Görüş tapılmadı.");
      if (!m.aId || !m.bId) throw new EngineError("Görüşün iştirakçıları hələ müəyyən deyil.");
      const { scoreA, scoreB } = action;
      if (!Number.isInteger(scoreA) || !Number.isInteger(scoreB) || scoreA < 0 || scoreB < 0) {
        throw new EngineError("Hesab düzgün deyil.");
      }
      if (m.stage === "ko" && scoreA === scoreB) {
        throw new EngineError("Pley-off görüşü heç-heçə bitə bilməz.");
      }
      m.scoreA = scoreA;
      m.scoreB = scoreB;
      m.status = "finished";
      m.winnerId = scoreA === scoreB ? null : scoreA > scoreB ? m.aId : m.bId;
      if (m.stage === "ko") propagateKnockout(c, m);
      break;
    }

    case "REOPEN_MATCH": {
      const c = requireCategory(action.categoryId);
      const m = c.matches.find((x) => x.id === action.matchId);
      if (!m) throw new EngineError("Görüş tapılmadı.");
      if (m.stage === "ko") {
        throw new EngineError(
          "Pley-off görüşünü təkrar açmaq bracket-i poza bilər. Kateqoriyanı sıfırlayın.",
        );
      }
      m.status = "scheduled";
      m.scoreA = null;
      m.scoreB = null;
      m.winnerId = null;
      break;
    }

    case "START_KNOCKOUT": {
      const c = requireCategory(action.categoryId);
      if (c.status !== "group_stage") {
        throw new EngineError("Pley-off yalnız qrup mərhələsindən sonra başlaya bilər.");
      }
      const groupMatches = c.matches.filter((m) => m.stage === "group");
      if (groupMatches.some((m) => m.status !== "finished")) {
        throw new EngineError("Bütün qrup görüşləri bitməlidir.");
      }
      const pairs = seedPairs(c);
      if (pairs.length === 0) throw new EngineError("Pley-off üçün kifayət qədər iştirakçı yoxdur.");
      const ko = buildBracketMatches(c, pairs);
      c.matches = [...groupMatches, ...ko];
      c.status = "knockout";
      // A degenerate bracket (single auto-finished match) may already be done.
      const final = c.matches.find((m) => m.roundKey === "F");
      if (final) propagateKnockout(c, final);
      break;
    }

    default: {
      const _exhaustive: never = action;
      throw new EngineError(`Naməlum əməliyyat: ${JSON.stringify(_exhaustive)}`);
    }
  }

  return touch(state);
}
