import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../data/seedState';
import {
  applyAiPatch,
  buildGoogleTasksPrompt,
  buildWeeklyReport,
  exportStateJson,
  importStateJson,
} from '../storage';

describe('storage export/import [STATE] compatibility', () => {
  it('exports exact [STATE] keys without leaking internal metadata', () => {
    const seed = createSeedState();
    const raw = exportStateJson(seed);
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    expect(parsed.schemaVersion).toBeUndefined();
    expect(parsed.bonusDmgAppliedDate).toBeUndefined();
    expect(parsed.ver).toBe('3.2');
    expect(parsed.lv).toBe(3);
    expect(parsed.xp).toBe(259);
    expect(parsed.gold).toBe(371);
    expect(parsed.habits).toHaveLength(3);
    expect(parsed.achievements).toEqual(['THỢ SĂN BOSS', 'KHỞI ĐỘNG']);
  });

  it('imports valid [STATE] JSON and rejects invalid JSON or missing required keys', () => {
    const seed = createSeedState();
    const raw = exportStateJson(seed);
    const ok = importStateJson(raw);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.state.gold).toBe(371);
      expect(ok.state.boss.name).toBe('Bóng Ma Lười Biếng');
    }

    expect(importStateJson('{broken').ok).toBe(false);
    expect(importStateJson(JSON.stringify({ lv: 3 })).ok).toBe(false);
  });
});

describe('applyAiPatch (Patch Boss/Quest)', () => {
  it('resets boss.hp = boss.max when switching to a new weekly boss and preserves player stats', () => {
    const seed = createSeedState();
    expect(seed.boss.hp).toBe(0); // old defeated boss

    const patch = JSON.stringify({
      boss: { name: 'Rồng Trì Hoãn Tuần 2', max: 70 },
      boss_quests: [{ title: 'Giải 3 bài tổ hợp nâng cao', diff: 'Khó' }],
    });

    const res = applyAiPatch(seed, patch);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.state.boss.name).toBe('Rồng Trì Hoãn Tuần 2');
    expect(res.state.boss.max).toBe(70);
    expect(res.state.boss.hp).toBe(70); // MUST NOT inherit 0
    expect(res.state.boss.cleared).toBe(2);
    expect(res.state.boss_quests).toHaveLength(1);
    expect(res.state.boss_quests[0].diff).toBe('Khó');
    expect(res.state.boss_quests[0].status).toBe('PENDING');

    // Player stats untouched
    expect(res.state.lv).toBe(seed.lv);
    expect(res.state.xp).toBe(seed.xp);
    expect(res.state.hp).toBe(seed.hp);
    expect(res.state.gold).toBe(seed.gold);
    expect(res.state.shields).toBe(seed.shields);
    expect(res.state.streak).toBe(seed.streak);
  });

  it('rejects malformed AI patch payloads cleanly', () => {
    const seed = createSeedState();
    expect(applyAiPatch(seed, '{}').ok).toBe(false);
    expect(applyAiPatch(seed, JSON.stringify({ boss: { name: '', max: 70 } })).ok).toBe(false);
    expect(applyAiPatch(seed, JSON.stringify({ boss: { name: 'X', max: -10 } })).ok).toBe(false);
    expect(
      applyAiPatch(seed, JSON.stringify({ boss_quests: [{ title: 'Q', diff: 'Cực khó' }] })).ok,
    ).toBe(false);
    expect(applyAiPatch(seed, 'not json').ok).toBe(false);
  });
});

describe('AI Bridge prompt builders', () => {
  it('generates Google Tasks prompt forbidding fixed clock times', () => {
    const seed = createSeedState();
    seed.boss_quests = [{ id: 'Q1', title: 'Ôn 10 từ vựng', diff: 'Dễ', status: 'PENDING' }];
    const prompt = buildGoogleTasksPrompt(seed);
    expect(prompt).toContain('KHÔNG gắn giờ cố định');
    expect(prompt).toContain('Ôn 10 từ vựng');
  });

  it('generates weekly report with metrics, week_log, and compact [STATE] JSON', () => {
    const seed = createSeedState();
    const report = buildWeeklyReport(seed);
    expect(report).toContain('WEEKLY');
    expect(report).toContain('week_log');
    expect(report).toContain('[STATE]');
    expect(report).toContain('"ver":"3.2"');
  });
});
