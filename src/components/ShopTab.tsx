import { Coins, Dices, FlaskConical, Settings2, Shield, ShoppingBag, Sparkles } from 'lucide-react';
import { GAME_SHOP_ITEMS } from '../engine/rules';
import type { HabitState } from '../engine/types';

interface ShopTabProps {
  state: HabitState;
  onBuyGameItem: (itemId: 'potion' | 'shield' | 'chest') => void;
  onBuyRealReward: (rewardId: number) => void;
  onOpenRewardManager: () => void;
}

export function ShopTab({
  state,
  onBuyGameItem,
  onBuyRealReward,
  onOpenRewardManager,
}: ShopTabProps) {
  const iconFor = (id: 'potion' | 'shield' | 'chest') => {
    if (id === 'potion') return <FlaskConical className="h-5 w-5 text-rose-300" aria-hidden="true" />;
    if (id === 'shield') return <Shield className="h-5 w-5 text-sky-300" aria-hidden="true" />;
    return <Dices className="h-5 w-5 text-amber-300" aria-hidden="true" />;
  };

  return (
    <div className="space-y-5">
      {/* Balance header */}
      <div className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-950/40 to-slate-900 p-4">
        <div>
          <p className="text-xs font-medium text-amber-200/80">Số dư hiện tại</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-2xl font-extrabold tabular-nums text-amber-300">
            <Coins className="h-6 w-6" aria-hidden="true" />
            {state.gold}G
          </p>
        </div>
        <div className="text-right text-xs text-slate-300 tabular-nums">
          <p>HP: {state.hp}/{state.hp_max}</p>
          <p>Khiên: {state.shields}/{state.shields_max}</p>
        </div>
      </div>

      {/* Game Items */}
      <section aria-labelledby="shop-game-heading" className="space-y-2.5">
        <h2
          id="shop-game-heading"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          Vật phẩm RPG
        </h2>

        <div className="space-y-2.5">
          {GAME_SHOP_ITEMS.map((item) => {
            const cantAfford = state.gold < item.cost;
            const capped =
              (item.id === 'potion' && state.hp >= state.hp_max) ||
              (item.id === 'shield' && state.shields >= state.shields_max);

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#111827] p-3.5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800/90">
                    {iconFor(item.id)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-100">{item.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-400">{item.description}</p>
                    {capped && (
                      <p className="mt-1 text-[11px] font-medium text-emerald-400">
                        {item.id === 'potion' ? 'HP đang đầy' : 'Khiên đang đầy'}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={cantAfford || capped}
                  onClick={() => onBuyGameItem(item.id)}
                  className="min-h-[44px] shrink-0 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 text-xs font-bold tabular-nums text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.98] disabled:opacity-35"
                >
                  {item.cost}G
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Real-life Rewards */}
      <section aria-labelledby="shop-real-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="shop-real-heading"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Đổi thưởng đời thực
          </h2>
          <button
            type="button"
            onClick={onOpenRewardManager}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Settings2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            Quản lý
          </button>
        </div>

        <div className="space-y-2.5">
          {state.rewards.map((r) => {
            const cantAfford = state.gold < r.cost;
            return (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#111827] p-3.5"
              >
                <div className="min-w-0">
                  <span className="inline-block rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-300">
                    Bậc {r.tier}
                  </span>
                  <h3 className="mt-1 text-sm font-semibold text-slate-100">{r.name}</h3>
                </div>

                <button
                  type="button"
                  disabled={cantAfford}
                  onClick={() => onBuyRealReward(r.id)}
                  className="min-h-[44px] shrink-0 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 text-xs font-bold tabular-nums text-emerald-200 transition hover:bg-emerald-500/25 active:scale-[0.98] disabled:opacity-35"
                >
                  {r.cost}G
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
