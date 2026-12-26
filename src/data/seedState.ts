import { SCHEMA_VERSION } from '../engine/rules';
import type { HabitState, RuntimeMeta } from '../engine/types';

/**
 * Exact state snapshot finalized on evening 25/12/2026 (Day 6, Friday).
 */
export function createSeedState(): HabitState {
  return {
    ver: '3.2',
    start_date: '20/12/2026',
    today: '25/12/2026',
    last_date: '25/12/2026',
    cutoff: '03:00',
    lv: 3,
    xp: 259,
    xp_next: 300,
    hp: 100,
    hp_max: 100,
    gold: 371,
    streak: 6,
    best_streak: 6,
    perfect_streak: 0,
    perfect_total: 5,
    grace_active: false,
    shields: 1,
    shields_max: 2,
    pause_until: null,
    pause_used_month: 0,
    pause_month: '12/2026',
    today_log: {
      '1': 'OK',
      '2': 'OK',
      '3': 'NHỎ',
    },
    prev_week_nho_pct: 0,
    weekly_quota: {},
    prev_day_missed: false,
    had_break: false,
    level_perks: {
      bonus_dmg: 2,
      lvl_gold: 30,
    },
    buffs: [],
    boss_quests: [],
    boss: {
      name: 'Bóng Ma Lười Biếng',
      hp: 0,
      max: 70,
      cleared: 2,
      week_start: '21/12/2026',
    },
    habits: [
      {
        id: 1,
        name: 'Tự luyện HSG Toán 45 phút',
        schedule: '7/7',
        diff: 'Khó',
        weight: 3,
        anchor:
          'Ngay sau khi soạn cặp xong lúc 20:15 (T6/T7 trống 20:00 vẫn bắt đầu 20:15–21:00 cho đều nhịp)',
        mini: 'Mở sách chuyên đề, đọc kỹ 1 bài & nháp 1 ý đầu',
        env_good: 'Bày sẵn sách + giấy nháp trên bàn',
        env_bad: 'Để điện thoại xa bàn học',
        stats: {
          ok: 6,
          nho: 0,
          miss: 0,
        },
      },
      {
        id: 2,
        name: 'Học từ vựng Tiếng Anh 15 phút (5–8 từ + 1 câu ví dụ)',
        schedule: '7/7',
        diff: 'Vừa',
        weight: 2,
        anchor:
          'Sau khi giải lao 15p sau giờ Toán lúc 21:15–21:30 (phương án phụ: 05:35–05:40 sáng)',
        mini: 'Ôn nhanh 1 từ vựng cũ + đọc to 1 lần',
        env_good: 'Mở sẵn thẻ từ/sổ tay',
        env_bad: 'Chưa mở mạng xã hội trước khi xong',
        stats: {
          ok: 6,
          nho: 0,
          miss: 0,
        },
      },
      {
        id: 3,
        name: 'Vận động / Thể dục 15–20 phút',
        schedule: 'T2-T4-T6-CN',
        diff: 'Dễ',
        weight: 1,
        anchor:
          'T2/T4/T6: 19:40–20:00 ngay khi đi học thêm Anh về (trước giờ soạn cặp); CN: 08:00–08:20 sáng',
        mini: 'Khởi động khớp + 5 chống đẩy / 1 phút plank',
        env_good: 'Đặt sẵn giày/thảm ở cửa',
        env_bad: 'Không nằm lên giường trước khi tập',
        stats: {
          ok: 3,
          nho: 1,
          miss: 0,
        },
      },
    ],
    week_log: {
      '21/12/2026': { '1': 'OK', '2': 'OK', '3': 'OK', perfect: true },
      '22/12/2026': { '1': 'OK', '2': 'OK', Q1: 'OK', Q2: 'OK', perfect: true },
      '23/12/2026': { '1': 'OK', '2': 'OK', '3': 'OK', Q1: 'OK', Q2: 'OK', perfect: true },
      '24/12/2026': { '1': 'OK', '2': 'OK', 'Q1': 'OK', 'Q2': 'OK', 'Q3': 'OK', perfect: true },
      '25/12/2026': { '1': 'OK', '2': 'OK', '3': 'NHỎ', perfect: false },
    },
    rewards: [
      { id: 1, name: '1 ly trà sữa / cà phê ngon', tier: 'Nhỏ', cost: 100 },
      { id: 2, name: '1 buổi chơi game / xem phim thoải mái 2 tiếng', tier: 'Vừa', cost: 300 },
      {
        id: 3,
        name: 'Mua 1 cuốn sách mới hoặc phụ kiện Rubik / góc học tập',
        tier: 'Lớn',
        cost: 800,
      },
    ],
    achievements: ['THỢ SĂN BOSS', 'KHỞI ĐỘNG'],
  };
}

export function createInitialMeta(today = '25/12/2026'): RuntimeMeta {
  return {
    schemaVersion: SCHEMA_VERSION,
    bonusDmgAppliedDate: today,
    dayFinalizedDate: today,
    questHpLostDate: null,
    questHpLostAmount: 0,
    activeWildcard: null,
    activeWildcardDate: today,
    pendingChestCount: 0,
    notes: [],
    hiddenHabitIds: [],
    undoSnapshot: null,
  };
}
