import {
  BOSS_HP_PER_ACTIVE_DAY,
  BOSS_KILL_CHESTS,
  BOSS_KILL_EXP,
  BOSS_KILL_GOLD,
  BOSS_QUEST_TABLE,
  BOSS_SUNDAY_COUNTER_HP,
  BREAK_STREAK_PENALTY_HP,
  B_DAY,
  CRIT_CHANCE,
  CRIT_MULTIPLIER,
  CUTOFF_HOUR,
  E_DAY,
  GAME_SHOP_ITEMS,
  GRACE_PENALTY_HP,
  G_DAY,
  MAX_HABIT_HP_PENALTY,
  MAX_PAUSE_DAYS_PER_MONTH,
  MAX_QUEST_HP_PENALTY,
  MYSTERY_CHEST_V32,
  PERFECT_BONUS_EXP,
  PERFECT_BONUS_GOLD,
  PERFECT_CHEST_CHANCE,
  PERFECT_STREAK_HEAL_EVERY,
  PERFECT_STREAK_HEAL_HP,
  SHIELD_INTERVAL_STREAK,
  SHIELD_OVERFLOW_GOLD,
  SHIELD_OVERFLOW_HP,
  WILDCARD_CHANCE,
  WILDCARD_EVENTS,
  WEIGHT_BY_DIFF,
  getWildcardSpec,
  getXpNext,
} from './rules';
import type {
  BossQuest,
  CheckinNote,
  CheckinStatus,
  ChestRollResult,
  EngineResult,
  GapDayChoice,
  Habit,
  HabitDraft,
  HabitState,
  QuestDifficulty,
  QuestOutcome,
  RewardDraft,
  RuntimeMeta,
  WeekLogEntry,
  WeeklySummary,
  WildcardEventId,
} from './types';

export type RngFn = () => number;

