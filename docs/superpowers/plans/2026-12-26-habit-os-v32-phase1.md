# Habit OS v3.2 (Đợt 1) Implementation Plan

> **For agentic workers:** Executing inline in this single session using `superpowers:executing-plans` + `superpowers:test-driven-development` for `rulesEngine` and `storage`.

**Goal:** Build the mobile-first Dark RPG personal web app **Habit OS v3.2 (Đợt 1: MVP Lõi + AI Bridge)** with `base: './'` for GitHub Pages, exact v3.2 scoring engine, `localStorage` persistence (`schemaVersion: 1` + 1-step `UNDO` + `[STATE]` Export/Import + Boss/Quest AI Patch), and Catch-up Gap Detection.

**Architecture:** React + TypeScript + Vite (`base: './'`) + Tailwind CSS v4 + Vitest. Pure domain constants in `src/engine/rules.ts`, pure calculation functions in `src/engine/rulesEngine.ts` (injectable `rng`), persistence + validation + AI patch in `src/engine/storage.ts`, seed data from 25/12/2026 in `src/data/seedState.ts`, and a single-column mobile-first UI under `src/components/`. No `sw.js` in Phase 1 (only `manifest.webmanifest` + SVG icon).

**Tech Stack:** React 19, TypeScript, Vite 6+, Tailwind CSS v4, Vitest, Lucide React (icons).

**Spec:** `docs/superpowers/specs/2026-12-26-habit-os-v32-design.md`

## Global Constraints
- `base: './'` in `vite.config.ts`.
- NO `sw.js` in Phase 1 (keep `manifest.webmanifest` only; defer `sw.js` with `updateViaCache: 'none'` and no auto `skipWaiting()` to Phase 2).
- Only `src/engine/storage.ts` for persistence & validation (NO separate `validation.ts`).
- `Patch AI` updating Boss **must** reset `boss.hp = boss.max` and never overwrite EXP, Gold, HP, Shields, or Streak.
- `level_perks.bonus_dmg` applied **at most once per day** (never double-counted on second habit check-in).
- Day transition: `diff == 1` enters `PENDING` normally; `diff > 1` opens `Catch-up Gap Detection` dialog without auto-penalizing HP.
- Exact v3.2 constants: `E_DAY=60`, `G_DAY=24`, `B_DAY=12`, `MAX_HABIT_HP_PENALTY=15`, `MAX_QUEST_HP_PENALTY=15`, `CUTOFF="03:00"`, XP threshold `lv * 100`, perks at Lv.3/5/7/10, Mystery Chest 1d6 v3.2 table, Wildcard 15% (5%×3), Crit 20%.
- Keep 100% of original `[STATE]` JSON keys unchanged on Export.
- Both `npm test` and `npm run build` must pass before commit & push to `main`.

## Review Focus
1. `W_d=6, w=3, MISS` rounding offset: raw `7.5→8`, sum `8+5+3=16`, compensated `-1` on highest weight (`w=3`) → `-7` HP.
2. `bonus_dmg` deduplication: checking in habit #1 and then habit #2 on the same day at Lv.3 adds `+2` Boss dmg **once**, not `+4`.
3. `Patch AI` new Boss while old Boss has `hp: 0`: sets `boss.hp = patch.boss.max` and leaves `lv/xp/hp/gold/shields/streak` untouched.
4. `today_eff - last_date > 1`: returns gap dates without mutating HP/streak until user resolves each gap day in `Catch-up Gap Detection`.
5. Multiple level rollover + `KO` edge cases: huge EXP gain rolls over 2+ levels sequentially granting `+30G` (`+50G` from Lv.10) each level and unlocking milestone perks; `KO` resets `hp = hp_max`, `gold = 0`, `xp = 0`, `lv = max(1, lv - 1)`.

---

### Task 1: Scaffold Vite + React + TypeScript + Tailwind + Vitest & Docs
**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `public/manifest.webmanifest`, `public/icon.svg`, `src/index.css`, `src/vite-env.d.ts`
- Create: `AGENTS.md`, `docs/roadmap.md`
- Modify: `README.md`

- [ ] Install dependencies (`react`, `react-dom`, `lucide-react`, `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@vitest/coverage-v8`? Keep lean: no coverage package).
- [ ] Configure `vite.config.ts` with `base: './'`, React plugin, Tailwind plugin, and Vitest config (`environment: 'node'`).
- [ ] Add `index.html` (lang=`vi`, `color-scheme: dark`, viewport mobile-first, manifest link relative `./manifest.webmanifest`), `public/manifest.webmanifest`, `public/icon.svg`.
- [ ] Add `AGENTS.md` (concise project rules) and `docs/roadmap.md` (Đợt 1 / Đợt 2 checklist).
- [ ] Commit scaffold.

### Task 2: Domain Constants, Types & Seed State (`rules.ts`, `types.ts`, `seedState.ts`)
**Files:**
- Create: `src/engine/types.ts`
- Create: `src/engine/rules.ts`
- Create: `src/data/seedState.ts`

