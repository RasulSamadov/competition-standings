import { describe, it, expect } from "vitest";
import {
  applyAction,
  computeStandings,
  getCategory,
  hasSeparationGuarantee,
  initialState,
} from "./engine";
import type { TournamentState } from "./types";

function freshCategory(name: string, groupSize: number, advancePerGroup: number) {
  let state = initialState();
  state = applyAction(state, { type: "CREATE_CATEGORY", name, config: { groupSize, advancePerGroup } });
  const cat = state.categories.find((c) => c.name === name)!;
  return { state, categoryId: cat.id };
}

function registerMany(state: TournamentState, categoryId: string, count: number) {
  for (let i = 0; i < count; i++) {
    state = applyAction(state, {
      type: "REGISTER_ROBOT",
      categoryId,
      name: `Robot ${String.fromCharCode(65 + (i % 26))}${i}`,
      team: `Komanda ${i}`,
    });
  }
  return state;
}

function registerTeams(state: TournamentState, categoryId: string, teams: string[]) {
  teams.forEach((team, i) => {
    state = applyAction(state, {
      type: "REGISTER_ROBOT",
      categoryId,
      name: `Robot ${String.fromCharCode(65 + (i % 26))}${i}`,
      team,
    });
  });
  return state;
}

/** Finish every group match, letting slot A always win 2-0. */
function playGroupStage(state: TournamentState, categoryId: string): TournamentState {
  let guard = 0;
  while (true) {
    const cat = getCategory(state, categoryId)!;
    const next = cat.matches.find((m) => m.stage === "group" && m.status !== "finished");
    if (!next) break;
    state = applyAction(state, {
      type: "SET_SCORE",
      categoryId,
      matchId: next.id,
      scoreA: 2,
      scoreB: 0,
    });
    if (++guard > 1000) throw new Error("group stage loop guard tripped");
  }
  return state;
}

describe("registration", () => {
  it("mints a unique code per robot and blocks once the draw happened", () => {
    let { state } = freshCategory("Mini Sumo X", 4, 2);
    const { categoryId } = freshCategory("Mini Sumo X", 4, 2);
    // rebuild on a single state
    const setup = freshCategory("Mini Sumo X", 4, 2);
    state = registerMany(setup.state, setup.categoryId, 8);
    const cat = getCategory(state, setup.categoryId)!;
    expect(cat.robots).toHaveLength(8);
    const codes = new Set(cat.robots.map((r) => r.code));
    expect(codes.size).toBe(8);
    for (const r of cat.robots) expect(r.code).toMatch(/^\d{3}$/);

    state = applyAction(state, { type: "DRAW_GROUPS", categoryId: setup.categoryId });
    expect(() =>
      applyAction(state, {
        type: "REGISTER_ROBOT",
        categoryId: setup.categoryId,
        name: "Late",
        team: "",
      }),
    ).toThrow();
    void categoryId;
  });
});

