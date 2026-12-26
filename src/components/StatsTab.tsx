import { useMemo, useState } from 'react';
import { BarChart3, CalendarDays, ClipboardCopy, MessageSquareWarning, Sparkles } from 'lucide-react';
import {
  addDaysDDMMYYYY,
  computeWeeklySummary,
  parseDateDDMMYYYY,
} from '../engine/rulesEngine';
import { buildWeeklyReport } from '../engine/storage';
import type { HabitState, RuntimeMeta, WeekLogEntry } from '../engine/types';

interface StatsTabProps {
  state: HabitState;
  meta: RuntimeMeta;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

type DayHeatLevel = 'empty' | 'perfect' | 'ok' | 'nho' | 'miss';

interface HeatmapCell {
  date: string;
  level: DayHeatLevel;
  okCount: number;
  nhoCount: number;
  missCount: number;
  perfect: boolean;
  isFuture: boolean;
  isToday: boolean;
}

const HEATMAP_WEEKS = 10;
const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

const CELL_COLORS: Record<DayHeatLevel, string> = {
  empty: 'bg-slate-800/60 border-slate-700/40',
  perfect: 'bg-emerald-400 border-emerald-300/60',
  ok: 'bg-emerald-600/80 border-emerald-500/50',
  nho: 'bg-amber-400/85 border-amber-300/60',
  miss: 'bg-rose-500/85 border-rose-400/60',
};

function classifyDay(entry: WeekLogEntry | undefined): {
  level: DayHeatLevel;
  okCount: number;
  nhoCount: number;
  missCount: number;
  perfect: boolean;
} {
  if (!entry) {
    return { level: 'empty', okCount: 0, nhoCount: 0, missCount: 0, perfect: false };
  }
  let okCount = 0;
  let nhoCount = 0;
  let missCount = 0;
  for (const [key, val] of Object.entries(entry)) {
    if (key === 'perfect') continue;
    if (val === 'OK') okCount += 1;
    else if (val === 'NHỎ') nhoCount += 1;
    else if (val === 'MISS') missCount += 1;
  }
  const perfect = entry.perfect === true;
  if (perfect) return { level: 'perfect', okCount, nhoCount, missCount, perfect };
  if (missCount > 0) return { level: 'miss', okCount, nhoCount, missCount, perfect };
  if (nhoCount > 0) return { level: 'nho', okCount, nhoCount, missCount, perfect };
  if (okCount > 0) return { level: 'ok', okCount, nhoCount, missCount, perfect };
  return { level: 'empty', okCount, nhoCount, missCount, perfect };
}

function buildHeatmapWeeks(state: HabitState): HeatmapCell[][] {
  const todayDate = parseDateDDMMYYYY(state.today);
  // Convert JS getDay() (0=Sun..6=Sat) to Monday-based offset (0=Mon..6=Sun)
  const monOffset = (todayDate.getDay() + 6) % 7;
  const currentWeekMonday = addDaysDDMMYYYY(state.today, -monOffset);
  const startMonday = addDaysDDMMYYYY(currentWeekMonday, -(HEATMAP_WEEKS - 1) * 7);
  const todayTs = todayDate.getTime();

  const weeks: HeatmapCell[][] = [];
  for (let w = 0; w < HEATMAP_WEEKS; w++) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const dateStr = addDaysDDMMYYYY(startMonday, w * 7 + d);
      const cellTs = parseDateDDMMYYYY(dateStr).getTime();
      const rawEntry =
        dateStr === state.today
          ? {
              ...state.week_log[dateStr],
              ...state.today_log,
            }
          : state.week_log[dateStr];
      const info = classifyDay(rawEntry);
      col.push({
        date: dateStr,
        ...info,
        isFuture: cellTs > todayTs,
        isToday: dateStr === state.today,
      });
    }
    weeks.push(col);
  }
  return weeks;
}

