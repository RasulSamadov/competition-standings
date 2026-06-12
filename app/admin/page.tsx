"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowSquareOut,
  Check,
  FloppyDisk,
  Plus,
  Prohibit,
  SignOut,
  Warning,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useTournament, postAction, logoutAdmin, type StateWithMeta } from "@/lib/client";
import { hasSeparationGuarantee, type Action } from "@/lib/engine";
import type { Category, Match } from "@/lib/types";
import { Logo } from "@/components/SiteShell";
import {
  BracketView,
  GroupBadge,
  LiveTag,
  Podium,
  StandingsTable,
  StatusPill,
} from "@/components/tournament";
import {
  ROUND_AZ,
  finishedCount,
  groupNameById,
  matchTitle,
  slotLabel,
  upcomingMatches,
} from "@/lib/view";
import { cn } from "@/lib/cn";

export default function AdminPage() {
  const { state, setState, error, loading, refresh } = useTournament(5000);
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const categories = useMemo(() => state?.categories ?? [], [state?.categories]);
  const selected = categories.find((c) => c.id === selectedId) ?? categories[0];

  // Sync default selection once categories load. Deriving selected directly would
  // not update the controlled tab state when the first category is deleted.
  useEffect(() => {
    if (!selectedId && categories.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedId(categories[0].id);
    }
  }, [categories, selectedId]);

  function flash(msg: string, ok = true) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 2600);
  }

  async function run(action: Action, successMsg?: string) {
    setBusy(true);
    try {
      const next = await postAction(action);
      setState(next as StateWithMeta);
      if (successMsg) flash(successMsg);
      return true;
    } catch (err) {
      flash(err instanceof Error ? err.message : "Xəta", false);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await logoutAdmin();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="border-b border-line bg-surface/60 backdrop-blur-xl sticky top-0 z-30">
        <div className="px-4 sm:px-6 h-16 flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 font-display font-bold text-lg shrink-0">
            <Logo className="w-7 h-7" />
            <span className="hidden sm:inline">
              SUMO<span className="text-primary">ARENA</span>
            </span>
          </Link>

          {/* Dynamic island status pill */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-2 border border-line-strong text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-primary live-dot" />
            <span className="text-muted">İdarə paneli</span>
            {state?._storage && (
              <span
                className={cn(
                  "num",
                  state._storage === "blob" ? "text-win" : "text-amber",
                )}
                title={state._storage === "blob" ? "Vercel Blob" : "Lokal fayl (dev)"}
              >
                {state._storage === "blob" ? "Blob" : "Lokal"}
              </span>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Link href="/monitor" className="btn btn-ghost !py-1.5 text-sm" target="_blank">
              Monitor
              <ArrowSquareOut className="w-4 h-4" />
            </Link>
            <button onClick={logout} className="btn btn-ghost !py-1.5 text-sm">
              <SignOut className="w-4 h-4" />
              <span className="hidden sm:inline">Çıxış</span>
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -8, x: "-50%" }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className={cn(
              "fixed top-20 left-1/2 z-50 px-4 py-2.5 rounded-xl border text-sm shadow-lg flex items-center gap-2",
              toast.ok
                ? "bg-win/15 border-win/40 text-win"
                : "bg-live/15 border-live/40 text-live",
            )}
          >
            {toast.ok ? <Check className="w-4 h-4" /> : <WarningCircle className="w-4 h-4" />}
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 px-4 sm:px-6 py-6 md:py-8 mx-auto w-full max-w-7xl">
        {!state ? (
          <div className="panel p-10 text-center text-muted">
            {loading ? "Yüklənir…" : error}
          </div>
        ) : (
          <>
            <EventBar key={state.eventName} state={state} run={run} busy={busy} />

            {/* Category tabs */}
            <div className="flex items-center gap-2 flex-wrap mb-6">
              <nav className="relative flex items-center gap-1 p-1 rounded-xl bg-surface/60 border border-line">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={cn(
                      "relative px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2",
                      selected?.id === c.id ? "text-fg" : "text-muted hover:text-fg",
                    )}
                  >
                    {selected?.id === c.id && (
                      <motion.span
                        layoutId="admin-cat-pill"
                        className="absolute inset-0 rounded-lg bg-surface-3 border border-line-strong -z-10"
                        transition={{ type: "spring", stiffness: 300, damping: 28 }}
                      />
                    )}
                    {c.name}
                    <StatusPill status={c.status} className="!py-0 !px-1.5 !text-[0.6rem]" />
                  </button>
                ))}
              </nav>
              <NewCategoryButton run={run} busy={busy} />
            </div>

            {selected ? (
              <CategoryAdmin
                key={selected.id}
                category={selected}
                run={run}
                busy={busy}
                refresh={refresh}
              />
            ) : (
              <div className="panel p-10 text-center text-muted">Kateqoriya yaradın.</div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── Event settings bar ───────────────────────────────────────────────────────

function EventBar({
  state,
  run,
  busy,
}: {
  state: StateWithMeta;
  run: (a: Action, m?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [name, setName] = useState(state.eventName);
  const dirty = name.trim() !== state.eventName && name.trim().length > 0;
  return (
    <div className="flex flex-wrap items-center gap-3 mb-6 pb-6 border-b border-line">
      <label className="label !mb-0 shrink-0">Tədbir</label>
      <input
        className="field max-w-md"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={120}
      />
      <motion.button
        whileTap={{ scale: 0.98, y: 1 }}
        className="btn btn-ghost !py-1.5 text-sm"
        disabled={!dirty || busy}
        onClick={() => run({ type: "SET_EVENT_NAME", eventName: name.trim() }, "Yadda saxlanıldı")}
      >
        <FloppyDisk className="w-4 h-4" />
        Yadda saxla
      </motion.button>
    </div>
  );
}

function NewCategoryButton({
  run,
  busy,
}: {
  run: (a: Action, m?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn btn-ghost !py-1.5 text-sm" disabled={busy}>
        <Plus className="w-4 h-4" />
        Kateqoriya
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <input
        className="field !py-1.5 w-44"
        autoFocus
        value={name}
        placeholder="Kateqoriya adı"
        onChange={(e) => setName(e.target.value)}
      />
      <motion.button
        whileTap={{ scale: 0.98, y: 1 }}
        className="btn btn-primary !py-1.5 text-sm"
        disabled={busy || !name.trim()}
        onClick={async () => {
          const ok = await run({ type: "CREATE_CATEGORY", name: name.trim() }, "Kateqoriya yaradıldı");
          if (ok) {
            setName("");
            setOpen(false);
          }
        }}
      >
        Yarat
      </motion.button>
      <button className="btn btn-ghost !py-1.5 text-sm" onClick={() => setOpen(false)}>
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// ── Per-category admin ───────────────────────────────────────────────────────

function CategoryAdmin({
  category,
  run,
  busy,
  refresh,
}: {
  category: Category;
  run: (a: Action, m?: string) => Promise<boolean>;
  busy: boolean;
  refresh: () => void;
}) {
  const cid = category.id;

  async function resetCategory() {
    if (
      !confirm(
        `"${category.name}" kateqoriyası qeydiyyat mərhələsinə sıfırlanacaq. Bütün görüşlər silinəcək. Davam edilsin?`,
      )
    )
      return;
    await run({ type: "RESET_CATEGORY", categoryId: cid }, "Sıfırlandı");
  }

  async function deleteCategory() {
    if (!confirm(`"${category.name}" tamamilə silinsin?`)) return;
    await run({ type: "DELETE_CATEGORY", categoryId: cid }, "Silindi");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight">{category.name}</h2>
        <StatusPill status={category.status} />
        <div className="ml-auto flex gap-2">
          {category.status !== "registration" && (
            <button className="btn btn-ghost !py-1.5 text-sm" disabled={busy} onClick={resetCategory}>
              Sıfırla
            </button>
          )}
          <button className="btn btn-danger !py-1.5 text-sm" disabled={busy} onClick={deleteCategory}>
            <X className="w-4 h-4" />
            Sil
          </button>
        </div>
      </div>

      {category.status === "registration" && <RegistrationAdmin category={category} run={run} busy={busy} />}
      {category.status === "group_stage" && (
        <GroupStageAdmin category={category} run={run} busy={busy} refresh={refresh} />
      )}
      {(category.status === "knockout" || category.status === "finished") && (
        <KnockoutAdmin category={category} run={run} busy={busy} />
      )}
    </div>
  );
}

// ── Registration phase ───────────────────────────────────────────────────────

function RegistrationAdmin({
  category,
  run,
  busy,
}: {
  category: Category;
  run: (a: Action, m?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const cid = category.id;
  const [rName, setRName] = useState("");
  const [rTeam, setRTeam] = useState("");
  const [teamMode, setTeamMode] = useState<"select" | "new">("select");

  const existingTeams = useMemo(
    () => [...new Set(category.robots.map((r) => r.team).filter((t): t is string => Boolean(t)))].sort(),
    [category.robots],
  );

  const cfg = category.config;
  const numGroups = Math.max(1, Math.ceil(category.robots.length / Math.max(2, cfg.groupSize)));

  async function add() {
    if (!rName.trim()) return;
    const ok = await run(
      { type: "REGISTER_ROBOT", categoryId: cid, name: rName.trim(), team: rTeam.trim() },
      "Robot əlavə edildi",
    );
    if (ok) {
      setRName("");
      setRTeam("");
    }
  }

  return (
    <div className="grid lg:grid-cols-[1fr_1.35fr] gap-5">
      {/* Config + add + draw */}
      <div className="space-y-5">
        <ConfigEditor category={category} run={run} busy={busy} />

        <div className="panel p-5">
          <h3 className="font-semibold mb-3">Robot əlavə et</h3>
          <div className="space-y-3">
            <div>
              <label className="label">Robotun adı</label>
              <input
                className="field"
                placeholder="Məsələn: ThunderBolt"
                value={rName}
                onChange={(e) => setRName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Təmsil etdiyi qurum / komanda</label>
              {teamMode === "select" && existingTeams.length > 0 ? (
                <div className="space-y-1.5">
                  <select
                    className="field"
                    value={rTeam}
                    onChange={(e) => setRTeam(e.target.value)}
                  >
                    <option value="">Komanda seçin</option>
                    {existingTeams.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setTeamMode("new");
                      setRTeam("");
                    }}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary-strong font-medium transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Komanda əlavə et
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <input
                    className="field"
                    placeholder="Məsələn: RoboLab Baku"
                    value={rTeam}
                    onChange={(e) => setRTeam(e.target.value)}
                    autoFocus={teamMode === "new"}
                  />
                  {existingTeams.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setTeamMode("select");
                        setRTeam("");
                      }}
                      className="text-xs text-muted hover:text-fg font-medium transition-colors"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      Mövcud komandalardan seç
                    </button>
                  )}
                </div>
              )}
            </div>
            <motion.button
              whileTap={{ scale: 0.98, y: 1 }}
              className="btn btn-primary w-full"
              disabled={busy || !rName.trim()}
              onClick={add}
            >
              <Plus className="w-4 h-4" />
              Əlavə et
            </motion.button>
          </div>
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-semibold">Püşk</h3>
            <span className="text-sm text-faint num">
              {category.robots.length} robot, ~{numGroups} qrup
            </span>
          </div>
          <p className="text-sm text-muted mb-4">
            Püşkdən sonra robotlar qruplara bölünəcək və hər robot öz qrupunda hamı ilə yarışacaq.
          </p>
          <motion.button
            whileTap={{ scale: 0.98, y: 1 }}
            className="btn btn-primary w-full"
            disabled={busy || category.robots.length < 2}
            onClick={() => {
              if (confirm("Püşk atılsın? Qruplar təsadüfi formalaşacaq.")) {
                run({ type: "DRAW_GROUPS", categoryId: cid }, "Püşk atıldı, qrup mərhələsi başladı");
              }
            }}
          >
            Püşkü at və qrup mərhələsini başlat
          </motion.button>
          {category.robots.length < 2 && (
            <p className="text-xs text-amber mt-2 flex items-center gap-1">
              <Warning className="w-3.5 h-3.5" />
              Ən azı 2 robot lazımdır.
            </p>
          )}
        </div>
      </div>

      {/* Robot list */}
      <div className="panel p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Qeydiyyatdan keçən robotlar</h3>
          <span className="num text-sm text-faint">{category.robots.length}</span>
        </div>
        {category.robots.length === 0 ? (
          <Empty>Hələ robot yoxdur.</Empty>
        ) : (
          <div className="space-y-2 max-h-[32rem] overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {category.robots
                .slice()
                .sort((a, b) => a.registeredAt.localeCompare(b.registeredAt))
                .map((r) => (
                  <motion.div
                    key={r.id}
                    layout
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ type: "spring", stiffness: 200, damping: 24 }}
                    className="flex items-center gap-3 rounded-xl bg-surface border border-line px-3 py-2.5"
                  >
                    <span className="num text-xs text-primary font-bold bg-primary/10 border border-primary/30 rounded-md px-2 py-1 shrink-0">
                      {r.code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{r.name}</div>
                      {r.team && <div className="text-xs text-faint truncate">{r.team}</div>}
                    </div>
                    <button
                      className="text-faint hover:text-live transition shrink-0 px-1"
                      title="Sil"
                      disabled={busy}
                      onClick={() => run({ type: "REMOVE_ROBOT", categoryId: cid, robotId: r.id })}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}

function ConfigEditor({
  category,
  run,
  busy,
}: {
  category: Category;
  run: (a: Action, m?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [cfg, setCfg] = useState({ ...category.config });
  const dirty = JSON.stringify(cfg) !== JSON.stringify(category.config);

  const fields: Array<[keyof typeof cfg, string, number, number]> = [
    ["groupSize", "Qrup ölçüsü", 2, 16],
    ["advancePerGroup", "Qrupdan keçən", 1, 4],
    ["winPoints", "Qələbə balı", 0, 10],
    ["drawPoints", "Heç-heçə balı", 0, 10],
    ["lossPoints", "Məğlubiyyət balı", 0, 10],
  ];

  const guaranteed = hasSeparationGuarantee({
    ...category,
    config: cfg,
    groups: estimateGroups(category, cfg),
  });

  return (
    <div className="panel p-5">
      <h3 className="font-semibold mb-1">Tənzimləmələr</h3>
      <div
        className={cn(
          "flex items-start gap-2 text-xs mb-4",
          guaranteed ? "text-win" : "text-amber",
        )}
      >
        {guaranteed ? <Check className="w-4 h-4 shrink-0" /> : <Warning className="w-4 h-4 shrink-0" />}
        <p>
          {guaranteed
            ? "Eyni qrupdakılar yalnız finalda qarşılaşacaq."
            : "Bu konfiqurasiyada eyni qrup ayrılığı zəmanətli deyil (cüt qrup sayı + 2 keçən tövsiyə olunur)."}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(([key, label, min, max]) => (
          <label key={key} className="text-sm">
            <span className="block text-xs text-faint mb-1">{label}</span>
            <input
              type="number"
              min={min}
              max={max}
              className="field !py-1.5 num"
              value={cfg[key]}
              onChange={(e) => setCfg({ ...cfg, [key]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
      <motion.button
        whileTap={{ scale: 0.98, y: 1 }}
        className="btn btn-ghost w-full mt-4 !py-1.5 text-sm"
        disabled={!dirty || busy}
        onClick={() =>
          run({ type: "UPDATE_CATEGORY", categoryId: category.id, config: cfg }, "Tənzimləmələr yadda saxlanıldı")
        }
      >
        <FloppyDisk className="w-4 h-4" />
        {dirty ? "Tənzimləmələri yadda saxla" : "Dəyişiklik yoxdur"}
      </motion.button>
    </div>
  );
}

function estimateGroups(category: Category, cfg: Category["config"]) {
  const n = Math.max(1, Math.ceil(category.robots.length / Math.max(2, cfg.groupSize)));
  return Array.from({ length: n }, (_, i) => ({
    id: `g${i}`,
    name: String.fromCharCode(65 + i),
    robotIds: [],
  }));
}

// ── Group stage ──────────────────────────────────────────────────────────────

function GroupStageAdmin({
  category,
  run,
  busy,
  refresh,
}: {
  category: Category;
  run: (a: Action, m?: string) => Promise<boolean>;
  busy: boolean;
  refresh: () => void;
}) {
  const cid = category.id;
  const groupMatches = category.matches.filter((m) => m.stage === "group");
  const [done, total] = finishedCount(category, "group");
  const allDone = done === total && total > 0;
  const queue = upcomingMatches(category, 4);
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Stadium progress */}
      <div className="panel p-5 flex flex-wrap items-center gap-4">
        <div>
          <div className="text-sm text-muted">Qrup görüşləri</div>
          <div className="num text-3xl font-bold">
            {done}/{total}
          </div>
        </div>
        <div className="flex-1 min-w-[160px]">
          <div className="h-3 rounded-full bg-surface-3 overflow-hidden border border-line">
            <motion.div
              className="h-full bg-gradient-to-r from-primary to-primary-strong"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ type: "spring", stiffness: 80, damping: 20 }}
            />
          </div>
          <div className="text-xs text-faint mt-1.5 num">{pct}% tamamlanıb</div>
        </div>
        <motion.button
          whileTap={{ scale: 0.98, y: 1 }}
          className="btn btn-primary"
          disabled={busy || !allDone}
          onClick={() => {
            if (confirm("Pley-off başlasın? Qrup nəticələrinə görə bracket qurulacaq.")) {
              run({ type: "START_KNOCKOUT", categoryId: cid }, "Pley-off başladı");
            }
          }}
        >
          Pley-offa keç
        </motion.button>
      </div>

      {!allDone && queue.length > 0 && (
        <div className="panel p-5">
          <h3 className="font-semibold mb-3 text-sm text-muted">Növbəti görüşlər</h3>
          <div className="flex flex-wrap gap-2">
            {queue.map((m) => (
              <span key={m.id} className="chip">
                <GroupBadge name={groupNameById(category, m.groupId)} className="!w-5 !h-5 !text-[0.6rem]" />
                {slotLabel(category, m, "a")} — {slotLabel(category, m, "b")}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {category.groups.map((g) => {
          const matches = groupMatches.filter((m) => m.groupId === g.id).sort((a, b) => a.order - b.order);
          return (
            <div key={g.id} className="space-y-3">
              <div className="flex items-center gap-2">
                <GroupBadge name={g.name} />
                <h3 className="font-semibold">{g.name} qrupu</h3>
              </div>
              <StandingsTable category={category} group={g} />
              <div className="space-y-2">
                {matches.map((m) => (
                  <ScoreEditor key={m.id} category={category} match={m} run={run} busy={busy} allowReopen />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <button className="btn btn-ghost text-sm" onClick={refresh}>
        Yenilə
      </button>
    </div>
  );
}

// ── Knockout ─────────────────────────────────────────────────────────────────

function KnockoutAdmin({
  category,
  run,
  busy,
}: {
  category: Category;
  run: (a: Action, m?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const editable = category.matches
    .filter((m) => m.stage === "ko" && m.aId && m.bId && m.status !== "finished")
    .sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-6">
      {category.status === "finished" && (
        <div className="panel p-6 md:p-8">
          <div className="flex items-center gap-2 mb-4">
            <TrophyIcon />
            <h3 className="font-display text-xl md:text-2xl font-semibold">Yekun nəticə</h3>
          </div>
          <Podium category={category} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-5">
        <div className="panel p-5">
          <h3 className="font-semibold mb-3">Bracket</h3>
          <BracketView category={category} />
        </div>

        <div className="space-y-3">
          <h3 className="font-semibold">Hesab yazılacaq görüşlər</h3>
          {editable.length === 0 ? (
            <div className="panel p-6 text-center text-muted text-sm">
              {category.status === "finished"
                ? "Yarış bitdi."
                : "Hazır görüş yoxdur — əvvəlki görüşlər bitməlidir."}
            </div>
          ) : (
            editable.map((m) => (
              <div key={m.id} className="space-y-1">
                <div className="text-xs text-faint flex items-center gap-1">
                  {m.roundKey ? ROUND_AZ[m.roundKey] : matchTitle(m)}
                </div>
                <ScoreEditor category={category} match={m} run={run} busy={busy} noDraw />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ── Score editor (shared) ────────────────────────────────────────────────────

function ScoreEditor({
  category,
  match,
  run,
  busy,
  allowReopen,
  noDraw,
}: {
  category: Category;
  match: Match;
  run: (a: Action, m?: string) => Promise<boolean>;
  busy: boolean;
  allowReopen?: boolean;
  noDraw?: boolean;
}) {
  const [a, setA] = useState<number>(match.scoreA ?? 0);
  const [b, setB] = useState<number>(match.scoreB ?? 0);
  // Sync local inputs when the match or its score changes from the server.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setA(match.scoreA ?? 0);
    setB(match.scoreB ?? 0);
  }, [match.id, match.scoreA, match.scoreB]);

  const aWin = match.status === "finished" && match.winnerId === match.aId;
  const bWin = match.status === "finished" && match.winnerId === match.bId;
  const invalid = Boolean(noDraw) && a === b;

  return (
    <div
      className={cn(
        "panel px-4 py-3",
        match.status === "live" && "border-live/50",
        match.status === "finished" && "opacity-95",
      )}
    >
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className={cn("text-sm font-medium truncate", aWin ? "text-win" : "text-fg")}>
            {slotLabel(category, match, "a")}
          </div>
          <div className={cn("text-sm font-medium truncate mt-2", bWin ? "text-win" : "text-fg")}>
            {slotLabel(category, match, "b")}
          </div>
        </div>
        <div className="flex flex-col gap-2 shrink-0">
          <input
            type="number"
            min={0}
            max={99}
            className="field !py-1.5 num w-16 text-center text-lg"
            value={a}
            onChange={(e) => setA(Number(e.target.value))}
          />
          <input
            type="number"
            min={0}
            max={99}
            className="field !py-1.5 num w-16 text-center text-lg"
            value={b}
            onChange={(e) => setB(Number(e.target.value))}
          />
        </div>
        <div className="flex flex-col gap-2 shrink-0 w-28">
          {match.status !== "live" && match.status !== "finished" && (
            <motion.button
              whileTap={{ scale: 0.98, y: 1 }}
              className="btn btn-ghost !py-1.5 text-xs"
              disabled={busy}
              onClick={() => run({ type: "SET_MATCH_LIVE", categoryId: category.id, matchId: match.id }, "Canlı edildi")}
            >
              Canlı et
            </motion.button>
          )}
          {match.status === "live" && <LiveTag className="justify-center" />}
          <motion.button
            whileTap={{ scale: 0.98, y: 1 }}
            className="btn btn-primary !py-1.5 text-xs"
            disabled={busy || invalid}
            onClick={() =>
              run(
                { type: "SET_SCORE", categoryId: category.id, matchId: match.id, scoreA: a, scoreB: b },
                "Hesab yazıldı",
              )
            }
          >
            {match.status === "finished" ? "Düzəlt" : "Yaz"}
          </motion.button>
          {allowReopen && match.status === "finished" && (
            <motion.button
              whileTap={{ scale: 0.98, y: 1 }}
              className="btn btn-ghost !py-1.5 text-xs"
              disabled={busy}
              onClick={() => run({ type: "REOPEN_MATCH", categoryId: category.id, matchId: match.id }, "Yenidən açıldı")}
            >
              Yenidən aç
            </motion.button>
          )}
        </div>
      </div>
      {invalid && (
        <p className="text-[0.7rem] text-amber mt-2 flex items-center gap-1">
          <Prohibit className="w-3.5 h-3.5" />
          Pley-off heç-heçə ola bilməz.
        </p>
      )}
    </div>
  );
}

// ── helpers ──────────────────────────────────────────────────────────────────

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="panel p-10 text-center text-muted flex flex-col items-center gap-2">
      <WarningCircle className="w-5 h-5 text-faint" />
      {children}
    </div>
  );
}

function TrophyIcon() {
  return (
    <svg className="w-5 h-5 text-gold" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M7 4h10v2c0 2.5-1.5 4.5-4 5.3V13h2v2h-6v-2h2v-1.7C8.5 10.5 7 8.5 7 6V4zm2 2v.5c0 1.5 1 2.5 2.5 2.5h1c1.5 0 2.5-1 2.5-2.5V6H9zM5 4H3v2c0 2 1.5 3.5 3.5 3.7-.3-.9-.5-1.8-.5-2.7V4zm14 0h-2v3c0 .9-.2 1.8-.5 2.7C18.5 9.5 20 8 20 6V4zM8 15h8v2H8v-2zm-1 4h10v2H7v-2z" />
    </svg>
  );
}