export function roundHalfUp(n: number): number {
  return Math.floor(n + 0.5 + 1e-9);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateDDMMYYYY(d: Date): string {
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function parseDateDDMMYYYY(s: string): Date {
  const [dd, mm, yyyy] = s.split('/').map(Number);
  return new Date(yyyy, mm - 1, dd, 12, 0, 0, 0);
}

export function formatMonthMMYYYY(d: Date): string {
  return `${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function diffDaysDDMMYYYY(fromStr: string, toStr: string): number {
  const a = parseDateDDMMYYYY(fromStr);
  const b = parseDateDDMMYYYY(toStr);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

export function addDaysDDMMYYYY(dateStr: string, days: number): string {
  const d = parseDateDDMMYYYY(dateStr);
  d.setDate(d.getDate() + days);
  return formatDateDDMMYYYY(d);
}

/**
 * Returns effective date in dd/mm/yyyy respecting 03:00 cutoff.
 */
export function getEffectiveDate(now: Date = new Date()): string {
  const d = new Date(now.getTime());
  if (d.getHours() < CUTOFF_HOUR) {
    d.setDate(d.getDate() - 1);
  }
  return formatDateDDMMYYYY(d);
}

const DAY_TOKEN_BY_JS_DAY: Record<number, string> = {
  0: 'CN',
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
};

export function getDayLabelVN(dateStr: string): string {
  return DAY_TOKEN_BY_JS_DAY[parseDateDDMMYYYY(dateStr).getDay()] ?? '';
}

export function isHabitScheduledOn(habit: Habit, dateStr: string): boolean {
  const sched = habit.schedule.trim().toUpperCase();
  if (sched === '7/7' || sched === 'DAILY' || sched === 'HÀNG NGÀY') return true;
  if (sched.includes('/TUẦN') || sched.includes('WEEKLY')) return true;
  const dayToken = DAY_TOKEN_BY_JS_DAY[parseDateDDMMYYYY(dateStr).getDay()];
  const tokens = sched
    .split(/[\s,\-/]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  return tokens.includes(dayToken);
}

export function getScheduledHabitsForDate(
  state: HabitState,
  dateStr: string,
  hiddenHabitIds: readonly number[] = [],
): Habit[] {
  const hiddenSet = new Set(hiddenHabitIds);
  return state.habits.filter((h) => !hiddenSet.has(h.id) && isHabitScheduledOn(h, dateStr));
}

export interface HabitBudgetLine {
  exp: number;
  gold: number;
  bossDmg: number;
  hpPenalty: number;
}

export type HabitBudgetEntry = Record<CheckinStatus, HabitBudgetLine>;

function compensateValues(habits: Habit[], totalBudget: number, factor: number): Record<number, number> {
  const out: Record<number, number> = {};
  if (habits.length === 0) return out;

  const totalWeight = habits.reduce((sum, h) => sum + h.weight, 0);
  if (totalWeight <= 0) return out;

  let sum = 0;
  let anchorHabit = habits[0];
  for (const h of habits) {
    const val = roundHalfUp(totalBudget * (h.weight / totalWeight) * factor);
    out[h.id] = val;
    sum += val;
    if (h.weight > anchorHabit.weight || (h.weight === anchorHabit.weight && h.id < anchorHabit.id)) {
      anchorHabit = h;
    }
  }

  const target = roundHalfUp(totalBudget * factor);
  const offset = target - sum;
  if (offset !== 0) {
    out[anchorHabit.id] = Math.max(0, out[anchorHabit.id] + offset);
  }
  return out;
}

/**
 * Computes exact normalized daily point table with v3.1 rounding compensation
 * applied to the highest-weight habit present in S_d.
 */
export function getDailyBudgetTable(habitsForDay: Habit[]): Record<number, HabitBudgetEntry> {
  const expOk = compensateValues(habitsForDay, E_DAY, 1);
  const goldOk = compensateValues(habitsForDay, G_DAY, 1);
  const bossOk = compensateValues(habitsForDay, B_DAY, 1);

  const expNho = compensateValues(habitsForDay, E_DAY, 0.5);
  const goldNho = compensateValues(habitsForDay, G_DAY, 0.5);
  const bossNho = compensateValues(habitsForDay, B_DAY, 0.5);

  const hpMiss = compensateValues(habitsForDay, MAX_HABIT_HP_PENALTY, 1);

  const table: Record<number, HabitBudgetEntry> = {};
  for (const h of habitsForDay) {
    table[h.id] = {
      OK: { exp: expOk[h.id] ?? 0, gold: goldOk[h.id] ?? 0, bossDmg: bossOk[h.id] ?? 0, hpPenalty: 0 },
      NHỎ: {
        exp: expNho[h.id] ?? 0,
        gold: goldNho[h.id] ?? 0,
        bossDmg: bossNho[h.id] ?? 0,
        hpPenalty: 0,
      },
      MISS: { exp: 0, gold: 0, bossDmg: 0, hpPenalty: hpMiss[h.id] ?? 0 },
    };
  }
  return table;
}

export function applyLevelMilestonePerks(state: HabitState, newLv: number): string[] {
  const notes: string[] = [];
  if (newLv >= 3 && state.level_perks.bonus_dmg < 2) {
    state.level_perks.bonus_dmg = 2;
    notes.push('Mốc Lv.3: +2 sát thương Boss/ngày');
  }
  if (newLv >= 5 && state.shields_max < 3) {
    state.shields_max = 3;
    notes.push('Mốc Lv.5: Trần Khiên tăng lên 3/3 & mở slot thói quen #4');
  }
  if (newLv >= 7 && state.hp_max < 120) {
    state.hp_max = 120;
    notes.push('Mốc Lv.7: HP tối đa tăng lên 120');
  }
  if (newLv >= 10) {
    if (state.level_perks.bonus_dmg < 4) {
      state.level_perks.bonus_dmg = 4;
      notes.push('Mốc Lv.10: +4 sát thương Boss/ngày');
    }
    if (state.level_perks.lvl_gold < 50) {
      state.level_perks.lvl_gold = 50;
      notes.push('Mốc Lv.10: Thưởng lên cấp tăng lên +50G');
    }
  }
  return notes;
}

/**
 * Pure rollover EXP function handling multi-level jumps cleanly.
 */
export function applyXpAndRollover(input: HabitState, amount: number): HabitState {
  const state = structuredClone(input);
  state.xp += amount;
  let xpNext = getXpNext(state.lv);

  while (state.xp >= xpNext) {
    state.xp -= xpNext;
    state.lv += 1;
    applyLevelMilestonePerks(state, state.lv);
    state.hp = state.hp_max;
    const rewardGold = state.lv >= 10 ? 50 : 30;
    state.gold += rewardGold;
    xpNext = getXpNext(state.lv);
  }

  state.xp_next = xpNext;
  return state;
}

/**
 * KO rule (v3.1): when hp <= 0, drop 1 level (min 1), reset XP/Gold to 0, restore full HP.
 */
export function applyKoIfNeeded(input: HabitState): { state: HabitState; koTriggered: boolean } {
  const state = structuredClone(input);
  if (state.hp > 0) {
    return { state, koTriggered: false };
  }

  state.lv = Math.max(1, state.lv - 1);
  state.xp = 0;
  state.xp_next = getXpNext(state.lv);
  state.gold = 0;
  state.hp = state.hp_max;
  state.grace_active = false;
  state.perfect_streak = 0;
  return { state, koTriggered: true };
}

export function grantShield(input: HabitState): { state: HabitState; overflow: boolean } {
  const state = structuredClone(input);
  if (state.shields < state.shields_max) {
    state.shields += 1;
    return { state, overflow: false };
  }
  state.gold += SHIELD_OVERFLOW_GOLD;
  state.hp = Math.min(state.hp_max, state.hp + SHIELD_OVERFLOW_HP);
  return { state, overflow: true };
}

function addAchievement(state: HabitState, name: string, events: string[]): void {
  if (!state.achievements.includes(name)) {
    state.achievements.push(name);
    events.push(`🏆 Mở khóa huy hiệu: ${name}!`);
  }
}

function applyStreakAchievements(
  state: HabitState,
  prevStreak: number,
  wasMissedBefore: boolean,
  events: string[],
): void {
  if (state.streak > prevStreak && state.streak > 0 && state.streak % SHIELD_INTERVAL_STREAK === 0) {
    const granted = grantShield(state);
    state.shields = granted.state.shields;
    state.gold = granted.state.gold;
    state.hp = granted.state.hp;
    events.push(
      granted.overflow
        ? `🛡️ Tràn Khiên ở mốc Streak ${state.streak}! Quy đổi +${SHIELD_OVERFLOW_GOLD}G & +${SHIELD_OVERFLOW_HP} HP`
        : `🛡️ Chạm mốc Streak ${state.streak}! Thưởng +1 Khiên (${state.shields}/${state.shields_max})`,
    );
  }

  if (state.had_break && state.streak > state.best_streak) {
    addAchievement(state, 'PHÁ KỶ LỤC', events);
  }
  if (state.streak > state.best_streak) {
    state.best_streak = state.streak;
  }

  if (state.streak >= 3) addAchievement(state, 'KHỞI ĐỘNG', events);
  if (state.streak >= 7) addAchievement(state, 'TUẦN ĐẦU TIÊN', events);
  if (state.streak >= 21) addAchievement(state, 'VƯỢT BỠ NGỠ', events);
  if (state.streak >= 42) addAchievement(state, 'VỮNG VÀNG', events);
  if (state.streak >= 66) addAchievement(state, 'CỦNG CỐ TỰ ĐỘNG', events);
  if (state.streak >= 100) addAchievement(state, 'THUẦN THỤC', events);
  if (wasMissedBefore && state.streak >= prevStreak) addAchievement(state, 'COMEBACK', events);
  if (state.perfect_total >= 7) addAchievement(state, 'CHIẾN BINH PERFECT', events);
}

function applyBossDamage(
  state: HabitState,
  meta: RuntimeMeta,
  dmg: number,
  events: string[],
): boolean {
  if (dmg <= 0 || state.boss.hp <= 0) return false;
  state.boss.hp = Math.max(0, state.boss.hp - dmg);
  if (state.boss.hp === 0) {
    state.boss.cleared += 1;
    state.gold += BOSS_KILL_GOLD;
    meta.pendingChestCount += BOSS_KILL_CHESTS;
    const afterXp = applyXpAndRollover(state, BOSS_KILL_EXP);
    Object.assign(state, afterXp);
    events.push(
      `⚔️ Hạ gục Boss "${state.boss.name}"! +${BOSS_KILL_EXP} EXP, +${BOSS_KILL_GOLD}G, +${BOSS_KILL_CHESTS} Rương Bí Ấn`,
    );
    addAchievement(state, 'THỢ SĂN BOSS', events);
    return true;
  }
  return false;
}

export function rollWildcardEvent(rng: RngFn = Math.random): WildcardEventId | null {
  const roll = rng();
  if (roll >= WILDCARD_CHANCE) return null;
  const idx = Math.min(WILDCARD_EVENTS.length - 1, Math.floor(roll / (WILDCARD_CHANCE / 3)));
  return WILDCARD_EVENTS[idx].id;
}

export function rollMysteryChest(
  input: HabitState,
  rng: RngFn = Math.random,
  doubled = false,
): { state: HabitState; chestRoll: ChestRollResult; events: string[] } {
  let state = structuredClone(input);
  const dieNum = (Math.floor(rng() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
  const face = MYSTERY_CHEST_V32[dieNum - 1];
  const mult = doubled ? 2 : 1;
  const events: string[] = [];
  let rewardText = '';

  switch (dieNum) {
    case 1: {
      const g = 15 * mult;
      state.gold += g;
      rewardText = `+${g} Gold`;
      break;
    }
    case 2: {
      const xp = 15 * mult;
      state = applyXpAndRollover(state, xp);
      rewardText = `+${xp} EXP`;
      break;
    }
    case 3: {
      for (let i = 0; i < mult; i++) {
        state.buffs.push('Bùa Đỡ Đòn');
      }
      rewardText = mult === 2 ? 'x2 Bùa Đỡ Đòn' : 'Bùa Đỡ Đòn';
      break;
    }
    case 4: {
      if (state.hp >= state.hp_max) {
        const g = 10 * mult;
        state.gold += g;
        rewardText = `HP đầy → +${g} Gold`;
      } else {
        const heal = 10 * mult;
        state.hp = Math.min(state.hp_max, state.hp + heal);
        rewardText = `+${heal} HP`;
      }
      break;
    }
    case 5: {
      for (let i = 0; i < mult; i++) {
        state.buffs.push('Thẻ x2 Vàng');
      }
      rewardText = mult === 2 ? 'x2 Thẻ x2 Vàng' : 'Thẻ x2 Vàng';
      break;
    }
    case 6: {
      if (state.shields >= state.shields_max) {
        const g = 40 * mult;
        state.gold += g;
        rewardText = `Khiên đầy → +${g} Gold`;
      } else {
        let added = 0;
        for (let i = 0; i < mult; i++) {
          const g = grantShield(state);
          state = g.state;
          if (!g.overflow) added += 1;
        }
        rewardText =
          mult === 2 && added < 2
            ? `+${added} Khiên (tràn quy đổi Gold/HP)`
            : `+${added} Khiên`;
      }
      break;
    }
  }

  events.push(`🎁 Rương 1d6 = ${dieNum}: ${rewardText}${doubled ? ' (Boss Cuồng Nộ x2)' : ''}`);
  return {
    state,
    chestRoll: {
      die: dieNum,
      label: face.label,
      rewardText,
      doubled,
    },
    events,
  };
}

export function openPendingChest(
  inputState: HabitState,
  inputMeta: RuntimeMeta,
  rng: RngFn = Math.random,
): EngineResult {
  const state = structuredClone(inputState);
  const meta = structuredClone(inputMeta);
  if (meta.pendingChestCount <= 0) {
    return { state, meta, events: ['Không có Rương Bí Ấn nào chờ mở.'] };
  }
  meta.pendingChestCount -= 1;
  const doubled = meta.activeWildcard === 'BOSS_CUONG_NO' && meta.activeWildcardDate === state.today;
  const rolled = rollMysteryChest(state, rng, doubled);
  return {
    state: rolled.state,
    meta,
    chestRoll: rolled.chestRoll,
    events: rolled.events,
  };
}

export function ensureTodayLog(state: HabitState, dateStr: string): HabitState {
  const next = structuredClone(inputOrSelf(state));
  const scheduled = getScheduledHabitsForDate(next, dateStr);
  const newLog: Record<string, string> = {};
  for (const h of scheduled) {
    const existing = next.today_log[String(h.id)];
    newLog[String(h.id)] =
      existing === 'OK' || existing === 'NHỎ' || existing === 'MISS' ? existing : 'PENDING';
  }
  next.today_log = newLog;
  return next;
}

function inputOrSelf<T>(v: T): T {
  return v;
}

export function isPausedOnDate(state: HabitState, dateStr: string): boolean {
  if (!state.pause_until) return false;
  return diffDaysDDMMYYYY(dateStr, state.pause_until) >= 0;
}

export function finalizeDay(
  inputState: HabitState,
  inputMeta: RuntimeMeta,
  rng: RngFn = Math.random,
): EngineResult {
  let state = structuredClone(inputState);
  const meta = structuredClone(inputMeta);
  const events: string[] = [];

  if (meta.dayFinalizedDate === state.today) {
    return { state, meta, events };
  }

  const scheduled = getScheduledHabitsForDate(state, state.today);
  if (scheduled.length === 0) {
    meta.dayFinalizedDate = state.today;
    return { state, meta, events: ['Ngày nghỉ hoàn toàn — giữ nguyên chỉ số.'] };
  }

  const statuses = scheduled.map((h) => String(state.today_log[String(h.id)] ?? 'PENDING'));
  if (statuses.some((s) => s === 'PENDING')) {
    return { state, meta, events };
  }

  const prevLv = state.lv;
  const prevStreak = state.streak;
  const wasMissed = state.prev_day_missed || state.grace_active;
  const okCount = statuses.filter((s) => s === 'OK').length;
  const nhoCount = statuses.filter((s) => s === 'NHỎ').length;
  const missCount = statuses.filter((s) => s === 'MISS').length;
  const paused = isPausedOnDate(state, state.today);
  let perfect = false;
  let koTriggered = false;

  if (missCount === 0 && okCount === scheduled.length) {
    // Perfect Day
    perfect = true;
    state = applyXpAndRollover(state, PERFECT_BONUS_EXP);
    state.gold += PERFECT_BONUS_GOLD;
    state.streak += 1;
    state.grace_active = false;
    state.prev_day_missed = false;
    state.perfect_total += 1;
    state.perfect_streak += 1;
    events.push(`✨ Perfect Day! +${PERFECT_BONUS_EXP} EXP, +${PERFECT_BONUS_GOLD}G`);

    if (state.perfect_streak >= PERFECT_STREAK_HEAL_EVERY) {
      state.hp = Math.min(state.hp_max, state.hp + PERFECT_STREAK_HEAL_HP);
      state.perfect_streak = 0;
      events.push(`💚 3 ngày Perfect liên tiếp! Hồi +${PERFECT_STREAK_HEAL_HP} HP (reset bộ đếm 0/3)`);
    }

    if (rng() < PERFECT_CHEST_CHANCE) {
      meta.pendingChestCount += 1;
      events.push('🎁 Perfect Day rơi thêm +1 Rương Bí Ấn!');
    }

    applyStreakAchievements(state, prevStreak, wasMissed, events);
  } else if (missCount === 0 && nhoCount > 0) {
    // All completed with at least one NHỎ
    state.streak += 1;
    state.grace_active = false;
    state.prev_day_missed = false;
    state.perfect_streak = 0;
    events.push(`👍 Hoàn thành đủ lịch (${okCount} OK, ${nhoCount} NHỎ) — giữ nhịp Streak ${state.streak}!`);
    applyStreakAchievements(state, prevStreak, wasMissed, events);
  } else if (paused) {
    // Protected by PAUSE
    state.perfect_streak = 0;
    events.push('⏸️ Đang trong kỳ PAUSE — đóng băng Streak & không trừ HP.');
  } else if (missCount === scheduled.length) {
    // 100% MISS -> 2-layer Shield / GRACE
    state.perfect_streak = 0;
    if (state.shields >= 1) {
      state.shields -= 1;
      state.prev_day_missed = true;
      events.push(`🛡️ Khiên tự kích hoạt! 0 HP mất, giữ nguyên Streak ${state.streak} (còn ${state.shields}/${state.shields_max})`);
    } else if (!state.grace_active) {
      state.hp = Math.max(0, state.hp - GRACE_PENALTY_HP);
      state.grace_active = true;
      state.prev_day_missed = true;
      events.push(`⚠️ Ngày Ân hạn (GRACE): -${GRACE_PENALTY_HP} HP, đóng băng Streak ${state.streak}`);
    } else {
      state.hp = Math.max(0, state.hp - BREAK_STREAK_PENALTY_HP);
      state.streak = 0;
      state.grace_active = false;
      state.prev_day_missed = true;
      state.had_break = true;
      events.push(`💔 Gãy chuỗi! -${BREAK_STREAK_PENALTY_HP} HP, Streak reset về 0`);
    }
  } else {
    // Mixed partial check-in: >=1 OK/NHỎ and >=1 MISS
    const table = getDailyBudgetTable(scheduled);
    const rawPenalty = scheduled.reduce((sum, h) => {
      return state.today_log[String(h.id)] === 'MISS' ? sum + table[h.id].MISS.hpPenalty : sum;
    }, 0);
    const hpLoss = Math.min(MAX_HABIT_HP_PENALTY, rawPenalty);
    state.hp = Math.max(0, state.hp - hpLoss);
    state.perfect_streak = 0;
    state.grace_active = false;
    state.prev_day_missed = true;
    events.push(`📉 Check-in lẻ (${missCount} MISS): -${hpLoss} HP, đóng băng Streak ${state.streak}`);
    if (okCount + nhoCount > 0 && wasMissed) {
      addAchievement(state, 'COMEBACK', events);
    }
  }

  const koCheck = applyKoIfNeeded(state);
  state = koCheck.state;
  koTriggered = koCheck.koTriggered;
  if (koTriggered) {
    events.push('😵 KO! HP về 0 — hồi đầy HP, reset Gold/XP, lùi 1 Level. Hôm nay nghỉ ngơi và bắt đầu nhẹ lại.');
  }

  // Save day summary in week_log
  const logEntry: WeekLogEntry = { ...(state.week_log[state.today] ?? {}) };
  for (const h of scheduled) {
    logEntry[String(h.id)] = state.today_log[String(h.id)];
  }
  logEntry.perfect = perfect;
  state.week_log[state.today] = logEntry;
  state.last_date = state.today;
  meta.dayFinalizedDate = state.today;

  return {
    state,
    meta,
    events,
    koTriggered,
    leveledUp: state.lv > prevLv,
  };
}

/**
 * Checks in a single habit for state.today. Enforces bonus_dmg at most ONCE per day.
 */
export function checkinHabit(
  inputState: HabitState,
  inputMeta: RuntimeMeta,
  habitId: number,
  status: CheckinStatus,
  rng: RngFn = Math.random,
): EngineResult {
  let state = structuredClone(inputState);
  let meta = structuredClone(inputMeta);
  const events: string[] = [];

  const scheduled = getScheduledHabitsForDate(state, state.today);
  const habit = scheduled.find((h) => h.id === habitId);
  if (!habit) {
    return { state, meta, events: ['Thói quen này không có lịch chạy hôm nay.'] };
  }

  const currentEntry = state.today_log[String(habitId)];
  if (currentEntry === 'OK' || currentEntry === 'NHỎ' || currentEntry === 'MISS') {
    return { state, meta, events: ['Thói quen này đã được check-in hôm nay. Dùng UNDO nếu bấm nhầm.'] };
  }

  const prevLv = state.lv;
  const table = getDailyBudgetTable(scheduled);
  const line = table[habitId][status];
  let crit: EngineResult['crit'];
  let bossDefeated = false;

  state.today_log[String(habitId)] = status;

  if (status === 'OK') habit.stats.ok += 1;
  else if (status === 'NHỎ') habit.stats.nho += 1;
  else habit.stats.miss += 1;

  if (status !== 'MISS') {
    let earnedExp = line.exp;
    let earnedGold = line.gold;
    let bossDmg = line.bossDmg;

    // Active wildcard multipliers
    const activeWc = meta.activeWildcardDate === state.today ? meta.activeWildcard : null;
    if (activeWc === 'CON_MUA_VANG') {
      earnedGold = roundHalfUp(earnedGold * 1.5);
    }
    if (activeWc === 'NGAY_DO_LUA') {
      bossDmg *= 2;
    }

    // Thẻ x2 Vàng on OK
    if (status === 'OK') {
      const cardIdx = state.buffs.indexOf('Thẻ x2 Vàng');
      if (cardIdx !== -1) {
        state.buffs.splice(cardIdx, 1);
        earnedGold *= 2;
        events.push('🃏 Đã dùng Thẻ x2 Vàng cho món OK này!');
      }
    }

    // Crit 20% on OK
    if (status === 'OK' && rng() < CRIT_CHANCE) {
      if (rng() < 0.5) {
        earnedGold = roundHalfUp(earnedGold * CRIT_MULTIPLIER);
        crit = { kind: 'gold', label: 'CRIT x1.5 Gold!' };
        events.push('⚡ Bạo kích (Crit 20%): x1.5 Gold!');
      } else {
        bossDmg = roundHalfUp(bossDmg * CRIT_MULTIPLIER);
        crit = { kind: 'boss', label: 'CRIT x1.5 Dmg!' };
        events.push('⚡ Bạo kích (Crit 20%): x1.5 sát thương Boss!');
      }
    }

    // level_perks.bonus_dmg MUST be applied at most ONCE per day
    let bonusApplied = 0;
    if (state.level_perks.bonus_dmg > 0 && meta.bonusDmgAppliedDate !== state.today && state.boss.hp > 0) {
      bonusApplied = state.level_perks.bonus_dmg;
      bossDmg += bonusApplied;
      meta.bonusDmgAppliedDate = state.today;
    }

    state = applyXpAndRollover(state, earnedExp);
    state.gold += earnedGold;
    bossDefeated = applyBossDamage(state, meta, bossDmg, events);

    events.unshift(
      `${status === 'OK' ? '✅' : '🌱'} #${habit.id} ${status}: +${earnedExp} EXP, +${earnedGold}G` +
        (bossDmg > 0 ? `, -${bossDmg} HP Boss${bonusApplied ? ` (gồm +${bonusApplied} bonus_dmg)` : ''}` : ''),
    );
  } else {
    events.push(`❌ #${habit.id} MISS (chờ chốt cuối ngày để tính phạt HP/GRACE)`);
  }

  state.last_date = state.today;

  // Auto finalize day when all scheduled habits are recorded
  const allDone = scheduled.every((h) => {
    const val = state.today_log[String(h.id)];
    return val === 'OK' || val === 'NHỎ' || val === 'MISS';
  });

  let koTriggered = false;
  if (allDone) {
    const fin = finalizeDay(state, meta, rng);
    state = fin.state;
    meta = fin.meta;
    koTriggered = Boolean(fin.koTriggered);
    events.push(...fin.events);
  }

  return {
    state,
    meta,
    events,
    crit,
    bossDefeated,
    koTriggered,
    leveledUp: state.lv > prevLv,
  };
}