export function StatsTab({ state, meta, onNotify }: StatsTabProps) {
  const notes = meta.notes ?? [];
  const summary = useMemo(() => computeWeeklySummary(state, notes), [state, notes]);
  const heatmapWeeks = useMemo(() => buildHeatmapWeeks(state), [state]);
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const maxHabitTotal = useMemo(
    () =>
      Math.max(
        1,
        ...state.habits.map((h) => h.stats.ok + h.stats.nho + h.stats.miss),
      ),
    [state.habits],
  );

  const handleCopyWeekly = async () => {
    try {
      await navigator.clipboard.writeText(buildWeeklyReport(state, notes));
      onNotify('Đã copy Báo cáo Tuần (WEEKLY/EVOLVE)!', 'success');
    } catch {
      onNotify('Không thể tự copy — hãy copy trong tab Cầu nối.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact KPI Row */}
      <section aria-label="Tỷ lệ hoàn thành" className="grid grid-cols-4 gap-2">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-2.5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300/80">OK</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-emerald-300">
            {summary.okPct}%
          </p>
          <p className="text-[10px] tabular-nums text-slate-400">{summary.totalOk} lần</p>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-2.5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-300/80">NHỎ</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-amber-300">
            {summary.nhoPct}%
          </p>
          <p className="text-[10px] tabular-nums text-slate-400">{summary.totalNho} lần</p>
        </div>
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/25 p-2.5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-300/80">MISS</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-rose-300">
            {summary.missPct}%
          </p>
          <p className="text-[10px] tabular-nums text-slate-400">{summary.totalMiss} lần</p>
        </div>
        <div className="rounded-xl border border-sky-500/30 bg-sky-950/25 p-2.5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-sky-300/80">Perfect</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-sky-200">
            {state.perfect_total}
          </p>
          <p className="text-[10px] tabular-nums text-slate-400">{summary.perfectDays}/{summary.loggedDays} ngày</p>
        </div>
      </section>

      {/* 10-Week Heatmap */}
      <section
        aria-labelledby="heatmap-heading"
        className="space-y-2.5 rounded-2xl border border-slate-800/90 bg-[#111827] p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="heatmap-heading"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300"
          >
            <CalendarDays className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Lịch nhiệt {HEATMAP_WEEKS} tuần gần nhất
          </h2>
          <span className="text-[10px] text-slate-500">Chạm ô để xem</span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {/* Mon-Sun labels */}
          <div className="grid shrink-0 grid-rows-7 gap-1 pr-0.5 text-[9px] font-semibold text-slate-500">
            {DAY_LABELS.map((lbl) => (
              <div key={lbl} className="flex h-5 items-center justify-end">
                {lbl}
              </div>
            ))}
          </div>

          {/* Week columns */}
          <div className="grid flex-1 grid-cols-10 gap-1 min-w-[230px]">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1">
                {week.map((cell) => (
                  <button
                    key={cell.date}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() => setSelectedCell(cell)}
                    aria-label={`${cell.date}: ${cell.perfect ? 'Perfect Day' : cell.level}`}
                    className={`h-5 w-full rounded-[4px] border transition ${
                      cell.isFuture
                        ? 'bg-slate-900/40 border-slate-800/40 opacity-35'
                        : `${CELL_COLORS[cell.level]} active:scale-95`
                    } ${cell.isToday ? 'ring-1 ring-amber-300 ring-offset-1 ring-offset-[#111827]' : ''}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Legend + Selected Day info */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-slate-400">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-slate-800/80 border border-slate-700/60" />
              Trống
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-400" />
              Perfect
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-amber-400/85" />
              NHỎ
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-rose-500/85" />
              MISS
            </span>
          </div>

          {selectedCell && !selectedCell.isFuture && (
            <span className="rounded bg-slate-800 px-2 py-0.5 font-medium text-slate-200 tabular-nums">
              {selectedCell.date}:{' '}
              {selectedCell.level === 'empty'
                ? 'Chưa ghi nhận'
                : `${selectedCell.okCount} OK · ${selectedCell.nhoCount} NHỎ · ${selectedCell.missCount} MISS${
                    selectedCell.perfect ? ' ★ Perfect' : ''
                  }`}
            </span>
          )}
        </div>
      </section>

      {/* Per-Habit Stacked Bar Chart (pure CSS) */}
      <section
        aria-labelledby="habit-chart-heading"
        className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#111827] p-3.5"
      >
        <h2
          id="habit-chart-heading"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300"
        >
          <BarChart3 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          Tiến độ theo từng thói quen
        </h2>

        {state.habits.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có thói quen nào để thống kê.</p>
        ) : (
          <div className="space-y-3">
            {state.habits.map((h) => {
              const total = h.stats.ok + h.stats.nho + h.stats.miss;
              const okW = (h.stats.ok / maxHabitTotal) * 100;
              const nhoW = (h.stats.nho / maxHabitTotal) * 100;
              const missW = (h.stats.miss / maxHabitTotal) * 100;
              return (
                <div key={h.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-200">
                      #{h.id} {h.name}
                    </span>
                    <span className="shrink-0 text-[10px] tabular-nums text-slate-400">
                      <span className="text-emerald-300">{h.stats.ok}</span> /{' '}
                      <span className="text-amber-300">{h.stats.nho}</span> /{' '}
                      <span className="text-rose-300">{h.stats.miss}</span>
                    </span>
                  </div>
                  <div
                    role="img"
                    aria-label={`${h.name}: ${h.stats.ok} OK, ${h.stats.nho} NHỎ, ${h.stats.miss} MISS`}
                    className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800/90"
                  >
                    {total > 0 && (
                      <>
                        {h.stats.ok > 0 && (
                          <div style={{ width: `${okW}%` }} className="h-full bg-emerald-500" />
                        )}
                        {h.stats.nho > 0 && (
                          <div style={{ width: `${nhoW}%` }} className="h-full bg-amber-400" />
                        )}
                        {h.stats.miss > 0 && (
                          <div style={{ width: `${missW}%` }} className="h-full bg-rose-500" />
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* WEEKLY Summary & Notes */}
      <section
        aria-labelledby="weekly-summary-heading"
        className="space-y-3 rounded-2xl border border-violet-500/30 bg-[#131326] p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="weekly-summary-heading"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            Tổng kết Tuần (WEEKLY)
          </h2>
          <span className="text-[10px] text-violet-300/70">
            {summary.totalCheckins} lượt check-in
          </span>
        </div>

        <div className="space-y-2 text-xs text-slate-200">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <p className="text-[10px] uppercase tracking-wide text-slate-400">
              Thói quen trượt / NHỎ nhiều nhất
            </p>
            <p className="mt-0.5 font-semibold text-slate-100">
              {summary.topIssueHabit
                ? `#${summary.topIssueHabit.id} ${summary.topIssueHabit.name} (${summary.topIssueHabit.miss} MISS · ${summary.topIssueHabit.nho} NHỎ)`
                : 'Chưa có thói quen nào bị trượt hoặc NHỎ — quá đỉnh!'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <p className="text-[10px] uppercase tracking-wide text-slate-400">
              Lý do lặp lại nhiều nhất
            </p>
            <p className="mt-0.5 font-semibold text-slate-100">
              {summary.topReason
                ? `"${summary.topReason.reason}" (${summary.topReason.count} lần)`
                : 'Chưa có ghi chú lý do NHỎ / MISS.'}
            </p>
          </div>
        </div>

        {summary.recentNotes.length > 0 && (
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              <MessageSquareWarning className="h-3 w-3 text-amber-300" aria-hidden="true" />
              Ghi chú NHỎ / MISS gần đây
            </p>
            <ul className="space-y-1.5">
              {summary.recentNotes.map((n) => (
                <li
                  key={n.id}
                  className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-[11px] text-slate-300"
                >
                  <span className="font-semibold text-slate-400 tabular-nums">{n.date}</span>{' '}
                  <span
                    className={`font-bold ${
                      n.status === 'MISS' ? 'text-rose-300' : 'text-amber-300'
                    }`}
                  >
                    [{n.status}]
                  </span>{' '}
                  #{n.habitId}: {n.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          onClick={handleCopyWeekly}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 text-xs font-bold text-violet-100 transition hover:bg-violet-500/25"
        >
          <ClipboardCopy className="h-4 w-4 text-violet-300" aria-hidden="true" />
          Copy Báo cáo Tuần (WEEKLY/EVOLVE)
        </button>
      </section>
    </div>
  );
}
