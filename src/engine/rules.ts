import type { HabitDifficulty, QuestDifficulty, WildcardEventId } from './types';

export const APP_VERSION = '3.2';
export const SCHEMA_VERSION = 1;

export const E_DAY = 60;
export const G_DAY = 24;
export const B_DAY = 12;
export const PERFECT_BONUS_EXP = 20;
export const PERFECT_BONUS_GOLD = 12;
export const PERFECT_STREAK_HEAL_EVERY = 3;
export const PERFECT_STREAK_HEAL_HP = 10;

export const MAX_HABIT_HP_PENALTY = 15;
export const MAX_QUEST_HP_PENALTY = 15;
export const CUTOFF = '03:00';
export const CUTOFF_HOUR = 3;

export const GRACE_PENALTY_HP = 10;
export const BREAK_STREAK_PENALTY_HP = 15;
export const SHIELD_INTERVAL_STREAK = 7;
export const SHIELD_OVERFLOW_GOLD = 25;
export const SHIELD_OVERFLOW_HP = 10;
export const MAX_PAUSE_DAYS_PER_MONTH = 7;

export const BOSS_HP_PER_ACTIVE_DAY = 10;
export const BOSS_KILL_EXP = 30;
export const BOSS_KILL_GOLD = 50;
export const BOSS_KILL_CHESTS = 1;
export const BOSS_SUNDAY_COUNTER_HP = 10;

export const CRIT_CHANCE = 0.2;
export const CRIT_MULTIPLIER = 1.5;
export const PERFECT_CHEST_CHANCE = 0.25;
export const WILDCARD_CHANCE = 0.15;

export const WEIGHT_BY_DIFF: Record<HabitDifficulty, 1 | 2 | 3> = {
  Dễ: 1,
  Vừa: 2,
  Khó: 3,
};

export interface QuestRewardSpec {
  exp: number;
  gold: number;
  bossDmg: number;
  hpPenalty: number;
}

export const BOSS_QUEST_TABLE: Record<QuestDifficulty, QuestRewardSpec> = {
  Dễ: { exp: 5, gold: 3, bossDmg: 2, hpPenalty: 4 },
  Vừa: { exp: 8, gold: 5, bossDmg: 4, hpPenalty: 6 },
  Khó: { exp: 12, gold: 8, bossDmg: 6, hpPenalty: 8 },
  'Siêu khó': { exp: 18, gold: 12, bossDmg: 9, hpPenalty: 10 },
};

export interface GameShopItem {
  id: 'potion' | 'shield' | 'chest';
  name: string;
  cost: number;
  description: string;
}

export const GAME_SHOP_ITEMS: readonly GameShopItem[] = [
  {
    id: 'potion',
    name: 'Bình Máu',
    cost: 40,
    description: 'Hồi +30 HP (không vượt trần hp_max)',
  },
  {
    id: 'shield',
    name: 'Khiên Dự Phòng',
    cost: 100,
    description: 'Cộng +1 Khiên (không vượt trần shields_max)',
  },
  {
    id: 'chest',
    name: 'Rương Ngẫu Nhiên',
    cost: 60,
    description: 'Tung xúc xắc 1d6 mở thưởng theo bảng Rương Bí Ấn v3.2',
  },
] as const;

export interface ChestFaceSpec {
  die: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  summary: string;
}

/**
 * Bảng 1d6 Rương Bí Ấn bản v3.2 (đang áp dụng).
 */
export const MYSTERY_CHEST_V32: readonly ChestFaceSpec[] = [
  { die: 1, label: '+15 Gold', summary: 'Lượm được +15 Gold dọc đường' },
  { die: 2, label: '+15 EXP', summary: 'Khai sáng bất ngờ +15 EXP' },
  { die: 3, label: 'Bùa Đỡ Đòn', summary: 'Miễn 1 đòn tấn công Boss hôm sau' },
  { die: 4, label: '+10 HP', summary: 'Hồi +10 HP (hoặc +10 Gold nếu HP đầy)' },
  { die: 5, label: 'Thẻ x2 Vàng', summary: 'Nhân đôi Gold cho 1 món OK ngày mai' },
  { die: 6, label: '+1 Khiên', summary: '+1 Khiên (hoặc +40 Gold nếu Khiên đầy)' },
] as const;

