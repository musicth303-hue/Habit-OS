import { Flame, Shield, Skull, Coins, Heart, Sparkles } from 'lucide-react';
import { getLevelTitle } from '../engine/rules';
import type { HabitState } from '../engine/types';

interface HeaderHUDProps {
  state: HabitState;
}

export function HeaderHUD({ state }: HeaderHUDProps) {
  const xpPct = Math.min(100, Math.round((state.xp / Math.max(1, state.xp_next)) * 100));
  const hpPct = Math.min(100, Math.round((state.hp / Math.max(1, state.hp_max)) * 100));
  const bossPct = Math.min(100, Math.round((state.boss.hp / Math.max(1, state.boss.max)) * 100));
  const bossDefeated = state.boss.hp <= 0;

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800/90 bg-[#090d16]/95 backdrop-blur-md">
      <div className="mx-auto max-w-lg px-3.5 pt-3 pb-2.5 space-y-2">
        {/* Row 1: Level + compact resource pills */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300 ring-1 ring-amber-400/30">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Lv.{state.lv}
              </span>
              <span className="truncate text-xs font-medium text-slate-300">
                {getLevelTitle(state.lv)}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-xs font-semibold tabular-nums">
            <span
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-300"
              title="Gold"
            >
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              {state.gold}G
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-sky-300"
              title="Khiên bảo vệ"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              {state.shields}/{state.shields_max}
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-2 py-0.5 text-orange-300"
              title="Streak liên tiếp"
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              {state.streak}
            </span>
          </div>
        </div>

        {/* Row 2: EXP & HP bars */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[11px] font-medium tabular-nums text-sky-300/90">
              <span>EXP</span>
              <span>
                {state.xp}/{state.xp_next}
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
              role="progressbar"
              aria-label="Thanh EXP"
              aria-valuenow={state.xp}
              aria-valuemin={0}
              aria-valuemax={state.xp_next}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-0.5 flex items-center justify-between text-[11px] font-medium tabular-nums text-rose-300/90">
              <span className="inline-flex items-center gap-1">
                <Heart className="h-3 w-3" aria-hidden="true" />
                HP
              </span>
              <span>
                {state.hp}/{state.hp_max}
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
              role="progressbar"
              aria-label="Thanh HP"
              aria-valuenow={state.hp}
              aria-valuemin={0}
              aria-valuemax={state.hp_max}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-600 to-pink-400 transition-all duration-300"
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Row 3: Weekly Boss bar */}
        <div className="rounded-lg border border-purple-500/25 bg-purple-950/25 px-2.5 py-1.5">
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-purple-200">
              <Skull className="h-3.5 w-3.5 shrink-0 text-purple-400" aria-hidden="true" />
              <span className="truncate">{state.boss.name}</span>
            </span>
            <span
              className={`shrink-0 font-semibold tabular-nums ${
                bossDefeated ? 'text-emerald-300' : 'text-purple-200'
              }`}
            >
              {bossDefeated ? `ĐÃ HẠ (×${state.boss.cleared})` : `${state.boss.hp}/${state.boss.max} HP`}
            </span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900"
            role="progressbar"
            aria-label="Máu Boss tuần"
            aria-valuenow={state.boss.hp}
            aria-valuemin={0}
            aria-valuemax={state.boss.max}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                bossDefeated
                  ? 'bg-emerald-400/70'
                  : 'bg-gradient-to-r from-purple-600 to-fuchsia-400'
              }`}
              style={{ width: `${bossDefeated ? 0 : bossPct}%` }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