export function resolveBossQuest(
  inputState: HabitState,
  inputMeta: RuntimeMeta,
  questId: string,
  outcome: QuestOutcome,
  _rng: RngFn = Math.random,
): EngineResult {
  let state = structuredClone(inputState);
  const meta = structuredClone(inputMeta);
  const events: string[] = [];

  const quest = state.boss_quests.find((q) => q.id === questId);
  if (!quest) return { state, meta, events: ['Không tìm thấy Boss Quest.'] };
  if (quest.status === 'OK' || quest.status === 'MISS') {
    return { state, meta, events: ['Boss Quest này đã xử lý xong.'] };
  }

  const spec = BOSS_QUEST_TABLE[quest.diff];
  const prevLv = state.lv;
  let bossDefeated = false;
  let koTriggered = false;

  if (outcome === 'DONE') {
    quest.status = 'OK';
    state = applyXpAndRollover(state, spec.exp);
    state.gold += spec.gold;
    bossDefeated = applyBossDamage(state, meta, spec.bossDmg, events);
    events.unshift(
      `⚔️ Hoàn thành Quest ${quest.id} (${quest.diff}): +${spec.exp} EXP, +${spec.gold}G, -${spec.bossDmg} HP Boss`,
    );
    state.week_log[state.today] = {
      ...(state.week_log[state.today] ?? {}),
      [quest.id]: 'OK',
    };
  } else {
    quest.status = 'MISS';
    if (meta.questHpLostDate !== state.today) {
      meta.questHpLostDate = state.today;
      meta.questHpLostAmount = 0;
    }
    const remainingCap = Math.max(0, MAX_QUEST_HP_PENALTY - meta.questHpLostAmount);
    const actualLoss = Math.min(remainingCap, spec.hpPenalty);
    meta.questHpLostAmount += actualLoss;
    state.hp = Math.max(0, state.hp - actualLoss);
    events.push(
      actualLoss < spec.hpPenalty
        ? `💢 Trượt Quest ${quest.id}: -${actualLoss} HP (chạm trần phạt quest -${MAX_QUEST_HP_PENALTY} HP/ngày)`
        : `💢 Trượt Quest ${quest.id}: -${actualLoss} HP`,
    );
    state.week_log[state.today] = {
      ...(state.week_log[state.today] ?? {}),
      [quest.id]: 'MISS',
    };

    const koCheck = applyKoIfNeeded(state);
    state = koCheck.state;
    koTriggered = koCheck.koTriggered;
    if (koTriggered) {
      events.push('😵 KO do mất hết HP! Hồi đầy HP, reset Gold/XP, lùi 1 Level.');
    }
  }

  return {
    state,
    meta,
    events,
    bossDefeated,
    koTriggered,
    leveledUp: state.lv > prevLv,
  };
}