**Produces:** Full TypeScript interfaces matching `[STATE]` JSON 100%, all v3.2 balance tables/constants, title/perk lookup, 10 achievement definitions, game shop catalog, and exact 25/12/2026 `createSeedState()`.

- [ ] Define `HabitState`, `Habit`, `BossQuest`, `BossState`, `RewardItem`, `CheckinStatus`, `DayLog`, `WildcardEvent`, `RuntimeMeta` (holds `schemaVersion`, `bonusDmgAppliedDate`, `activeWildcard`, `activeWildcardDate`, `pendingChestCount`, `undoSnapshot`), `ActionResult`, `GapDayChoice`.
- [ ] Populate `rules.ts` with all exact v3.2 constants and tables.
- [ ] Populate `seedState.ts` verbatim from spec JSON (25/12/2026).

### Task 3: Pure Scoring Engine with TDD (`src/engine/rulesEngine.ts`)
**Files:**
- Test: `src/engine/__tests__/rulesEngine.test.ts`
- Create: `src/engine/rulesEngine.ts`

**Produces:**
- `roundHalfUp(n: number): number`
- `getEffectiveDate(now?: Date): string` (`dd/mm/yyyy`, cutoff `03:00`)
- `parseDateDDMMYYYY(s: string): Date`, `formatDateDDMMYYYY(d: Date): string`, `diffDaysDDMMYYYY(a: string, b: string): number`, `isHabitScheduledOn(habit: Habit, dateStr: string): boolean`
- `getDailyBudgetTable(habitsForDay: Habit[])` (with offset compensation on highest weight habit)
- `applyXpAndRollover(state: HabitState, amount: number)` (multi-level rollover + perks + `+30G/+50G`)
- `applyKoIfNeeded(state: HabitState)` (`hp <= 0` rule v3.1)
- `rollMysteryChest(state: HabitState, rng?: () => number, doubled?: boolean)` (1d6 v3.2 table + overflow rules)
- `rollWildcardEvent(rng?: () => number)` (15% total = 5% each)
- `grantShield(state: HabitState)` (overflow `+25G, +10 HP`)
- `checkinHabit(state, meta, habitId, status, rng?)` (`OK`/`NHỎ`/`MISS`, Crit 20% on OK, Thẻ x2 Vàng, Wildcard multipliers, `bonus_dmg` **max once/day**, Boss damage & defeat reward +30 EXP/+50G/+1 Rương, Perfect Day +20 EXP/+12G & +10 HP every 3 consecutive, 2-layer `GRACE` + Shield, Streak achievements)
- `resolveBossQuest(state, meta, questId, outcome, rng?)` (`DONE`/`MISS`, daily quest HP penalty cap `-15`, Boss defeat reward)
- `buyGameItem(state, meta, itemId, rng?)`, `buyRealReward(state, rewardId)`
- `applyPause(state, untilDateStr, reason?)`, `resumePause(state)` (max 7 days/month)
- `detectDayTransition(state, todayEff)` (returns `{ kind: 'same' | 'next' | 'gap', gapDates }`)
- `advanceToNextDay(state, meta, todayEff, rng?)` (handles Sunday Boss counterattack `-10 HP` blockable by Shield or Bùa Đỡ Đòn)
- `applyCatchUp(state, meta, choices, rng?)` (processes gap days in chronological order without auto-penalizing before user input)
- `finalizeDay(state, meta, dateStr, rng?)` (manual or auto close when all scheduled habits decided)

- [ ] **Step 1 (RED):** Write comprehensive Vitest suite covering:
  - `W_d=6` (`w=1,2,3`, including `w=3 MISS` = `-7 HP`) and `W_d=5` (`w=2,3`) exact tables.
  - `Perfect Day` 3 consecutive days → `+10 HP` & reset `perfect_streak` to `0`.
  - 2-layer `GRACE` + Shield + Shield overflow (`+25G, +10 HP`).
  - `bonus_dmg` applied **only once per day** across multiple check-ins.
  - `KO` (`hp <= 0`) and multi-level EXP rollover (Lv.2 → Lv.5, Lv.9 → Lv.11).
  - Mystery Chest 1d6 all 6 faces (normal + full HP/full Shield overflow + Boss Cuồng Nộ x2).
  - Boss defeat (`+30 EXP, +50G, +1 Chest`, no overkill carry) and Sunday counterattack `-10 HP` (unblocked, blocked by Bùa Đỡ Đòn, blocked by Shield).
  - Boss Quest daily `-15 HP` cap.
  - `PAUSE` max 7 days/month.
  - `getEffectiveDate` around `03:00` cutoff.
  - `detectDayTransition` for `diff==0`, `diff==1`, `diff>1` (`Catch-up Gap Detection`).
  - Shop purchases (Bình Máu, Khiên, Rương, Real rewards, insufficient Gold).
  - Historical parity sanity check from 25/12/2026 seed → 26/12/2026 `1:OK 2:OK` → `Lv.4 (39/400)`, `streak=7`, `shields=2`, `TUẦN ĐẦU TIÊN`.
