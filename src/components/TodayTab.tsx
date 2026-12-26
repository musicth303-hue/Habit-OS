import {
  AlertTriangle,
  Award,
  Check,
  Gift,
  HelpCircle,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  Settings2,
  Sprout,
  Swords,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS, BOSS_QUEST_TABLE, getWildcardSpec } from '../engine/rules';
import {
  getDailyBudgetTable,
  getDayLabelVN,
  getScheduledHabitsForDate,
  isPausedOnDate,
} from '../engine/rulesEngine';
import type { CheckinStatus, Habit, HabitState, QuestOutcome, RuntimeMeta } from '../engine/types';

interface TodayTabProps {
  state: HabitState;
  meta: RuntimeMeta;
  onCheckin: (habitId: number, status: CheckinStatus) => void;
  onOpenSos: (habit: Habit) => void;
  onResolveQuest: (questId: string, outcome: QuestOutcome) => void;
  onRemoveQuest: (questId: string) => void;
  onOpenQuestModal: () => void;
  onOpenHabitManager: () => void;
  onUndo: () => void;
  onOpenChest: () => void;
  onOpenPause: () => void;
  onResumePause: () => void;
}

const STATUS_STYLE: Record<string, string> = {
  OK: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  NHỎ: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  MISS: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  PENDING: 'bg-slate-800/80 text-slate-300 border-slate-700',
};