describe("group draw + round robin", () => {
  it("splits 8 robots into 2 groups of 4 with 12 round-robin matches", () => {
    const init = freshCategory("Cat8", 4, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerMany(state, categoryId, 8);
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    const cat = getCategory(state, categoryId)!;
    expect(cat.status).toBe("group_stage");
    expect(cat.groups).toHaveLength(2);
    expect(cat.groups.every((g) => g.robotIds.length === 4)).toBe(true);
    const groupMatches = cat.matches.filter((m) => m.stage === "group");
    expect(groupMatches).toHaveLength(12); // 2 * C(4,2)
    for (const g of cat.groups) {
      const seen = new Set<string>();
      const ms = groupMatches.filter((m) => m.groupId === g.id);
      expect(ms).toHaveLength(6);
      for (const m of ms) seen.add([m.aId, m.bId].sort().join("|"));
      expect(seen.size).toBe(6);
    }
  });

  it("handles an odd group size (5) with 10 matches and no byes recorded", () => {
    const init = freshCategory("Cat5", 5, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerMany(state, categoryId, 5);
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    const cat = getCategory(state, categoryId)!;
    const ms = cat.matches.filter((m) => m.stage === "group");
    expect(ms).toHaveLength(10); // C(5,2)
    expect(ms.every((m) => m.aId && m.bId)).toBe(true);
  });
});

describe("group draw — organization separation", () => {
  it("never puts two same-org robots in one group when orgs fit the group count", () => {
    for (let iter = 0; iter < 10; iter++) {
      const init = freshCategory(`Org${iter}`, 4, 2);
      const { categoryId } = init;
      let state = init.state;
      state = registerTeams(state, categoryId, [
        "Alpha", "Alpha", "Beta", "Beta", "Gamma", "Gamma", "Delta", "Delta",
      ]);
      state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
      const cat = getCategory(state, categoryId)!;
      expect(cat.groups).toHaveLength(2);
      for (const g of cat.groups) {
        const teams = g.robotIds.map(
          (id) => cat.robots.find((r) => r.id === id)!.team.trim().toLowerCase(),
        );
        expect(new Set(teams).size).toBe(teams.length);
      }
    }
  });

  it("spreads an oversized org evenly and keeps groups balanced", () => {
    const init = freshCategory("BigOrg", 4, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerTeams(state, categoryId, Array.from({ length: 8 }, () => "Mega"));
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    const cat = getCategory(state, categoryId)!;
    expect(cat.groups).toHaveLength(2);
    expect(cat.groups.every((g) => g.robotIds.length === 4)).toBe(true);
  });

  it("treats empty team as unconstrained and keeps groups balanced", () => {
    const init = freshCategory("NoTeam", 4, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerTeams(state, categoryId, Array.from({ length: 8 }, () => ""));
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    const cat = getCategory(state, categoryId)!;
    expect(cat.groups).toHaveLength(2);
    expect(cat.groups.every((g) => g.robotIds.length === 4)).toBe(true);
  });
});

describe("standings", () => {
  it("orders by points then score difference", () => {
    const init = freshCategory("Standings", 4, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerMany(state, categoryId, 4);
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    state = playGroupStage(state, categoryId);
    const cat = getCategory(state, categoryId)!;
    const rows = computeStandings(cat, cat.groups[0]);
    expect(rows[0].rank).toBe(1);
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1];
      const b = rows[i];
      expect(a.points > b.points || (a.points === b.points && a.diff >= b.diff)).toBe(true);
    }
  });
});

describe("knockout — same-group separation", () => {
  it("2 groups / top-2 → semifinals keep group-mates apart (meet only in final)", () => {
    const init = freshCategory("KO2", 4, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerMany(state, categoryId, 8);
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    state = playGroupStage(state, categoryId);
    const cat0 = getCategory(state, categoryId)!;
    expect(hasSeparationGuarantee(cat0)).toBe(true);

    state = applyAction(state, { type: "START_KNOCKOUT", categoryId });
    const cat = getCategory(state, categoryId)!;
    expect(cat.status).toBe("knockout");

    const semis = cat.matches.filter((m) => m.roundKey === "SF");
    expect(semis).toHaveLength(2);
    expect(cat.matches.some((m) => m.roundKey === "F")).toBe(true);
    expect(cat.matches.some((m) => m.roundKey === "3P")).toBe(true);

    for (const g of cat.groups) {
      const quals = computeStandings(cat, g).slice(0, 2).map((r) => r.robotId);
      const semiOf = (id: string) => semis.findIndex((m) => m.aId === id || m.bId === id);
      const s0 = semiOf(quals[0]);
      const s1 = semiOf(quals[1]);
      expect(s0).toBeGreaterThanOrEqual(0);
      expect(s1).toBeGreaterThanOrEqual(0);
      expect(s0).not.toBe(s1);
    }
  });

  it("4 groups / top-2 → group-mates land in opposite bracket halves", () => {
    const init = freshCategory("KO4", 4, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerMany(state, categoryId, 16);
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    state = playGroupStage(state, categoryId);
    state = applyAction(state, { type: "START_KNOCKOUT", categoryId });
    const cat = getCategory(state, categoryId)!;

    const qf = cat.matches.filter((m) => m.roundKey === "QF").sort((a, b) => a.order - b.order);
    expect(qf).toHaveLength(4);
    const half = (id: string) => {
      const idx = qf.findIndex((m) => m.aId === id || m.bId === id);
      return idx < qf.length / 2 ? "top" : "bottom";
    };
    for (const g of cat.groups) {
      const quals = computeStandings(cat, g).slice(0, 2).map((r) => r.robotId);
      expect(half(quals[0])).not.toBe(half(quals[1]));
    }
  });
});

/** Finish group matches so robots in `strongIds` always beat the rest (ties by id). */
function playGroupStageRigged(
  state: TournamentState,
  categoryId: string,
  strongIds: Set<string>,
): TournamentState {
  let guard = 0;
  while (true) {
    const cat = getCategory(state, categoryId)!;
    const next = cat.matches.find((m) => m.stage === "group" && m.status !== "finished");
    if (!next) break;
    const aStrong = strongIds.has(next.aId!);
    const bStrong = strongIds.has(next.bId!);
    const aWins = aStrong === bStrong ? next.aId! < next.bId! : aStrong;
    state = applyAction(state, {
      type: "SET_SCORE",
      categoryId,
      matchId: next.id,
      scoreA: aWins ? 2 : 0,
      scoreB: aWins ? 0 : 2,
    });
    if (++guard > 2000) throw new Error("rigged group loop guard");
  }
  return state;
}

describe("knockout — organization separation (FIFA style)", () => {
  it("same-org qualifiers from different groups land in opposite bracket halves", () => {
    for (let iter = 0; iter < 12; iter++) {
      const init = freshCategory(`KoOrg${iter}`, 4, 2);
      const { categoryId } = init;
      let state = init.state;
      // 16 robots: exactly two share org "Alpha", everyone else unique.
      const teams = Array.from({ length: 16 }, (_, i) => (i < 2 ? "Alpha" : `Org ${i}`));
      state = registerTeams(state, categoryId, teams);
      state = applyAction(state, { type: "DRAW_GROUPS", categoryId });

      let cat = getCategory(state, categoryId)!;
      const alphaIds = cat.robots.filter((r) => r.team === "Alpha").map((r) => r.id);
      expect(alphaIds).toHaveLength(2);

      // Rig the group stage so both Alpha robots (plus fillers) take the top-2 spots.
      const strong = new Set<string>(alphaIds);
      for (const g of cat.groups) {
        const needed = 2 - g.robotIds.filter((id) => strong.has(id)).length;
        const fillers = g.robotIds.filter((id) => !strong.has(id)).slice(0, needed);
        fillers.forEach((id) => strong.add(id));
      }
      state = playGroupStageRigged(state, categoryId, strong);
      state = applyAction(state, { type: "START_KNOCKOUT", categoryId });
      cat = getCategory(state, categoryId)!;

      const qf = cat.matches.filter((m) => m.roundKey === "QF").sort((a, b) => a.order - b.order);
      expect(qf).toHaveLength(4);
      const half = (id: string) => {
        const i = qf.findIndex((m) => m.aId === id || m.bId === id);
        expect(i).toBeGreaterThanOrEqual(0);
        return i < qf.length / 2 ? "T" : "B";
      };
      expect(half(alphaIds[0])).not.toBe(half(alphaIds[1]));
    }
  });
});

describe("knockout — progression + podium", () => {
  it("plays out a 2-group bracket to a champion, runner-up and third place", () => {
    const init = freshCategory("Podium", 4, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerMany(state, categoryId, 8);
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    state = playGroupStage(state, categoryId);
    state = applyAction(state, { type: "START_KNOCKOUT", categoryId });

    const order: Array<"SF" | "3P" | "F"> = ["SF", "3P", "F"];
    for (const key of order) {
      let guard = 0;
      while (true) {
        const cat = getCategory(state, categoryId)!;
        const m = cat.matches.find((x) => x.roundKey === key && x.status !== "finished");
        if (!m) break;
        state = applyAction(state, {
          type: "SET_SCORE",
          categoryId,
          matchId: m.id,
          scoreA: 2,
          scoreB: 1,
        });
        if (++guard > 50) throw new Error("ko loop guard");
      }
    }

    const cat = getCategory(state, categoryId)!;
    expect(cat.status).toBe("finished");
    expect(cat.championId).toBeTruthy();
    expect(cat.runnerUpId).toBeTruthy();
    expect(cat.thirdPlaceId).toBeTruthy();
    expect(cat.championId).not.toBe(cat.runnerUpId);
  });

  it("rejects a draw in a knockout match", () => {
    const init = freshCategory("NoDraw", 4, 2);
    const { categoryId } = init;
    let state = init.state;
    state = registerMany(state, categoryId, 8);
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    state = playGroupStage(state, categoryId);
    state = applyAction(state, { type: "START_KNOCKOUT", categoryId });
    const cat = getCategory(state, categoryId)!;
    const sf = cat.matches.find((m) => m.roundKey === "SF")!;
    expect(() =>
      applyAction(state, { type: "SET_SCORE", categoryId, matchId: sf.id, scoreA: 1, scoreB: 1 }),
    ).toThrow();
  });
});

describe("knockout — byes (single elimination of 3 winners)", () => {
  it("auto-advances the top seed past a bye", () => {
    const init = freshCategory("Byes", 3, 1);
    const { categoryId } = init;
    let state = init.state;
    state = registerMany(state, categoryId, 9); // 3 groups of 3, 1 advances each
    state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
    state = playGroupStage(state, categoryId);
    state = applyAction(state, { type: "START_KNOCKOUT", categoryId });
    const cat = getCategory(state, categoryId)!;
    const ko = cat.matches.filter((m) => m.stage === "ko");
    const byeMatch = ko.find((m) => m.status === "finished" && m.scoreA === null);
    expect(byeMatch).toBeTruthy();
    expect(byeMatch!.winnerId).toBeTruthy();
  });
});

describe("knockout — random draw (football style)", () => {
  it("varies the bracket across draws while group-mates always stay in opposite halves", () => {
    const signatures = new Set<string>();

    for (let iter = 0; iter < 25; iter++) {
      const init = freshCategory(`Rnd${iter}`, 4, 2);
      const { categoryId } = init;
      let state = init.state;
      state = registerMany(state, categoryId, 16);
      state = applyAction(state, { type: "DRAW_GROUPS", categoryId });
      state = playGroupStage(state, categoryId);
      state = applyAction(state, { type: "START_KNOCKOUT", categoryId });
      const cat = getCategory(state, categoryId)!;

      const qf = cat.matches.filter((m) => m.roundKey === "QF").sort((a, b) => a.order - b.order);
      const half = (id: string) => {
        const i = qf.findIndex((m) => m.aId === id || m.bId === id);
        return i < qf.length / 2 ? "T" : "B";
      };
      const groupOf = (id: string | null) => {
        const r = cat.robots.find((x) => x.id === id);
        return cat.groups.find((g) => g.id === r?.groupId)?.name ?? "?";
      };

      // Separation invariant: each group's two qualifiers in opposite halves.
      for (const g of cat.groups) {
        const quals = computeStandings(cat, g).slice(0, 2).map((r) => r.robotId);
        expect(half(quals[0])).not.toBe(half(quals[1]));
      }

      signatures.add(qf.map((m) => `${groupOf(m.aId)}v${groupOf(m.bId)}`).join("|"));
    }

    // Across 25 random draws we should see more than one distinct arrangement.
    expect(signatures.size).toBeGreaterThan(1);
  });
});