export function buyGameItem(
  inputState: HabitState,
  inputMeta: RuntimeMeta,
  itemId: 'potion' | 'shield' | 'chest',
  rng: RngFn = Math.random,
): EngineResult {
  let state = structuredClone(inputState);
  const meta = structuredClone(inputMeta);
  const item = GAME_SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) return { state, meta, events: ['Vật phẩm không tồn tại.'] };
  if (state.gold < item.cost) {
    return { state, meta, events: [`Không đủ Gold! Cần ${item.cost}G (hiện có ${state.gold}G).`] };
  }

  if (itemId === 'potion') {
    if (state.hp >= state.hp_max) {
      return { state, meta, events: ['HP đang đầy, không cần mua Bình Máu.'] };
    }
    state.gold -= item.cost;
    state.hp = Math.min(state.hp_max, state.hp + 30);
    return { state, meta, events: [`🧪 Đã mua Bình Máu (-${item.cost}G) → HP ${state.hp}/${state.hp_max}`] };
  }

  if (itemId === 'shield') {
    if (state.shields >= state.shields_max) {
      return { state, meta, events: [`Khiên đã đầy (${state.shields}/${state.shields_max}).`] };
    }
    state.gold -= item.cost;
    state.shields += 1;
    return {
      state,
      meta,
      events: [`🛡️ Đã mua Khiên Dự Phòng (-${item.cost}G) → ${state.shields}/${state.shields_max}`],
    };
  }

  state.gold -= item.cost;
  const doubled = meta.activeWildcard === 'BOSS_CUONG_NO' && meta.activeWildcardDate === state.today;
  const rolled = rollMysteryChest(state, rng, doubled);
  return {
    state: rolled.state,
    meta,
    chestRoll: rolled.chestRoll,
    events: [`🎲 Mua Rương Ngẫu Nhiên (-${item.cost}G)`, ...rolled.events],
  };
}

