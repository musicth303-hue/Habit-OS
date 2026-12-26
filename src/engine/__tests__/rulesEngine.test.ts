import { describe, expect, it } from 'vitest';
import { createInitialMeta, createSeedState } from '../../data/seedState';
import {
  advanceToNextDay,
  applyCatchUp,
  applyKoIfNeeded,
  applyPause,
  applyXpAndRollover,
  buyGameItem,
  buyRealReward,
  checkinHabit,
  detectDayTransition,
  diffDaysDDMMYYYY,
  getDailyBudgetTable,
  getEffectiveDate,
  grantShield,
  isHabitScheduledOn,
  resolveBossQuest,
  resumePause,
  rollMysteryChest,
  rollWildcardEvent,
  roundHalfUp,
} from '../rulesEngine';

const NO_RNG = () => 0.99; // Avoids random Crit (0..0.2), Wildcard (0..0.15), Perfect Chest (0..0.25)

describe('roundHalfUp & daily budget rounding compensation (v3.1)', () => {
  it('rounds .5 up consistently', () => {
    expect(roundHalfUp(2.5)).toBe(3);
    expect(roundHalfUp(7.5)).toBe(8);
    expect(roundHalfUp(9.6)).toBe(10);
    expect(roundHalfUp(14.4)).toBe(14);
    expect(roundHalfUp(4.8)).toBe(5);
    expect(roundHalfUp(2.4)).toBe(2);
    expect(roundHalfUp(3.6)).toBe(4);
  });

  it('computes exact table for W_d = 6 (T2/T4/T6/CN) including -7 HP offset on w=3 MISS', () => {
    const seed = createSeedState();
    const table = getDailyBudgetTable(seed.habits); // w=3, w=2, w=1

    expect(table[1].OK).toEqual({ exp: 30, gold: 12, bossDmg: 6, hpPenalty: 0 });
    expect(table[1].NHỎ).toEqual({ exp: 15, gold: 6, bossDmg: 3, hpPenalty: 0 });
    // Raw 15 * 3/6 = 7.5 -> 8, sum 8+5+3=16 (+1), compensated -1 into w=3 -> 7
    expect(table[1].MISS).toEqual({ exp: 0, gold: 0, bossDmg: 0, hpPenalty: 7 });

    expect(table[2].OK).toEqual({ exp: 20, gold: 8, bossDmg: 4, hpPenalty: 0 });
    expect(table[2].NHỎ).toEqual({ exp: 10, gold: 4, bossDmg: 2, hpPenalty: 0 });
    expect(table[2].MISS).toEqual({ exp: 0, gold: 0, bossDmg: 0, hpPenalty: 5 });

    expect(table[3].OK).toEqual({ exp: 10, gold: 4, bossDmg: 2, hpPenalty: 0 });
    expect(table[3].NHỎ).toEqual({ exp: 5, gold: 2, bossDmg: 1, hpPenalty: 0 });
    expect(table[3].MISS).toEqual({ exp: 0, gold: 0, bossDmg: 0, hpPenalty: 3 });

    const missSum = table[1].MISS.hpPenalty + table[2].MISS.hpPenalty + table[3].MISS.hpPenalty;
    expect(missSum).toBe(15);
  });

  it('computes exact table for W_d = 5 (T3/T5/T7)', () => {
    const seed = createSeedState();
    const habitsWd5 = seed.habits.filter((h) => h.id !== 3); // w=3, w=2
    const table = getDailyBudgetTable(habitsWd5);

    expect(table[1].OK).toEqual({ exp: 36, gold: 14, bossDmg: 7, hpPenalty: 0 });
    expect(table[1].NHỎ).toEqual({ exp: 18, gold: 7, bossDmg: 4, hpPenalty: 0 });
    expect(table[1].MISS).toEqual({ exp: 0, gold: 0, bossDmg: 0, hpPenalty: 9 });

    expect(table[2].OK).toEqual({ exp: 24, gold: 10, bossDmg: 5, hpPenalty: 0 });
    expect(table[2].NHỎ).toEqual({ exp: 12, gold: 5, bossDmg: 2, hpPenalty: 0 });
    expect(table[2].MISS).toEqual({ exp: 0, gold: 0, bossDmg: 0, hpPenalty: 6 });

    expect(table[1].OK.exp + table[2].OK.exp).toBe(60);
    expect(table[1].OK.gold + table[2].OK.gold).toBe(24);
    expect(table[1].OK.bossDmg + table[2].OK.bossDmg).toBe(12);
    expect(table[1].MISS.hpPenalty + table[2].MISS.hpPenalty).toBe(15);
  });
});