- [ ] **Step 2:** Run `npm test` — confirm RED failure (module not found).
- [ ] **Step 3 (GREEN):** Implement `src/engine/rulesEngine.ts`.
- [ ] **Step 4:** Run `npm test` — confirm all tests pass.
- [ ] **Step 5:** Commit engine + tests.

### Task 4: Storage, Validation, UNDO & AI Patch (`src/engine/storage.ts`) with TDD
**Files:**
- Test: `src/engine/__tests__/storage.test.ts`
- Create: `src/engine/storage.ts`

**Produces:**
- `STORAGE_KEY`, `SCHEMA_VERSION = 1`
- `loadPersistedApp()`, `savePersistedApp()`, `clearPersistedApp()`
- `exportStateJson(state: HabitState): string` (exact spec keys, zero internal wrapper keys)
- `importStateJson(raw: string): { ok: true; state: HabitState } | { ok: false; error: string }`
- `applyAiPatch(state: HabitState, raw: string): { ok: true; state: HabitState; summary: string } | { ok: false; error: string }`
  - Accepts `{ boss?: { name: string; max: number }, boss_quests?: Array<...> }`.
  - Validates types strictly (non-empty `name`, positive integer `max`, valid quest `diff` in `Dễ|Vừa|Khó|Siêu khó`).
  - Sets `boss.hp = boss.max` when changing Boss, updates `week_start = state.today`, preserves `boss.cleared`.
  - Never modifies `lv`, `xp`, `hp`, `hp_max`, `gold`, `shields`, `streak`, `habits`, `rewards`, `achievements`.
- `buildGoogleTasksPrompt(state: HabitState): string` (instructs Gemini to set due date only, NO fixed time)
- `buildWeeklyReport(state: HabitState): string` (metrics summary + `week_log` + compact `[STATE]` JSON)

- [ ] **Step 1 (RED):** Write tests for export/import key fidelity, malformed JSON rejection, AI patch Boss HP reset (`hp: 0` → `hp: max`), AI patch preserving EXP/Gold/HP/Shield/Streak, AI patch validation errors, and prompt builders.
- [ ] **Step 2:** Run `npm test` — confirm RED.
- [ ] **Step 3 (GREEN):** Implement `src/engine/storage.ts`.
- [ ] **Step 4:** Run `npm test` — confirm GREEN.
- [ ] **Step 5:** Commit.

### Task 5: Mobile-first Dark RPG UI
**Files:**
- Create: `src/components/HeaderHUD.tsx`
- Create: `src/components/TodayTab.tsx`
- Create: `src/components/ShopTab.tsx`
- Create: `src/components/BridgeTab.tsx`
- Create: `src/components/Dialogs.tsx` (native `<dialog>`: SOS, Chest 1d6 Dice Roll, Catch-up Gap Detection, Reset Confirmation, Pause Dialog)
- Create: `src/components/Toast.tsx`
- Modify: `src/App.tsx`, `src/main.tsx`

- [ ] Header HUD: compact top summary (Level + title badge, EXP bar, HP bar, Gold, Shields, Streak, Boss tuần HP bar + status).
- [ ] Accessible bottom/top tab bar (`role="tablist"`, `aria-selected`, 44px+ touch targets) switching `Hôm nay`, `Shop`, `Cầu nối`.
- [ ] `Hôm nay` tab: active Wildcard / Buff / Pause chips, `UNDO` button (1-step snapshot), today's scheduled habits with 1-tap `OK` / `NHỎ` / `MISS` / `SOS` buttons, Boss Quests list with `DONE` / `MISS`, summary status card + `PAUSE`/`RESUME` trigger + pending mystery chest opener if dropped by Perfect Day / Boss kill.
- [ ] `Shop` tab: 3 game items (buy deducts Gold, applies effect, opens 1d6 dice modal for Rương) + 3 real-life rewards.
- [ ] `Cầu nối` tab: Copy Boss Quest → Google Tasks, Copy Báo cáo Tuần (WEEKLY/EVOLVE), Nhập gói AI (Patch Boss/Quest) with inline validation feedback, Export/Import `[STATE]` JSON, Reset Seed 25/12/2026 (with native `<dialog>` confirmation).
- [ ] `Catch-up Gap Detection` native `<dialog>` opens automatically whenever `diff > 1` on load.
- [ ] Native `<dialog>` elements follow modern web guidance (closedby fallback, backdrop click light dismiss, scroll lock via CSS `:modal`).
- [ ] Commit UI.

### Task 6: Verification Before Completion & Push
- [ ] Run `npm test` and read full output (must be 0 failures).
- [ ] Run `npm run build` and read full output (must exit 0).
- [ ] Verify `dist/index.html` uses relative `./` paths and no `sw.js` exists.
- [ ] Check `git status` and commit everything cleanly, then push to `origin main`.
