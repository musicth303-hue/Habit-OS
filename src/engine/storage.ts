import { createInitialMeta, createSeedState } from '../data/seedState';
import { SCHEMA_VERSION } from './rules';
import { computeWeeklySummary, getDayLabelVN, isHabitScheduledOn } from './rulesEngine';
import type {
  BossQuest,
  CheckinNote,
  HabitState,
  QuestDifficulty,
  RuntimeMeta,
} from './types';

export const STORAGE_KEY = 'habit_os_v32_data';

const VALID_QUEST_DIFFS: readonly QuestDifficulty[] = ['Dễ', 'Vừa', 'Khó', 'Siêu khó'];

const REQUIRED_STATE_KEYS: readonly (keyof HabitState)[] = [
  'ver',
  'start_date',
  'today',
  'last_date',
  'cutoff',
  'lv',
  'xp',
  'xp_next',
  'hp',
  'hp_max',
  'gold',
  'streak',
  'best_streak',
  'perfect_streak',
  'perfect_total',
  'grace_active',
  'shields',
  'shields_max',
  'boss',
  'habits',
  'rewards',
  'achievements',
];

export interface PersistedPayload {
  schemaVersion: number;
  state: HabitState;
  meta: RuntimeMeta;
}

export function loadPersistedApp(): { state: HabitState; meta: RuntimeMeta } {
  try {
    if (typeof localStorage === 'undefined') {
      return { state: createSeedState(), meta: createInitialMeta() };
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createSeedState(), meta: createInitialMeta() };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedPayload>;
    if (
      parsed &&
      parsed.schemaVersion === SCHEMA_VERSION &&
      parsed.state &&
      validateHabitStateObject(parsed.state).ok
    ) {
      const state = parsed.state;
      const rawMeta: Partial<RuntimeMeta> = parsed.meta ?? {};
      const meta: RuntimeMeta = {
        ...createInitialMeta(state.today),
        ...rawMeta,
        notes: Array.isArray(rawMeta.notes) ? rawMeta.notes : [],
        hiddenHabitIds: Array.isArray(rawMeta.hiddenHabitIds) ? rawMeta.hiddenHabitIds : [],
        schemaVersion: SCHEMA_VERSION,
      };
      return { state, meta };
    }
  } catch {
    // Fallback cleanly to seed state if storage is corrupt or unavailable
  }
  return { state: createSeedState(), meta: createInitialMeta() };
}