export function buyRealReward(
  inputState: HabitState,
  rewardId: number,
): { state: HabitState; events: string[]; ok: boolean } {
  const state = structuredClone(inputState);
  const reward = state.rewards.find((r) => r.id === rewardId);
  if (!reward) return { state, events: ['Không tìm thấy phần thưởng.'], ok: false };
  if (state.gold < reward.cost) {
    return {
      state,
      events: [`Chưa đủ Gold để đổi "${reward.name}" (cần ${reward.cost}G).`],
      ok: false,
    };
  }
  state.gold -= reward.cost;
  return {
    state,
    events: [`🎉 Đã đổi thưởng "${reward.name}" (-${reward.cost}G)! Tận hưởng xứng đáng.`],
    ok: true,
  };
}

export function applyPause(
  inputState: HabitState,
  untilDateStr: string,
  reason = '',
): { state: HabitState; events: string[]; error?: string } {
  const state = structuredClone(inputState);
  const span = diffDaysDDMMYYYY(state.today, untilDateStr);
  if (Number.isNaN(span) || span < 0) {
    return { state, events: [], error: 'Ngày kết thúc PAUSE phải >= hôm nay (dd/mm/yyyy).' };
  }
  const days = span + 1;
  const currentMonth = formatMonthMMYYYY(parseDateDDMMYYYY(state.today));
  if (state.pause_month !== currentMonth) {
    state.pause_month = currentMonth;
    state.pause_used_month = 0;
  }
  if (state.pause_used_month + days > MAX_PAUSE_DAYS_PER_MONTH) {
    return {
      state,
      events: [],
      error: `Vượt hạn mức PAUSE (${state.pause_used_month}/${MAX_PAUSE_DAYS_PER_MONTH} ngày trong tháng ${currentMonth}).`,
    };
  }
  state.pause_used_month += days;
  state.pause_until = untilDateStr;
  return {
    state,
    events: [
      `⏸️ Đã bật PAUSE đến hết ${untilDateStr} (${days} ngày)${reason ? ` — ${reason}` : ''}`,
    ],
  };
}