export interface WildcardSpec {
  id: WildcardEventId;
  name: string;
  effect: string;
  chance: number;
}

/**
 * Wildcard 15% chia đều 5% cho 3 sự kiện.
 */
export const WILDCARD_EVENTS: readonly WildcardSpec[] = [
  {
    id: 'NGAY_DO_LUA',
    name: 'Ngày Đỏ Lửa',
    effect: 'x2 sát thương Boss từ thói quen',
    chance: 0.05,
  },
  {
    id: 'CON_MUA_VANG',
    name: 'Cơn Mưa Vàng',
    effect: '+50% Gold từ thói quen',
    chance: 0.05,
  },
  {
    id: 'BOSS_CUONG_NO',
    name: 'Boss Cuồng Nộ',
    effect: 'Quest phụ khó hơn, phần thưởng Rương x2',
    chance: 0.05,
  },
] as const;

export function getWildcardSpec(id: WildcardEventId | null): WildcardSpec | null {
  if (!id) return null;
  return WILDCARD_EVENTS.find((ev) => ev.id === id) ?? null;
}

export function getXpNext(lv: number): number {
  return Math.max(1, lv) * 100;
}

export function getLevelTitle(lv: number): string {
  if (lv <= 2) return 'Tân Binh (Rookie)';
  if (lv <= 4) return 'Người Khởi Hành (Starter)';
  if (lv <= 6) return 'Người Giữ Lửa (Keeper)';
  if (lv <= 8) return 'Chiến Binh Kỷ Luật (Disciplined)';
  if (lv <= 10) return 'Kiến Trúc Sư Thói Quen (Architect)';
  if (lv <= 12) return 'Đạo Sĩ Tự Động Hóa (Automator)';
  return 'Bậc Thầy Thói Quen (Habit Master)';
}

export interface AchievementSpec {
  name: string;
  description: string;
}

export const ACHIEVEMENTS: readonly AchievementSpec[] = [
  { name: 'KHỞI ĐỘNG', description: 'Hoàn thành 3 ngày liên tiếp.' },
  { name: 'TUẦN ĐẦU TIÊN', description: 'Chạm Streak 7 ngày.' },
  { name: 'VƯỢT BỠ NGỠ', description: 'Chạm Streak 21 ngày.' },
  { name: 'COMEBACK', description: 'Quay lại check-in OK/NHỎ ngay sau một lần MISS hoặc GRACE.' },
  { name: 'VỮNG VÀNG', description: 'Chạm Streak 42 ngày.' },
  { name: 'CỦNG CỐ TỰ ĐỘNG', description: 'Chạm Streak 66 ngày.' },
  { name: 'THUẦN THỤC', description: 'Chạm Streak 100 ngày.' },
  { name: 'THỢ SĂN BOSS', description: 'Hạ Boss Tuần đầu tiên.' },
  { name: 'CHIẾN BINH PERFECT', description: 'Đạt 7 ngày Perfect (không nhất thiết liên tiếp).' },
  { name: 'PHÁ KỶ LỤC', description: 'Phá kỷ lục best_streak sau ít nhất 1 lần gãy chuỗi.' },
] as const;

export const LEVEL_MILESTONES: Record<number, string> = {
  3: '+2 sát thương Boss/ngày (bonus_dmg = 2)',
  5: 'Trần Khiên tăng lên 3/3 & mở khóa slot thói quen #4',
  7: 'HP tối đa tăng lên 120',
  10: '+4 sát thương Boss/ngày (bonus_dmg = 4) & thưởng lên cấp +50G',
};