export function savePersistedApp(state: HabitState, meta: RuntimeMeta): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const payload: PersistedPayload = {
      schemaVersion: SCHEMA_VERSION,
      state,
      meta: { ...meta, schemaVersion: SCHEMA_VERSION },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function clearPersistedApp(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function attachUndoSnapshot(
  prevState: HabitState,
  prevMeta: RuntimeMeta,
  nextMeta: RuntimeMeta,
  label: string,
): RuntimeMeta {
  const { undoSnapshot: _unused, ...cleanPrevMeta } = prevMeta;
  void _unused;
  return {
    ...nextMeta,
    undoSnapshot: {
      state: structuredClone(prevState),
      meta: structuredClone(cleanPrevMeta),
      label,
    },
  };
}

export function restoreUndoSnapshot(
  meta: RuntimeMeta,
): { state: HabitState; meta: RuntimeMeta; label: string } | null {
  if (!meta.undoSnapshot) return null;
  const { state, meta: prevMeta, label } = meta.undoSnapshot;
  return {
    state: structuredClone(state),
    meta: {
      ...structuredClone(prevMeta),
      undoSnapshot: null,
    },
    label,
  };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function validateHabitStateObject(data: unknown): { ok: true; state: HabitState } | { ok: false; error: string } {
  if (!isPlainObject(data)) {
    return { ok: false, error: 'Dữ liệu [STATE] phải là một JSON object.' };
  }
  for (const key of REQUIRED_STATE_KEYS) {
    if (!(key in data)) {
      return { ok: false, error: `Thiếu trường bắt buộc "${key}" trong [STATE].` };
    }
  }
  const numFields: (keyof HabitState)[] = [
    'lv',
    'xp',
    'xp_next',
    'hp',
    'hp_max',
    'gold',
    'streak',
    'best_streak',
    'perfect_streak',
    'perfect_total',
    'shields',
    'shields_max',
  ];
  for (const f of numFields) {
    if (typeof data[f] !== 'number' || !Number.isFinite(data[f] as number)) {
      return { ok: false, error: `Trường "${f}" phải là số hợp lệ.` };
    }
  }
  if (!isPlainObject(data.boss) || typeof data.boss.name !== 'string' || typeof data.boss.max !== 'number') {
    return { ok: false, error: 'Trường "boss" không đúng cấu trúc.' };
  }
  if (!Array.isArray(data.habits) || !Array.isArray(data.rewards) || !Array.isArray(data.achievements)) {
    return { ok: false, error: 'Các trường "habits", "rewards", "achievements" phải là mảng.' };
  }

  return { ok: true, state: structuredClone(data as unknown as HabitState) };
}

/**
 * Exports clean [STATE] JSON containing 100% original chat keys and zero internal metadata.
 */
export function exportStateJson(state: HabitState, compact = false): string {
  return compact ? JSON.stringify(state) : JSON.stringify(state, null, 2);
}

export function importStateJson(
  raw: string,
): { ok: true; state: HabitState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    return { ok: false, error: 'JSON không hợp lệ. Kiểm tra lại dấu ngoặc và dấu phẩy.' };
  }
  return validateHabitStateObject(parsed);
}

interface RawAiPatch {
  boss?: {
    name?: unknown;
    max?: unknown;
  };
  boss_quests?: unknown;
}

/**
 * Patches ONLY boss and/or boss_quests from AI JSON output without overwriting
 * EXP, Gold, HP, Shields, Streak, or habits.
 * When updating Boss, ALWAYS resets boss.hp = boss.max so new Boss does not inherit hp: 0.
 */
export function applyAiPatch(
  inputState: HabitState,
  raw: string,
): { ok: true; state: HabitState; summary: string } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    return { ok: false, error: 'Gói JSON Patch không hợp lệ.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Gói Patch phải là JSON object dạng { boss?, boss_quests? }.' };
  }

  const patch = parsed as RawAiPatch;
  const hasBoss = patch.boss !== undefined;
  const hasQuests = patch.boss_quests !== undefined;

  if (!hasBoss && !hasQuests) {
    return { ok: false, error: 'Gói Patch rỗng — cần có ít nhất "boss" hoặc "boss_quests".' };
  }

  const next = structuredClone(inputState);
  const parts: string[] = [];

  if (hasBoss) {
    if (!isPlainObject(patch.boss)) {
      return { ok: false, error: 'Trường "boss" phải là object { name, max }.' };
    }
    const name = typeof patch.boss.name === 'string' ? patch.boss.name.trim() : '';
    const max = patch.boss.max;
    if (!name) {
      return { ok: false, error: 'Tên Boss ("boss.name") không được rỗng.' };
    }
    if (typeof max !== 'number' || !Number.isInteger(max) || max <= 0) {
      return { ok: false, error: 'HP Boss ("boss.max") phải là số nguyên dương.' };
    }
    next.boss = {
      name,
      hp: max, // CRITICAL: always reset hp = max for new weekly Boss
      max,
      cleared: inputState.boss.cleared,
      week_start: inputState.today,
    };
    parts.push(`Boss mới "${name}" (${max}/${max} HP)`);
  }

  if (hasQuests) {
    if (!Array.isArray(patch.boss_quests)) {
      return { ok: false, error: 'Trường "boss_quests" phải là mảng.' };
    }
    const existingIds = new Set(next.boss_quests.map((q) => q.id));
    let seq = next.boss_quests.length + 1;
    const added: BossQuest[] = [];

    for (let i = 0; i < patch.boss_quests.length; i++) {
      const q = patch.boss_quests[i];
      if (!isPlainObject(q)) {
        return { ok: false, error: `Quest #${i + 1} không phải object hợp lệ.` };
      }
      const title =
        typeof q.title === 'string'
          ? q.title.trim()
          : typeof q.name === 'string'
            ? q.name.trim()
            : '';
      if (!title) {
        return { ok: false, error: `Quest #${i + 1} thiếu tiêu đề ("title").` };
      }
      const diff = q.diff;
      if (typeof diff !== 'string' || !VALID_QUEST_DIFFS.includes(diff as QuestDifficulty)) {
        return {
          ok: false,
          error: `Quest #${i + 1} có độ khó "${String(diff)}" không hợp lệ (chỉ chấp nhận: ${VALID_QUEST_DIFFS.join(', ')}).`,
        };
      }

      let id = typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `Q${seq++}`;
      while (existingIds.has(id)) {
        id = `Q${seq++}`;
      }
      existingIds.add(id);

      added.push({
        id,
        title,
        diff: diff as QuestDifficulty,
        status: 'PENDING',
        due: typeof q.due === 'string' && q.due.trim() ? q.due.trim() : inputState.today,
      });
    }

    next.boss_quests.push(...added);
    parts.push(`+${added.length} Boss Quest mới`);
  }

  return {
    ok: true,
    state: next,
    summary: `Đã áp dụng Patch: ${parts.join(' · ')} (giữ nguyên EXP/Gold/HP/Khiên/Streak).`,
  };
}