export function resumePause(inputState: HabitState): HabitState {
  const state = structuredClone(inputState);
  state.pause_until = null;
  return state;
}

export function calcWeeklyBossHp(habits: Habit[], startDateStr: string): number {
  const start = parseDateDDMMYYYY(startDateStr);
  const jsDay = start.getDay(); // 0=CN, 1=T2 ...
  const daysLeftInclusive = jsDay === 0 ? 1 : 8 - jsDay;
  let activeDays = 0;
  for (let i = 0; i < daysLeftInclusive; i++) {
    const dStr = addDaysDDMMYYYY(startDateStr, i);
    if (habits.some((h) => isHabitScheduledOn(h, dStr))) {
      activeDays += 1;
    }
  }
  return activeDays * BOSS_HP_PER_ACTIVE_DAY;
}

export function detectDayTransition(
  state: HabitState,
  todayEff: string,
): { kind: 'same' | 'next' | 'gap'; gapDates: string[] } {
  const diff = diffDaysDDMMYYYY(state.last_date, todayEff);
  if (diff <= 0) return { kind: 'same', gapDates: [] };
  if (diff === 1) return { kind: 'next', gapDates: [] };

  const gapDates: string[] = [];
  for (let i = 1; i < diff; i++) {
    gapDates.push(addDaysDDMMYYYY(state.last_date, i));
  }
  return { kind: 'gap', gapDates };
}

function handleSundayBossCounter(state: HabitState, events: string[]): boolean {
  const prevDay = parseDateDDMMYYYY(state.today).getDay();
  if (prevDay !== 0 || state.boss.hp <= 0 || isPausedOnDate(state, state.today)) {
    return false;
  }

  const charmIdx = state.buffs.indexOf('Bùa Đỡ Đòn');
  if (charmIdx !== -1) {
    state.buffs.splice(charmIdx, 1);
    events.push(`🧿 Bùa Đỡ Đòn chặn đòn phản công -${BOSS_SUNDAY_COUNTER_HP} HP của Boss "${state.boss.name}"!`);
    return false;
  }

  if (state.shields >= 1) {
    state.shields -= 1;
    events.push(
      `🛡️ Khiên chặn đòn phản công -${BOSS_SUNDAY_COUNTER_HP} HP cuối Chủ nhật của Boss (còn ${state.shields}/${state.shields_max})!`,
    );
    return false;
  }

  state.hp = Math.max(0, state.hp - BOSS_SUNDAY_COUNTER_HP);
  events.push(`🐉 Boss "${state.boss.name}" phản công cuối Chủ nhật: -${BOSS_SUNDAY_COUNTER_HP} HP!`);
  const ko = applyKoIfNeeded(state);
  Object.assign(state, ko.state);
  if (ko.koTriggered) {
    events.push('😵 KO do đòn phản công của Boss! Hồi đầy HP, reset Gold/XP, lùi 1 Level.');
  }
  return ko.koTriggered;
}

/**
 * Transitions cleanly to a single next day (diff === 1), handling Sunday Boss counterattack
 * and rolling a fresh daily Wildcard event (15%).
 */
export function advanceToNextDay(
  inputState: HabitState,
  inputMeta: RuntimeMeta,
  targetDate: string,
  rng: RngFn = Math.random,
): EngineResult {
  let state = structuredClone(inputState);
  let meta = structuredClone(inputMeta);
  const events: string[] = [];

  if (meta.dayFinalizedDate !== state.today) {
    const scheduledOld = getScheduledHabitsForDate(state, state.today);
    const hasPending = scheduledOld.some((h) => (state.today_log[String(h.id)] ?? 'PENDING') === 'PENDING');
    if (hasPending) {
      for (const h of scheduledOld) {
        if ((state.today_log[String(h.id)] ?? 'PENDING') === 'PENDING') {
          state.today_log[String(h.id)] = 'MISS';
          h.stats.miss += 1;
        }
      }
      const fin = finalizeDay(state, meta, rng);
      state = fin.state;
      meta = fin.meta;
      events.push(...fin.events);
    }
  }

  const koFromBoss = handleSundayBossCounter(state, events);

  // Clear expired PAUSE
  if (state.pause_until && diffDaysDDMMYYYY(targetDate, state.pause_until) < 0) {
    state.pause_until = null;
  }
  // Reset monthly pause counter on month rollover
  const newMonth = formatMonthMMYYYY(parseDateDDMMYYYY(targetDate));
  if (state.pause_month !== newMonth) {
    state.pause_month = newMonth;
    state.pause_used_month = 0;
  }

  // Enter new day
  state.today = targetDate;
  state.last_date = targetDate;
  state.today_log = {};
  state = ensureTodayLog(state, targetDate);

  // Clear previous day's resolved boss quests, keep pending ones
  state.boss_quests = state.boss_quests.filter((q) => !q.status || q.status === 'PENDING');

  meta.bonusDmgAppliedDate = null;
  meta.dayFinalizedDate = null;
  meta.questHpLostDate = null;
  meta.questHpLostAmount = 0;

  const wc = rollWildcardEvent(rng);
  meta.activeWildcard = wc;
  meta.activeWildcardDate = targetDate;
  const wcSpec = getWildcardSpec(wc);
  if (wcSpec) {
    events.push(`🎲 Wildcard ngày mới: ${wcSpec.name} — ${wcSpec.effect}`);
  }

  return { state, meta, events, koTriggered: koFromBoss };
}