describe('date helpers & 03:00 cutoff', () => {
  it('rolls effective date back 1 day before 03:00', () => {
    expect(getEffectiveDate(new Date(2026, 11, 26, 2, 59))).toBe('25/12/2026');
    expect(getEffectiveDate(new Date(2026, 11, 26, 3, 0))).toBe('26/12/2026');
    expect(getEffectiveDate(new Date(2026, 11, 26, 21, 30))).toBe('26/12/2026');
  });

  it('matches schedule strings for Sprint 1 habits', () => {
    const seed = createSeedState();
    const workout = seed.habits[2]; // T2-T4-T6-CN
    expect(isHabitScheduledOn(workout, '25/12/2026')).toBe(true); // Fri T6
    expect(isHabitScheduledOn(workout, '26/12/2026')).toBe(false); // Sat T7
    expect(isHabitScheduledOn(workout, '27/12/2026')).toBe(true); // Sun CN
    expect(isHabitScheduledOn(workout, '28/12/2026')).toBe(true); // Mon T2
  });

  it('detects same, next, and gap transitions cleanly without mutating state', () => {
    const seed = createSeedState(); // last_date 25/12/2026
    expect(diffDaysDDMMYYYY('25/12/2026', '27/12/2026')).toBe(2);
    expect(detectDayTransition(seed, '25/12/2026')).toEqual({ kind: 'same', gapDates: [] });
    expect(detectDayTransition(seed, '26/12/2026')).toEqual({ kind: 'next', gapDates: [] });
    expect(detectDayTransition(seed, '28/12/2026')).toEqual({
      kind: 'gap',
      gapDates: ['26/12/2026', '27/12/2026'],
    });
    expect(seed.hp).toBe(100);
    expect(seed.streak).toBe(6);
  });
});

describe('level rollover, perks, and KO', () => {
  it('rolls over multiple levels at once and applies milestone perks and gold rewards', () => {
    const state = createSeedState();
    state.lv = 2;
    state.xp = 150;
    state.xp_next = 200;
    state.hp = 60;
    state.hp_max = 100;
    state.gold = 0;
    state.shields_max = 2;
    state.level_perks = { bonus_dmg: 0, lvl_gold: 30 };

    // +1000 EXP -> total 1150 from Lv.2 (200->Lv.3, 300->Lv.4, 400->Lv.5, rem 250/500)
    const res = applyXpAndRollover(state, 1000);
    expect(res.lv).toBe(5);
    expect(res.xp).toBe(250);
    expect(res.xp_next).toBe(500);
    expect(res.gold).toBe(90); // 3 levels * 30G
    expect(res.hp).toBe(100);
    expect(res.level_perks.bonus_dmg).toBe(2);
    expect(res.shields_max).toBe(3);
  });

  it('unlocks Lv.7 hp_max=120 and Lv.10 bonus_dmg=4 & +50G', () => {
    const state = createSeedState();
    state.lv = 6;
    state.xp = 590;
    state.xp_next = 600;
    state.gold = 0;
    state.shields_max = 3;

    // 10->Lv.7(+30G, hp_max=120), 700->Lv.8(+30G), 800->Lv.9(+30G), 900->Lv.10(+50G, bonus_dmg=4)
    const res = applyXpAndRollover(state, 2410);
    expect(res.lv).toBe(10);
    expect(res.xp).toBe(0);
    expect(res.xp_next).toBe(1000);
    expect(res.hp_max).toBe(120);
    expect(res.hp).toBe(120);
    expect(res.level_perks.bonus_dmg).toBe(4);
    expect(res.level_perks.lvl_gold).toBe(50);
    expect(res.gold).toBe(30 + 30 + 30 + 50);
  });

  it('triggers KO when hp <= 0 (v3.1: full HP restore, Gold/XP reset, Lv-1 floor 1)', () => {
    const state = createSeedState();
    state.lv = 3;
    state.xp = 259;
    state.gold = 371;
    state.hp = 0;
    state.grace_active = true;
    state.perfect_streak = 2;

    const { state: after, koTriggered } = applyKoIfNeeded(state);
    expect(koTriggered).toBe(true);
    expect(after.lv).toBe(2);
    expect(after.xp).toBe(0);
    expect(after.xp_next).toBe(200);
    expect(after.gold).toBe(0);
    expect(after.hp).toBe(100);
    expect(after.grace_active).toBe(false);
    expect(after.perfect_streak).toBe(0);
  });

  it('never drops below Lv.1 on KO', () => {
    const state = createSeedState();
    state.lv = 1;
    state.hp = -5;
    state.hp_max = 100;
    const { state: after } = applyKoIfNeeded(state);
    expect(after.lv).toBe(1);
    expect(after.xp_next).toBe(100);
    expect(after.hp).toBe(100);
  });
});