export function buildGoogleTasksPrompt(state: HabitState): string {
  const pending = state.boss_quests.filter((q) => !q.status || q.status === 'PENDING');
  const questLines =
    pending.length > 0
      ? pending
          .map((q) => `- [${q.id}] (${q.diff}) ${q.title} — Hạn: ${q.due ?? state.today}`)
          .join('\n')
      : `- (Chưa có Boss Quest nào chờ đồng bộ — gợi ý 1–2 nhiệm vụ phụ cho Boss "${state.boss.name}" ngày ${state.today})`;

  return [
    'Hãy tạo giúp tôi các task sau trong **Google Tasks** (KHÔNG tạo trên Google Calendar):',
    'QUY TẮC BẮT BUỘC: CHỈ gắn ngày đến hạn, **KHÔNG gắn giờ cố định**.',
    '',
    `Ngày hiệu lực: ${state.today} (${getDayLabelVN(state.today)})`,
    `Boss tuần hiện tại: ${state.boss.name} (${state.boss.hp}/${state.boss.max} HP)`,
    '',
    'Danh sách Boss Quests:',
    questLines,
  ].join('\n');
}

export function buildWeeklyReport(
  state: HabitState,
  notes: readonly CheckinNote[] = [],
): string {
  const scheduledToday = state.habits.filter((h) => isHabitScheduledOn(h, state.today)).length;
  const summary = computeWeeklySummary(state, notes);

  const issueLine = summary.topIssueHabit
    ? `- Thói quen cần chú ý nhất: #${summary.topIssueHabit.id} ${summary.topIssueHabit.name} (${summary.topIssueHabit.miss} MISS, ${summary.topIssueHabit.nho} NHỎ)`
    : '- Thói quen cần chú ý nhất: Chưa có thói quen nào trượt hoặc NHỎ.';

  const reasonLine = summary.topReason
    ? `- Lý do lặp lại nhiều nhất: "${summary.topReason.reason}" (${summary.topReason.count} lần)`
    : '- Lý do lặp lại nhiều nhất: Chưa ghi nhận ghi chú.';

  const notesBlock =
    summary.recentNotes.length > 0
      ? [
          'Ghi chú NHỎ / MISS gần nhất:',
          ...summary.recentNotes.map(
            (n) => `- ${n.date} | #${n.habitId} (${n.status}): ${n.reason}`,
          ),
        ]
      : [];

  return [
    `WEEKLY / EVOLVE — Habit OS v${state.ver} (${state.today})`,
    `- Level: Lv.${state.lv} (${state.xp}/${state.xp_next} EXP) | HP: ${state.hp}/${state.hp_max} | Gold: ${state.gold}G`,
    `- Streak: ${state.streak} (Best: ${state.best_streak}) | Perfect: ${state.perfect_total} (chuỗi ${state.perfect_streak}/3) | Khiên: ${state.shields}/${state.shields_max}`,
    `- Boss: ${state.boss.name} (${state.boss.hp}/${state.boss.max} HP, đã hạ: ${state.boss.cleared})`,
    `- Tỉ lệ thực hiện: ${summary.totalOk} OK (${summary.okPct}%) / ${summary.totalNho} NHỎ (${summary.nhoPct}%) / ${summary.totalMiss} MISS (${summary.missPct}%) | Lịch hôm nay: ${scheduledToday} món`,
    issueLine,
    reasonLine,
    `- Huy hiệu (${state.achievements.length}/10): ${state.achievements.join(', ') || 'Chưa có'}`,
    '',
    ...(notesBlock.length > 0 ? [...notesBlock, ''] : []),
    'Hãy phân tích 1 rào cản lớn nhất, 1 chỉnh sửa môi trường nhỏ nhất và nếu cần hãy trả về gói JSON Patch `{ "boss": { "name": "...", "max": 70 }, "boss_quests": [{ "title": "...", "diff": "Dễ|Vừa|Khó|Siêu khó" }] }`.',
    '',
    'week_log:',
    JSON.stringify(state.week_log),
    '',
    '[STATE]',
    exportStateJson(state, true),
  ].join('\n');
}