/**
 * Applies user-assigned outcomes for Catch-up Gap Detection days, then opens todayEff as PENDING.
 */
export function applyCatchUp(
  inputState: HabitState,
  inputMeta: RuntimeMeta,
  choices: GapDayChoice[],
  todayEff: string,
  rng: RngFn = Math.random,
): EngineResult {
  let state = structuredClone(inputState);
  let meta = structuredClone(inputMeta);
  const events: string[] = [];

  for (const choice of choices) {
    // Prepare the gap date
    state.today = choice.date;
    state.last_date = choice.date;
    state.today_log = {};
    state = ensureTodayLog(state, choice.date);
    meta.bonusDmgAppliedDate = null;
    meta.dayFinalizedDate = null;

    const scheduled = getScheduledHabitsForDate(state, choice.date);
    if (choice.action === 'PAUSE') {
      const m = formatMonthMMYYYY(parseDateDDMMYYYY(choice.date));
      if (state.pause_month !== m) {
        state.pause_month = m;
        state.pause_used_month = 0;
      }
      if (state.pause_used_month < MAX_PAUSE_DAYS_PER_MONTH) {
        state.pause_used_month += 1;
        events.push(`⏸️ ${choice.date}: PAUSE (${state.pause_used_month}/${MAX_PAUSE_DAYS_PER_MONTH})`);
        meta.dayFinalizedDate = choice.date;
        handleSundayBossCounter(state, events);
        continue;
      }
      events.push(`⚠️ ${choice.date}: hết hạn mức PAUSE (7/7), tính như MISS.`);
    }

    const mappedStatus: CheckinStatus =
      choice.action === 'OK' ? 'OK' : choice.action === 'NHỎ' ? 'NHỎ' : 'MISS';

    for (const h of scheduled) {
      const r = checkinHabit(state, meta, h.id, mappedStatus, rng);
      state = r.state;
      meta = r.meta;
      events.push(...r.events);
    }

    if (scheduled.length === 0) {
      meta.dayFinalizedDate = choice.date;
    }

    handleSundayBossCounter(state, events);
  }

  const entered = advanceToNextDay(state, meta, todayEff, rng);
  return {
    state: entered.state,
    meta: entered.meta,
    events: [...events, ...entered.events],
    koTriggered: entered.koTriggered,
  };
}

// ---------------------------------------------------------------------------
// Phase 2B Pure Helpers: CRUD, Boss Quests, Notes & Weekly Summary
// ---------------------------------------------------------------------------

export function addHabit(
  inputState: HabitState,
  draft: HabitDraft,
): { ok: true; state: HabitState; habit: Habit } | { ok: false; error: string } {
  const name = draft.name.trim();
  const schedule = draft.schedule.trim() || '7/7';
  if (!name) return { ok: false, error: 'Tên thói quen không được để trống.' };

  const next = structuredClone(inputState);
  const nextId = next.habits.reduce((max, h) => Math.max(max, h.id), 0) + 1;
  const habit: Habit = {
    id: nextId,
    name,
    schedule,
    diff: draft.diff,
    weight: WEIGHT_BY_DIFF[draft.diff],
    anchor: draft.anchor.trim(),
    mini: draft.mini.trim(),
    env_good: draft.env_good.trim(),
    env_bad: draft.env_bad.trim(),
    stats: { ok: 0, nho: 0, miss: 0 },
  };
  next.habits.push(habit);
  if (isHabitScheduledOn(habit, next.today) && !(String(habit.id) in next.today_log)) {
    next.today_log[String(habit.id)] = 'PENDING';
  }
  return { ok: true, state: next, habit };
}

export function updateHabit(
  inputState: HabitState,
  habitId: number,
  draft: HabitDraft,
): { ok: true; state: HabitState; habit: Habit } | { ok: false; error: string } {
  const name = draft.name.trim();
  const schedule = draft.schedule.trim() || '7/7';
  if (!name) return { ok: false, error: 'Tên thói quen không được để trống.' };

  const next = structuredClone(inputState);
  const idx = next.habits.findIndex((h) => h.id === habitId);
  if (idx === -1) return { ok: false, error: 'Không tìm thấy thói quen cần sửa.' };

  const existing = next.habits[idx];
  const updated: Habit = {
    ...existing,
    name,
    schedule,
    diff: draft.diff,
    weight: WEIGHT_BY_DIFF[draft.diff],
    anchor: draft.anchor.trim(),
    mini: draft.mini.trim(),
    env_good: draft.env_good.trim(),
    env_bad: draft.env_bad.trim(),
  };
  next.habits[idx] = updated;
  if (isHabitScheduledOn(updated, next.today) && !(String(updated.id) in next.today_log)) {
    next.today_log[String(updated.id)] = 'PENDING';
  }
  return { ok: true, state: next, habit: updated };
}

export function deleteHabit(
  inputState: HabitState,
  inputMeta: RuntimeMeta,
  habitId: number,
): { ok: true; state: HabitState; meta: RuntimeMeta } | { ok: false; error: string } {
  const next = structuredClone(inputState);
  const idx = next.habits.findIndex((h) => h.id === habitId);
  if (idx === -1) return { ok: false, error: 'Không tìm thấy thói quen cần xoá.' };

  next.habits.splice(idx, 1);
  if (next.today_log[String(habitId)] === 'PENDING') {
    delete next.today_log[String(habitId)];
  }
  const nextMeta = structuredClone(inputMeta);
  nextMeta.hiddenHabitIds = (nextMeta.hiddenHabitIds ?? []).filter((id) => id !== habitId);
  return { ok: true, state: next, meta: nextMeta };
}

export function toggleHabitHidden(inputMeta: RuntimeMeta, habitId: number): RuntimeMeta {
  const nextMeta = structuredClone(inputMeta);
  const current = new Set(nextMeta.hiddenHabitIds ?? []);
  if (current.has(habitId)) {
    current.delete(habitId);
  } else {
    current.add(habitId);
  }
  nextMeta.hiddenHabitIds = Array.from(current).sort((a, b) => a - b);
  return nextMeta;
}