describe('Perfect Day 3-streak heal, GRACE 2-layer, Shield & overflow', () => {
  it('heals +10 HP when perfect_streak hits 3 and resets perfect_streak to 0', () => {
    let state = createSeedState();
    state.today = '26/12/2026';
    state.last_date = '26/12/2026';
    state.today_log = { '1': 'PENDING', '2': 'PENDING' };
    state.hp = 80;
    state.xp = 0;
    state.perfect_streak = 2;
    state.perfect_total = 5;
    state.boss.hp = 50;
    let meta = createInitialMeta('26/12/2026');
    meta.bonusDmgAppliedDate = null;
    meta.dayFinalizedDate = null;

    let res = checkinHabit(state, meta, 1, 'OK', NO_RNG);
    state = res.state;
    meta = res.meta;
    // Day not complete yet, no perfect bonus yet
    expect(state.perfect_streak).toBe(2);
    expect(state.hp).toBe(80);

    res = checkinHabit(state, meta, 2, 'OK', NO_RNG);
    expect(res.state.hp).toBe(90);
    expect(res.state.perfect_streak).toBe(0);
    expect(res.state.perfect_total).toBe(6);
    expect(res.state.streak).toBe(7);
    expect(res.state.achievements).toContain('TUẦN ĐẦU TIÊN');
  });

  it('applies bonus_dmg ONLY ONCE per day across multiple check-ins', () => {
    let state = createSeedState();
    state.today = '26/12/2026';
    state.last_date = '26/12/2026';
    state.today_log = { '1': 'PENDING', '2': 'PENDING' };
    state.level_perks.bonus_dmg = 2;
    state.boss = { name: 'Test Boss', hp: 50, max: 70, cleared: 0, week_start: '21/12/2026' };
    let meta = createInitialMeta('26/12/2026');
    meta.bonusDmgAppliedDate = null;
    meta.dayFinalizedDate = null;

    // W_d = 5 -> habit #1 OK = 7 dmg + 2 bonus_dmg (once) = 9 dmg -> 41 HP
    let res = checkinHabit(state, meta, 1, 'OK', NO_RNG);
    expect(res.state.boss.hp).toBe(41);
    expect(res.meta.bonusDmgAppliedDate).toBe('26/12/2026');

    // Habit #2 OK = 5 dmg + 0 bonus_dmg = 5 dmg -> 36 HP (NOT 34!)
    res = checkinHabit(res.state, res.meta, 2, 'OK', NO_RNG);
    expect(res.state.boss.hp).toBe(36);
  });

  it('handles Shield auto-protect on 100% MISS, then 2-layer GRACE when shields == 0', () => {
    let state = createSeedState();
    state.today = '26/12/2026';
    state.last_date = '26/12/2026';
    state.today_log = { '1': 'PENDING', '2': 'PENDING' };
    state.shields = 1;
    state.hp = 100;
    state.streak = 6;
    state.grace_active = false;
    let meta = createInitialMeta('26/12/2026');
    meta.bonusDmgAppliedDate = null;
    meta.dayFinalizedDate = null;

    // Day 1: 100% MISS with 1 shield -> shield consumed, 0 HP lost, streak preserved
    let r = checkinHabit(state, meta, 1, 'MISS', NO_RNG);
    r = checkinHabit(r.state, r.meta, 2, 'MISS', NO_RNG);
    expect(r.state.shields).toBe(0);
    expect(r.state.hp).toBe(100);
    expect(r.state.streak).toBe(6);
    expect(r.state.grace_active).toBe(false);

    // Day 2: 100% MISS with 0 shields, grace_active=false -> Layer 1 GRACE (-10 HP, streak frozen)
    const next1 = advanceToNextDay(r.state, r.meta, '27/12/2026', NO_RNG);
    r = checkinHabit(next1.state, next1.meta, 1, 'MISS', NO_RNG);
    r = checkinHabit(r.state, r.meta, 2, 'MISS', NO_RNG);
    r = checkinHabit(r.state, r.meta, 3, 'MISS', NO_RNG);
    expect(r.state.hp).toBe(90);
    expect(r.state.streak).toBe(6);
    expect(r.state.grace_active).toBe(true);

    // Day 3: 100% MISS with 0 shields, grace_active=true -> Layer 2 BREAK (-15 HP, streak=0)
    const next2 = advanceToNextDay(r.state, r.meta, '28/12/2026', NO_RNG);
    r = checkinHabit(next2.state, next2.meta, 1, 'MISS', NO_RNG);
    r = checkinHabit(r.state, r.meta, 2, 'MISS', NO_RNG);
    r = checkinHabit(r.state, r.meta, 3, 'MISS', NO_RNG);
    expect(r.state.hp).toBe(75);
    expect(r.state.streak).toBe(0);
    expect(r.state.grace_active).toBe(false);
    expect(r.state.had_break).toBe(true);
  });

  it('converts overflow Shield into +25 Gold and +10 HP (capped at hp_max)', () => {
    const state = createSeedState();
    state.shields = 2;
    state.shields_max = 2;
    state.gold = 100;
    state.hp = 94;
    state.hp_max = 100;

    const { state: after, overflow } = grantShield(state);
    expect(overflow).toBe(true);
    expect(after.shields).toBe(2);
    expect(after.gold).toBe(125);
    expect(after.hp).toBe(100);
  });
});

