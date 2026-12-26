export type HabitDifficulty = 'Dễ' | 'Vừa' | 'Khó';
export type QuestDifficulty = 'Dễ' | 'Vừa' | 'Khó' | 'Siêu khó';
export type CheckinStatus = 'OK' | 'NHỎ' | 'MISS';
export type HabitDayEntry = CheckinStatus | 'PENDING';
export type QuestOutcome = 'DONE' | 'MISS';
export type BuffCode = 'Bùa Đỡ Đòn' | 'Thẻ x2 Vàng';
export type WildcardEventId = 'NGAY_DO_LUA' | 'CON_MUA_VANG' | 'BOSS_CUONG_NO';

export interface HabitStats {
  ok: number;
  nho: number;
  miss: number;
}

export interface Habit {
  id: number;
  name: string;
  schedule: string;
  diff: HabitDifficulty;
  weight: 1 | 2 | 3;
  anchor: string;
  mini: string;
  env_good: string;
  env_bad: string;
  stats: HabitStats;
}

export interface BossState {
  name: string;
  hp: number;
  max: number;
  cleared: number;
  week_start: string;
}

export interface BossQuest {
  id: string;
  title: string;
  diff: QuestDifficulty;
  status?: 'PENDING' | 'OK' | 'MISS';
  due?: string;
}

export interface LevelPerks {
  bonus_dmg: number;
  lvl_gold: number;
}

export interface RewardItem {
  id: number;
  name: string;
  tier: 'Nhỏ' | 'Vừa' | 'Lớn';
  cost: number;
}

export interface WeekLogEntry {
  [key: string]: string | boolean | undefined;
  perfect?: boolean;
}

/**
 * Exact [STATE] JSON schema compatible 100% with the original chat v3.2 format.
 */
export interface HabitState {
  ver: string;
  start_date: string;
  today: string;
  last_date: string;
  cutoff: string;
  lv: number;
  xp: number;
  xp_next: number;
  hp: number;
  hp_max: number;
  gold: number;
  streak: number;
  best_streak: number;
  perfect_streak: number;
  perfect_total: number;
  grace_active: boolean;
  shields: number;
  shields_max: number;
  pause_until: string | null;
  pause_used_month: number;
  pause_month: string;
  today_log: Record<string, HabitDayEntry | string>;
  prev_week_nho_pct: number;
  weekly_quota: Record<string, number>;
  prev_day_missed: boolean;
  had_break: boolean;
  level_perks: LevelPerks;
  buffs: string[];
  boss_quests: BossQuest[];
  boss: BossState;
  habits: Habit[];
  week_log: Record<string, WeekLogEntry>;
  rewards: RewardItem[];
  achievements: string[];
}

export interface CheckinNote {
  id: string;
  date: string;
  habitId: number;
  habitName: string;
  status: 'NHỎ' | 'MISS';
  reason: string;
}

export interface HabitDraft {
  name: string;
  schedule: string;
  diff: HabitDifficulty;
  anchor: string;
  mini: string;
  env_good: string;
  env_bad: string;
}

export interface RewardDraft {
  name: string;
  tier: 'Nhỏ' | 'Vừa' | 'Lớn';
  cost: number;
}

export interface WeeklySummary {
  totalOk: number;
  totalNho: number;
  totalMiss: number;
  totalCheckins: number;
  okPct: number;
  nhoPct: number;
  missPct: number;
  perfectDays: number;
  loggedDays: number;
  topIssueHabit: { id: number; name: string; nho: number; miss: number; total: number } | null;
  topReason: { reason: string; count: number } | null;
  recentNotes: CheckinNote[];
}

export interface UndoSnapshot {
  state: HabitState;
  meta: Omit<RuntimeMeta, 'undoSnapshot'>;
  label: string;
}

/**
 * App-only runtime metadata stored alongside [STATE] in localStorage wrapper,
 * never leaked into exported [STATE] JSON.
 */
export interface RuntimeMeta {
  schemaVersion: number;
  bonusDmgAppliedDate: string | null;
  dayFinalizedDate: string | null;
  questHpLostDate: string | null;
  questHpLostAmount: number;
  activeWildcard: WildcardEventId | null;
  activeWildcardDate: string | null;
  pendingChestCount: number;
  notes: CheckinNote[];
  hiddenHabitIds: number[];
  undoSnapshot: UndoSnapshot | null;
}

export interface ChestRollResult {
  die: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  rewardText: string;
  doubled: boolean;
}

export interface EngineResult {
  state: HabitState;
  meta: RuntimeMeta;
  events: string[];
  chestRoll?: ChestRollResult;
  crit?: { kind: 'gold' | 'boss'; label: string };
  koTriggered?: boolean;
  bossDefeated?: boolean;
  leveledUp?: boolean;
}

export type GapDayAction = 'OK' | 'NHỎ' | 'PAUSE' | 'MISS';

export interface GapDayChoice {
  date: string;
  action: GapDayAction;
}
