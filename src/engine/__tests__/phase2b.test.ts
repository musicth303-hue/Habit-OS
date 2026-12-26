import { describe, expect, it, beforeEach } from 'vitest';
import { createInitialMeta, createSeedState } from '../../data/seedState';
import { QUEST_TEMPLATES } from '../../data/templates';
import {
  addBossQuest,
  addHabit,
  addReward,
  computeWeeklySummary,
  deleteHabit,
  deleteReward,
  getScheduledHabitsForDate,
  removeBossQuest,
  toggleHabitHidden,
  updateHabit,
  updateReward,
  upsertCheckinNote,
} from '../rulesEngine';
import {
  STORAGE_KEY,
  buildGoogleTasksPrompt,
  buildWeeklyReport,
  exportStateJson,
  loadPersistedApp,
} from '../storage';

describe('Phase 2B — Habit CRUD & temporary hide', () => {
  it('adds, updates, hides, and deletes a habit while respecting weights and today_log', () => {
    const seed = createSeedState();
    const meta = createInitialMeta(seed.today);

    const added = addHabit(seed, {
      name: 'Đọc sách 20 phút',
      schedule: '7/7',
      diff: 'Vừa',
      anchor: 'Trước khi ngủ',
      mini: 'Đọc 1 trang',
      env_good: 'Để sách ở gối',
      env_bad: 'Cất điện thoại',
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.habit.id).toBe(4);
    expect(added.habit.weight).toBe(2);
    expect(added.state.today_log['4']).toBe('PENDING');

    const updated = updateHabit(added.state, 4, {
      name: 'Đọc sách chuyên sâu 30 phút',
      schedule: 'T2-T4-T6',
      diff: 'Khó',
      anchor: '21:30',
      mini: 'Đọc 2 trang',
      env_good: 'Đèn bàn bật sẵn',
      env_bad: 'Không mở TikTok',
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.habit.diff).toBe('Khó');
    expect(updated.habit.weight).toBe(3);
    expect(updated.habit.schedule).toBe('T2-T4-T6');

    const hiddenMeta = toggleHabitHidden(meta, 4);
    expect(hiddenMeta.hiddenHabitIds).toContain(4);
    const visibleOnFri = getScheduledHabitsForDate(updated.state, '25/12/2026', hiddenMeta.hiddenHabitIds);
    expect(visibleOnFri.find((h) => h.id === 4)).toBeUndefined();

    const deleted = deleteHabit(updated.state, hiddenMeta, 4);
    expect(deleted.ok).toBe(true);
    if (!deleted.ok) return;
    expect(deleted.state.habits.find((h) => h.id === 4)).toBeUndefined();
    expect(deleted.meta.hiddenHabitIds).not.toContain(4);
    expect(deleted.state.today_log['4']).toBeUndefined();
  });

  it('rejects empty habit name', () => {
    const seed = createSeedState();
    expect(
      addHabit(seed, {
        name: '   ',
        schedule: '7/7',
        diff: 'Dễ',
        anchor: '',
        mini: '',
        env_good: '',
        env_bad: '',
      }).ok,
    ).toBe(false);
  });
});

describe('Phase 2B — Real-life Shop Reward CRUD', () => {
  it('adds, updates, deletes rewards and validates cost', () => {
    const seed = createSeedState();
    const added = addReward(seed, { name: '1 vé xem phim', tier: 'Vừa', cost: 250 });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const newId = added.state.rewards[added.state.rewards.length - 1].id;

    const updated = updateReward(added.state, newId, {
      name: '1 vé xem phim + bắp nước',
      tier: 'Lớn',
      cost: 400,
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.state.rewards.find((r) => r.id === newId)?.cost).toBe(400);

    const deleted = deleteReward(updated.state, newId);
    expect(deleted.ok).toBe(true);
    if (!deleted.ok) return;
    expect(deleted.state.rewards.find((r) => r.id === newId)).toBeUndefined();

    expect(addReward(seed, { name: 'Lỗi giá', tier: 'Nhỏ', cost: 0 }).ok).toBe(false);
    expect(addReward(seed, { name: '', tier: 'Nhỏ', cost: 50 }).ok).toBe(false);
  });
});

describe('Phase 2B — Boss Quest templates & Google Tasks prompt', () => {
  it('adds quests from template and custom input, and reflects them in Google Tasks prompt without fixed times', () => {
    const seed = createSeedState();
    const tpl = QUEST_TEMPLATES[0];
    const r1 = addBossQuest(seed, tpl.title, tpl.diff, seed.today);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    const r2 = addBossQuest(r1.state, 'Tự ôn 5 công thức xác suất', 'Khó', seed.today);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.boss_quests).toHaveLength(2);
    expect(r2.quest.id).not.toBe(r1.quest.id);

    const prompt = buildGoogleTasksPrompt(r2.state);
    expect(prompt).toContain(tpl.title);
    expect(prompt).toContain('Tự ôn 5 công thức xác suất');
    expect(prompt).toContain('KHÔNG gắn giờ cố định');

    const removed = removeBossQuest(r2.state, r1.quest.id);
    expect(removed.boss_quests).toHaveLength(1);
  });
});

describe('Phase 2B — Notes, WEEKLY summary & backward-compatible save migration', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });
  });

  it('migrates old Phase 1 save without notes or hiddenHabitIds cleanly', () => {
    const seed = createSeedState();
    const oldMeta = {
      schemaVersion: 1,
      bonusDmgAppliedDate: seed.today,
      dayFinalizedDate: seed.today,
      questHpLostDate: null,
      questHpLostAmount: 0,
      activeWildcard: null,
      activeWildcardDate: seed.today,
      pendingChestCount: 0,
      undoSnapshot: null,
    };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, state: seed, meta: oldMeta }),
    );

    const loaded = loadPersistedApp();
    expect(loaded.state.gold).toBe(371);
    expect(loaded.meta.notes).toEqual([]);
    expect(loaded.meta.hiddenHabitIds).toEqual([]);
  });

  it('stores notes in meta.notes without leaking into exported [STATE] and includes them in WEEKLY report', () => {
    const seed = createSeedState();
    let meta = createInitialMeta(seed.today);
    meta = upsertCheckinNote(meta, {
      date: '23/12/2026',
      habitId: 3,
      habitName: 'Vận động / Thể dục 15–20 phút',
      status: 'NHỎ',
      reason: 'Mệt / thiếu ngủ',
    });
    meta = upsertCheckinNote(meta, {
      date: '25/12/2026',
      habitId: 3,
      habitName: 'Vận động / Thể dục 15–20 phút',
      status: 'NHỎ',
      reason: 'Mệt / thiếu ngủ',
    });

    const summary = computeWeeklySummary(seed, meta.notes);
    expect(summary.totalOk).toBe(15);
    expect(summary.totalNho).toBe(1);
    expect(summary.totalMiss).toBe(0);
    expect(summary.topIssueHabit?.id).toBe(3);
    expect(summary.topReason).toEqual({ reason: 'Mệt / thiếu ngủ', count: 2 });

    const report = buildWeeklyReport(seed, meta.notes);
    expect(report).toContain('Mệt / thiếu ngủ');
    expect(report).toContain('Lý do lặp lại nhiều nhất');
    expect(report).toContain('Thói quen cần chú ý nhất');

    const exported = JSON.parse(exportStateJson(seed)) as Record<string, unknown>;
    expect(exported.notes).toBeUndefined();
    expect(exported.hiddenHabitIds).toBeUndefined();
  });
});