export function addReward(
  inputState: HabitState,
  draft: RewardDraft,
): { ok: true; state: HabitState } | { ok: false; error: string } {
  const name = draft.name.trim();
  const cost = Math.round(Number(draft.cost));
  if (!name) return { ok: false, error: 'Tên phần thưởng không được để trống.' };
  if (!Number.isFinite(cost) || cost <= 0) {
    return { ok: false, error: 'Giá Gold phải là số nguyên dương.' };
  }

  const next = structuredClone(inputState);
  const nextId = next.rewards.reduce((max, r) => Math.max(max, r.id), 0) + 1;
  next.rewards.push({ id: nextId, name, tier: draft.tier, cost });
  return { ok: true, state: next };
}

export function updateReward(
  inputState: HabitState,
  rewardId: number,
  draft: RewardDraft,
): { ok: true; state: HabitState } | { ok: false; error: string } {
  const name = draft.name.trim();
  const cost = Math.round(Number(draft.cost));
  if (!name) return { ok: false, error: 'Tên phần thưởng không được để trống.' };
  if (!Number.isFinite(cost) || cost <= 0) {
    return { ok: false, error: 'Giá Gold phải là số nguyên dương.' };
  }

  const next = structuredClone(inputState);
  const idx = next.rewards.findIndex((r) => r.id === rewardId);
  if (idx === -1) return { ok: false, error: 'Không tìm thấy phần thưởng cần sửa.' };
  next.rewards[idx] = { id: rewardId, name, tier: draft.tier, cost };
  return { ok: true, state: next };
}

export function deleteReward(
  inputState: HabitState,
  rewardId: number,
): { ok: true; state: HabitState } | { ok: false; error: string } {
  const next = structuredClone(inputState);
  const idx = next.rewards.findIndex((r) => r.id === rewardId);
  if (idx === -1) return { ok: false, error: 'Không tìm thấy phần thưởng cần xoá.' };
  next.rewards.splice(idx, 1);
  return { ok: true, state: next };
}

export function addBossQuest(
  inputState: HabitState,
  title: string,
  diff: QuestDifficulty,
  due?: string,
): { ok: true; state: HabitState; quest: BossQuest } | { ok: false; error: string } {
  const cleanTitle = title.trim();
  if (!cleanTitle) return { ok: false, error: 'Tên Boss Quest không được để trống.' };

  const next = structuredClone(inputState);
  const existingIds = new Set(next.boss_quests.map((q) => q.id));
  let seq = next.boss_quests.length + 1;
  let id = `Q${seq++}`;
  while (existingIds.has(id)) {
    id = `Q${seq++}`;
  }
  const quest: BossQuest = {
    id,
    title: cleanTitle,
    diff,
    status: 'PENDING',
    due: due?.trim() || next.today,
  };
  next.boss_quests.push(quest);
  return { ok: true, state: next, quest };
}

export function removeBossQuest(inputState: HabitState, questId: string): HabitState {
  const next = structuredClone(inputState);
  next.boss_quests = next.boss_quests.filter((q) => q.id !== questId);
  return next;
}

export function upsertCheckinNote(
  inputMeta: RuntimeMeta,
  input: Omit<CheckinNote, 'id'>,
): RuntimeMeta {
  const reason = input.reason.trim();
  if (!reason) return inputMeta;

  const nextMeta = structuredClone(inputMeta);
  const notes = Array.isArray(nextMeta.notes) ? nextMeta.notes : [];
  const existingIdx = notes.findIndex(
    (n) => n.date === input.date && n.habitId === input.habitId,
  );
  const entry: CheckinNote = {
    id: `${input.date}-${input.habitId}`,
    date: input.date,
    habitId: input.habitId,
    habitName: input.habitName,
    status: input.status,
    reason,
  };
  if (existingIdx >= 0) {
    notes[existingIdx] = entry;
  } else {
    notes.push(entry);
  }
  // Keep latest 120 notes so localStorage stays compact
  nextMeta.notes = notes.slice(-120);
  return nextMeta;
}

export function computeWeeklySummary(
  state: HabitState,
  notes: readonly CheckinNote[] = [],
): WeeklySummary {
  const totalOk = state.habits.reduce((s, h) => s + h.stats.ok, 0);
  const totalNho = state.habits.reduce((s, h) => s + h.stats.nho, 0);
  const totalMiss = state.habits.reduce((s, h) => s + h.stats.miss, 0);
  const totalCheckins = totalOk + totalNho + totalMiss;

  const okPct = totalCheckins > 0 ? Math.round((totalOk / totalCheckins) * 100) : 0;
  const nhoPct = totalCheckins > 0 ? Math.round((totalNho / totalCheckins) * 100) : 0;
  const missPct = totalCheckins > 0 ? Math.round((totalMiss / totalCheckins) * 100) : 0;

  const logEntries = Object.values(state.week_log);
  const loggedDays = logEntries.length;
  const perfectDays = logEntries.filter((e) => e.perfect === true).length;

  let topIssueHabit: WeeklySummary['topIssueHabit'] = null;
  for (const h of state.habits) {
    const issueTotal = h.stats.miss + h.stats.nho;
    if (issueTotal === 0) continue;
    if (
      !topIssueHabit ||
      h.stats.miss > topIssueHabit.miss ||
      (h.stats.miss === topIssueHabit.miss && issueTotal > topIssueHabit.total)
    ) {
      topIssueHabit = {
        id: h.id,
        name: h.name,
        nho: h.stats.nho,
        miss: h.stats.miss,
        total: issueTotal,
      };
    }
  }

  const reasonCounts = new Map<string, { label: string; count: number }>();
  for (const n of notes) {
    const key = n.reason.trim().toLowerCase();
    if (!key) continue;
    const prev = reasonCounts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      reasonCounts.set(key, { label: n.reason.trim(), count: 1 });
    }
  }

  let topReason: WeeklySummary['topReason'] = null;
  for (const entry of reasonCounts.values()) {
    if (!topReason || entry.count > topReason.count) {
      topReason = { reason: entry.label, count: entry.count };
    }
  }

  const recentNotes = [...notes].reverse().slice(0, 8);

  return {
    totalOk,
    totalNho,
    totalMiss,
    totalCheckins,
    okPct,
    nhoPct,
    missPct,
    perfectDays,
    loggedDays,
    topIssueHabit,
    topReason,
    recentNotes,
  };
}