describe('Boss, Quests, Mystery Chest 1d6 v3.2, Wildcard, PAUSE & Shop', () => {
  it('awards +30 EXP, +50G, +1 Chest on Boss kill without overkill carry', () => {
    const state = createSeedState();
    state.today = '26/12/2026';
    state.last_date = '26/12/2026';
    state.today_log = { '1': 'PENDING', '2': 'PENDING' };
    state.xp = 0;
    state.lv = 3;
    state.xp_next = 300;
    state.gold = 100;
    state.boss = { name: 'Boss Test', hp: 3, max: 50, cleared: 2, week_start: '21/12/2026' };
    const meta = createInitialMeta('26/12/2026');
    meta.bonusDmgAppliedDate = null;
    meta.dayFinalizedDate = null;

    const res = checkinHabit(state, meta, 1, 'OK', NO_RNG);
    expect(res.bossDefeated).toBe(true);
    expect(res.state.boss.hp).toBe(0);
    expect(res.state.boss.cleared).toBe(3);
    expect(res.state.xp).toBe(36 + 30);
    expect(res.state.gold).toBe(100 + 14 + 50);
    expect(res.meta.pendingChestCount).toBe(1);
  });

  it('caps daily Boss Quest HP penalty at -15 HP', () => {
    let state = createSeedState();
    state.hp = 100;
    state.boss_quests = [
      { id: 'Q1', title: 'Quest 1', diff: 'Siêu khó', status: 'PENDING' }, // -10
      { id: 'Q2', title: 'Quest 2', diff: 'Khó', status: 'PENDING' }, // -8 (capped to -5)
    ];
    let meta = createInitialMeta('25/12/2026');

    let res = resolveBossQuest(state, meta, 'Q1', 'MISS', NO_RNG);
    expect(res.state.hp).toBe(90);

    res = resolveBossQuest(res.state, res.meta, 'Q2', 'MISS', NO_RNG);
    expect(res.state.hp).toBe(85);
    expect(res.meta.questHpLostAmount).toBe(15);
  });

  it('applies Sunday Boss counterattack -10 HP unless blocked by Bùa Đỡ Đòn or Shield', () => {
    const base = createSeedState();
    base.today = '27/12/2026'; // Sunday
    base.last_date = '27/12/2026';
    base.boss = { name: 'Surviving Boss', hp: 20, max: 70, cleared: 2, week_start: '21/12/2026' };
    base.shields = 0;
    base.buffs = [];
    const meta = createInitialMeta('27/12/2026');

    // Unblocked
    const hit = advanceToNextDay(base, meta, '28/12/2026', NO_RNG);
    expect(hit.state.hp).toBe(90);

    // Blocked by Bùa Đỡ Đòn
    const withCharm = { ...base, buffs: ['Bùa Đỡ Đòn'] };
    const charmed = advanceToNextDay(withCharm, meta, '28/12/2026', NO_RNG);
    expect(charmed.state.hp).toBe(100);
    expect(charmed.state.buffs).toEqual([]);

    // Blocked by Shield
    const withShield = { ...base, shields: 1 };
    const shielded = advanceToNextDay(withShield, meta, '28/12/2026', NO_RNG);
    expect(shielded.state.hp).toBe(100);
    expect(shielded.state.shields).toBe(0);
  });

  it('rolls all 6 faces of Mystery Chest v3.2 table accurately', () => {
    const base = createSeedState();
    base.gold = 0;
    base.xp = 0;
    base.hp = 95;
    base.hp_max = 100;
    base.shields = 1;
    base.shields_max = 2;

    expect(rollMysteryChest(base, () => 0.0).state.gold).toBe(15); // die 1
    expect(rollMysteryChest(base, () => 0.2).state.xp).toBe(15); // die 2
    expect(rollMysteryChest(base, () => 0.4).state.buffs).toContain('Bùa Đỡ Đòn'); // die 3
    expect(rollMysteryChest(base, () => 0.55).state.hp).toBe(100); // die 4
    expect(rollMysteryChest({ ...base, hp: 100 }, () => 0.55).state.gold).toBe(10); // die 4 full HP
    expect(rollMysteryChest(base, () => 0.7).state.buffs).toContain('Thẻ x2 Vàng'); // die 5
    expect(rollMysteryChest(base, () => 0.95).state.shields).toBe(2); // die 6
    expect(rollMysteryChest({ ...base, shields: 2 }, () => 0.95).state.gold).toBe(40); // die 6 full shield
  });

  it('rolls Wildcard 15% split evenly across 3 events (5% each)', () => {
    expect(rollWildcardEvent(() => 0.02)).toBe('NGAY_DO_LUA');
    expect(rollWildcardEvent(() => 0.07)).toBe('CON_MUA_VANG');
    expect(rollWildcardEvent(() => 0.12)).toBe('BOSS_CUONG_NO');
    expect(rollWildcardEvent(() => 0.16)).toBeNull();
  });

  it('enforces PAUSE max 7 days/month limit', () => {
    const state = createSeedState();
    state.today = '26/12/2026';
    state.pause_used_month = 5;
    state.pause_month = '12/2026';

    const ok = applyPause(state, '27/12/2026', 'thi học kỳ');
    expect(ok.error).toBeUndefined();
    expect(ok.state.pause_until).toBe('27/12/2026');
    expect(ok.state.pause_used_month).toBe(7);

    const over = applyPause(state, '28/12/2026', 'ốm');
    expect(over.error).toBeDefined();

    const resumed = resumePause(ok.state);
    expect(resumed.pause_until).toBeNull();
  });

  it('supports Catch-up Gap Detection resolution without auto penalty beforehand', () => {
    const seed = createSeedState(); // 25/12/2026
    const meta = createInitialMeta('25/12/2026');
    const res = applyCatchUp(
      seed,
      meta,
      [
        { date: '26/12/2026', action: 'OK' },
        { date: '27/12/2026', action: 'PAUSE' },
      ],
      '28/12/2026',
      NO_RNG,
    );
    expect(res.state.today).toBe('28/12/2026');
    expect(res.state.streak).toBe(7);
    expect(res.state.pause_used_month).toBe(1);
    expect(res.state.achievements).toContain('TUẦN ĐẦU TIÊN');
  });

  it('handles Shop purchases and insufficient gold cleanly', () => {
    const seed = createSeedState();
    seed.hp = 60;
    seed.gold = 371;
    const meta = createInitialMeta('25/12/2026');

    const potion = buyGameItem(seed, meta, 'potion', NO_RNG);
    expect(potion.state.gold).toBe(331);
    expect(potion.state.hp).toBe(90);

    const shield = buyGameItem(potion.state, potion.meta, 'shield', NO_RNG);
    expect(shield.state.gold).toBe(231);
    expect(shield.state.shields).toBe(2);

    const chest = buyGameItem(shield.state, shield.meta, 'chest', () => 0.0);
    expect(chest.state.gold).toBe(231 - 60 + 15);
    expect(chest.chestRoll?.die).toBe(1);

    const reward = buyRealReward(chest.state, 1); // 100G
    expect(reward.state.gold).toBe(186 - 100);
  });

  it('matches exact seed progression from 25/12/2026 to 26/12/2026 (1:OK, 2:OK)', () => {
    const seed = createSeedState();
    const meta = createInitialMeta('25/12/2026');
    const next = advanceToNextDay(seed, meta, '26/12/2026', NO_RNG);
    let res = checkinHabit(next.state, next.meta, 1, 'OK', NO_RNG);
    res = checkinHabit(res.state, res.meta, 2, 'OK', NO_RNG);

    // 259 + 36 + 24 + 20 = 339 -> Lv.4 (39/400), +30G level up, streak 7 -> +1 shield (2/2) + TUẦN ĐẦU TIÊN
    expect(res.state.lv).toBe(4);
    expect(res.state.xp).toBe(39);
    expect(res.state.xp_next).toBe(400);
    expect(res.state.streak).toBe(7);
    expect(res.state.shields).toBe(2);
    expect(res.state.achievements).toContain('TUẦN ĐẦU TIÊN');
  });
});