export function TodayTab({
  state,
  meta,
  onCheckin,
  onOpenSos,
  onResolveQuest,
  onRemoveQuest,
  onOpenQuestModal,
  onOpenHabitManager,
  onUndo,
  onOpenChest,
  onOpenPause,
  onResumePause,
}: TodayTabProps) {
  const scheduled = getScheduledHabitsForDate(state, state.today, meta.hiddenHabitIds ?? []);
  const hiddenCount = (meta.hiddenHabitIds ?? []).length;
  const budget = getDailyBudgetTable(scheduled);
  const activeWildcard =
    meta.activeWildcardDate === state.today ? getWildcardSpec(meta.activeWildcard) : null;
  const paused = isPausedOnDate(state, state.today);
  const bonusReady = state.level_perks.bonus_dmg > 0 && meta.bonusDmgAppliedDate !== state.today;

  return (
    <div className="space-y-4">
      {/* Date bar + UNDO + PAUSE */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-bold text-slate-100">
            {getDayLabelVN(state.today)}, {state.today}
          </h1>
          <p className="text-xs text-slate-400">
            Perfect: {state.perfect_streak}/3 · Tổng: {state.perfect_total} · Cutoff {state.cutoff}
            {bonusReady && state.boss.hp > 0 ? ` · +${state.level_perks.bonus_dmg} dmg hôm nay` : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {paused ? (
            <button
              type="button"
              onClick={onResumePause}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Resume
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenPause}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700/80"
            >
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Pause
            </button>
          )}

          <button
            type="button"
            disabled={!meta.undoSnapshot}
            onClick={onUndo}
            title={meta.undoSnapshot ? `Hoàn tác: ${meta.undoSnapshot.label}` : 'Chưa có thao tác để hoàn tác'}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            UNDO
          </button>
        </div>
      </div>

      {/* Banners: Wildcard / GRACE / PAUSE / Buffs / Pending Chest */}
      <div className="space-y-2">
        {activeWildcard && (
          <div className="flex items-start gap-2 rounded-xl border border-violet-500/40 bg-violet-950/40 px-3 py-2 text-xs text-violet-100">
            <Zap className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
            <div>
              <strong className="font-semibold">Wildcard: {activeWildcard.name}</strong> —{' '}
              {activeWildcard.effect}
            </div>
          </div>
        )}

        {paused && (
          <div className="flex items-start gap-2 rounded-xl border border-sky-500/40 bg-sky-950/40 px-3 py-2 text-xs text-sky-100">
            <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
            <div>
              Đang bật <strong>PAUSE</strong> đến hết {state.pause_until} ({state.pause_used_month}/7
              ngày tháng {state.pause_month}). Không trừ HP & giữ nguyên Streak.
            </div>
          </div>
        )}

        {state.grace_active && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-xs text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <div>
              <strong>Cảnh báo Ân hạn (GRACE):</strong> Nếu MISS 100% thêm ngày nữa sẽ mất -15 HP và
              gãy Streak về 0! Hãy làm ít nhất 1 bản <strong>NHỎ (2 phút)</strong>.
            </div>
          </div>
        )}

        {state.buffs.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {state.buffs.map((buff, idx) => (
              <span
                key={`${buff}-${idx}`}
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
              >
                ✨ {buff}
              </span>
            ))}
          </div>
        )}

        {meta.pendingChestCount > 0 && (
          <button
            type="button"
            onClick={onOpenChest}
            className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 to-orange-500/20 px-4 py-2.5 text-left text-sm font-bold text-amber-100 transition hover:from-amber-500/30 hover:to-orange-500/30"
          >
            <span className="inline-flex items-center gap-2">
              <Gift className="h-5 w-5 text-amber-300" aria-hidden="true" />
              Mở Rương Bí Ấn ({meta.pendingChestCount} chờ mở)
            </span>
            <span className="rounded-md bg-amber-400/20 px-2 py-0.5 text-xs text-amber-200">
              Tung 1d6
            </span>
          </button>
        )}
      </div>

      {/* Scheduled Habits */}
      <section aria-labelledby="habits-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 id="habits-heading" className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Thói quen hôm nay ({scheduled.length})
            </h2>
            {hiddenCount > 0 && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                +{hiddenCount} ẩn
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500">
              W_d = {scheduled.reduce((s, h) => s + h.weight, 0)}
            </span>
            <button
              type="button"
              onClick={onOpenHabitManager}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
            >
              <Settings2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Quản lý
            </button>
          </div>
        </div>

        {scheduled.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-center text-sm text-slate-400">
            Hôm nay là ngày nghỉ — không có thói quen nào cần check-in.
          </div>
        ) : (
          scheduled.map((habit) => {
            const rawStatus = String(state.today_log[String(habit.id)] ?? 'PENDING');
            const done = rawStatus === 'OK' || rawStatus === 'NHỎ' || rawStatus === 'MISS';
            const line = budget[habit.id];

            return (
              <article
                key={habit.id}
                className="rounded-2xl border border-slate-800/90 bg-[#111827] p-3.5 shadow-sm"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-slate-300">
                        #{habit.id}
                      </span>
                      <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[11px] text-slate-400">
                        {habit.diff} · w={habit.weight}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold leading-snug text-slate-100">
                      {habit.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] tabular-nums text-slate-400">
                      OK: +{line.OK.exp} EXP / +{line.OK.gold}G / -{line.OK.bossDmg} Boss · MISS: -
                      {line.MISS.hpPenalty} HP
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                      STATUS_STYLE[rawStatus] ?? STATUS_STYLE.PENDING
                    }`}
                  >
                    {rawStatus}
                  </span>
                </div>

                {/* 1-tap thumb-friendly action row */}
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => onCheckin(habit.id, 'OK')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-[0.98] disabled:opacity-35"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    OK
                  </button>
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => onCheckin(habit.id, 'NHỎ')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/15 px-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.98] disabled:opacity-35"
                  >
                    <Sprout className="h-4 w-4" aria-hidden="true" />
                    NHỎ
                  </button>
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => onCheckin(habit.id, 'MISS')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/15 px-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 active:scale-[0.98] disabled:opacity-35"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    MISS
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSos(habit)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-sky-500/35 bg-sky-500/10 px-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/20 active:scale-[0.98]"
                  >
                    <HelpCircle className="h-4 w-4" aria-hidden="true" />
                    SOS
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Boss Quests */}
      <section aria-labelledby="quests-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="quests-heading" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-300/90">
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
            Boss Quests ({state.boss_quests.length})
          </h2>
          <button
            type="button"
            onClick={onOpenQuestModal}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-500/15 px-2 text-[11px] font-semibold text-purple-200 hover:bg-purple-500/25"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Thêm Quest
          </button>
        </div>

        {state.boss_quests.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-900/40 p-3.5 text-center text-xs text-slate-400">
            Chưa có Boss Quest nào. Bấm <strong>+ Thêm Quest</strong> để chọn từ kho mẫu / tự nhập,
            hoặc dùng <strong>Nhập gói AI</strong> ở tab <strong>Cầu nối</strong>.
          </div>
        ) : (
          state.boss_quests.map((q) => {
            const spec = BOSS_QUEST_TABLE[q.diff];
            const done = q.status === 'OK' || q.status === 'MISS';
            return (
              <article
                key={q.id}
                className="rounded-xl border border-purple-500/25 bg-[#131326] p-3"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[11px] font-bold text-purple-200">
                        {q.id}
                      </span>
                      <span className="text-[11px] text-purple-300/80">{q.diff}</span>
                      {q.due && (
                        <span className="text-[10px] text-slate-500 tabular-nums">· {q.due}</span>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-medium text-slate-100">{q.title}</h3>
                    <p className="mt-0.5 text-[11px] tabular-nums text-slate-400">
                      DONE: +{spec.exp} EXP / +{spec.gold}G / -{spec.bossDmg} Boss · MISS: -
                      {spec.hpPenalty} HP
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                        STATUS_STYLE[q.status ?? 'PENDING'] ?? STATUS_STYLE.PENDING
                      }`}
                    >
                      {q.status ?? 'PENDING'}
                    </span>
                    {!done && (
                      <button
                        type="button"
                        onClick={() => onRemoveQuest(q.id)}
                        aria-label={`Xoá Quest ${q.id}`}
                        className="rounded-lg border border-slate-700/80 bg-slate-800/70 p-1 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => onResolveQuest(q.id, 'DONE')}
                    className="min-h-[42px] rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-35"
                  >
                    DONE
                  </button>
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => onResolveQuest(q.id, 'MISS')}
                    className="min-h-[42px] rounded-lg border border-rose-500/35 bg-rose-500/15 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-35"
                  >
                    MISS
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Compact Achievements */}
      <section aria-labelledby="ach-heading" className="rounded-xl border border-slate-800/80 bg-[#111827] p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="ach-heading" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300/90">
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            Huy hiệu ({state.achievements.length}/{ACHIEVEMENTS.length})
          </h2>
          <span className="text-[11px] text-slate-500">Best Streak: {state.best_streak}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {state.achievements.length === 0 ? (
            <span className="text-xs text-slate-500">Chưa mở khóa huy hiệu nào.</span>
          ) : (
            state.achievements.map((name) => (
              <span
                key={name}
                className="rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
              >
                {name}
              </span>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
