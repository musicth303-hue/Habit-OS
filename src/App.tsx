import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, CalendarCheck2, Link2, RefreshCw, Store } from 'lucide-react';
import { createInitialMeta, createSeedState } from './data/seedState';
import { BridgeTab } from './components/BridgeTab';
import {
  CatchUpDialog,
  ChestDialog,
  PauseDialog,
  ResetConfirmDialog,
  SosDialog,
} from './components/Dialogs';
import { HeaderHUD } from './components/HeaderHUD';
import {
  HabitManagerDialog,
  QuestTemplateDialog,
  QuickNoteDialog,
  RewardManagerDialog,
  type PendingNoteTarget,
} from './components/Phase2Dialogs';
import { ShopTab } from './components/ShopTab';
import { StatsTab } from './components/StatsTab';
import { Toast, type ToastMessage } from './components/Toast';
import { TodayTab } from './components/TodayTab';
import {
  addBossQuest,
  addHabit,
  addReward,
  advanceToNextDay,
  applyCatchUp,
  applyPause,
  buyGameItem,
  buyRealReward,
  checkinHabit,
  deleteHabit,
  deleteReward,
  detectDayTransition,
  ensureTodayLog,
  getEffectiveDate,
  openPendingChest,
  removeBossQuest,
  resolveBossQuest,
  resumePause,
  toggleHabitHidden,
  updateHabit,
  updateReward,
  upsertCheckinNote,
} from './engine/rulesEngine';
import {
  applyAiPatch,
  attachUndoSnapshot,
  clearPersistedApp,
  importStateJson,
  loadPersistedApp,
  restoreUndoSnapshot,
  savePersistedApp,
} from './engine/storage';
import type {
  CheckinStatus,
  ChestRollResult,
  GapDayChoice,
  Habit,
  HabitDraft,
  HabitState,
  QuestDifficulty,
  QuestOutcome,
  RewardDraft,
  RuntimeMeta,
} from './engine/types';

type TabId = 'today' | 'stats' | 'shop' | 'bridge';

const TABS: readonly { id: TabId; label: string; icon: typeof CalendarCheck2 }[] = [
  { id: 'today', label: 'Hôm nay', icon: CalendarCheck2 },
  { id: 'stats', label: 'Thống kê', icon: BarChart3 },
  { id: 'shop', label: 'Shop', icon: Store },
  { id: 'bridge', label: 'Cầu nối', icon: Link2 },
];

export function App() {
  const initial = useMemo(() => loadPersistedApp(), []);
  const [state, setState] = useState<HabitState>(initial.state);
  const [meta, setMeta] = useState<RuntimeMeta>(initial.meta);
  const [tab, setTab] = useState<TabId>('today');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [sosHabit, setSosHabit] = useState<Habit | null>(null);
  const [chestResult, setChestResult] = useState<ChestRollResult | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [gapDates, setGapDates] = useState<string[]>([]);
  const [noteTarget, setNoteTarget] = useState<PendingNoteTarget | null>(null);
  const [questModalOpen, setQuestModalOpen] = useState(false);
  const [habitManagerOpen, setHabitManagerOpen] = useState(false);
  const [rewardManagerOpen, setRewardManagerOpen] = useState(false);
  const [todayEff, setTodayEff] = useState<string>(() => getEffectiveDate());
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const didCheckTransitionRef = useRef(false);
  const stateRef = useRef<HabitState>(state);
  const metaRef = useRef<RuntimeMeta>(meta);

  useEffect(() => {
    stateRef.current = state;
    metaRef.current = meta;
  }, [state, meta]);

  const notify = useCallback(
    (input: string | string[], tone: ToastMessage['tone'] = 'info') => {
      const lines = (Array.isArray(input) ? input : [input]).filter(Boolean);
      if (lines.length === 0) return;
      setToast({ id: Date.now(), lines, tone });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 4800);
    },
    [],
  );

  // Persist to localStorage on every state/meta change
  useEffect(() => {
    savePersistedApp(state, meta);
  }, [state, meta]);

  // Register Service Worker in production with safe manual update handshake
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

    let refreshing = false;
    let registration: ServiceWorkerRegistration | null = null;

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && registration) {
        registration.update().catch(() => {});
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        registration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(installing);
            }
          });
        });
      })
      .catch(() => {
        // Offline or registration blocked — keep app usable
      });

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const handleApplySwUpdate = () => {
    if (!waitingWorker) return;
    // Flush latest state/meta before handing control to the new SW
    savePersistedApp(stateRef.current, metaRef.current);
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    setWaitingWorker(null);
  };

  // Day rollover & Catch-up Gap Detection on initial load
  useEffect(() => {
    if (didCheckTransitionRef.current) return;
    didCheckTransitionRef.current = true;
    const eff = getEffectiveDate();
    setTodayEff(eff);
    const transition = detectDayTransition(state, eff);

    if (transition.kind === 'next') {
      const res = advanceToNextDay(state, meta, eff);
      setState(res.state);
      setMeta(res.meta);
      if (res.events.length > 0) notify(res.events, 'info');
    } else if (transition.kind === 'gap') {
      setGapDates(transition.gapDates);
    }
  }, [state, meta, notify]);

  const handleCheckin = (habitId: number, status: CheckinStatus) => {
    const habit = state.habits.find((h) => h.id === habitId);
    const res = checkinHabit(state, meta, habitId, status);
    const nextMeta = attachUndoSnapshot(state, meta, res.meta, `Check-in #${habitId} ${status}`);
    setState(res.state);
    setMeta(nextMeta);
    notify(res.events, res.koTriggered ? 'error' : status === 'MISS' ? 'info' : 'success');
    if (habit && (status === 'NHỎ' || status === 'MISS')) {
      setNoteTarget({
        habitId,
        habitName: habit.name,
        status,
        date: state.today,
      });
    }
  };

  const handleSaveQuickNote = (target: PendingNoteTarget, reason: string) => {
    const nextMeta = upsertCheckinNote(meta, {
      date: target.date,
      habitId: target.habitId,
      habitName: target.habitName,
      status: target.status,
      reason,
    });
    setMeta(nextMeta);
    setNoteTarget(null);
    notify(`📝 Đã lưu ghi chú cho #${target.habitId} (${target.status}).`, 'success');
  };

  const handleAddBossQuest = (title: string, diff: QuestDifficulty) => {
    const res = addBossQuest(state, title, diff, state.today);
    if (!res.ok) return { ok: false, error: res.error };
    setMeta(attachUndoSnapshot(state, meta, meta, `Thêm Quest ${res.quest.id}`));
    setState(res.state);
    notify(`⚔️ Đã thêm [${res.quest.id}] (${res.quest.diff}) ${res.quest.title}`, 'success');
    return { ok: true };
  };

  const handleRemoveBossQuest = (questId: string) => {
    const next = removeBossQuest(state, questId);
    setMeta(attachUndoSnapshot(state, meta, meta, `Xoá Quest ${questId}`));
    setState(next);
    notify(`Đã xoá Boss Quest ${questId}.`, 'info');
  };

  const handleAddHabit = (draft: HabitDraft) => {
    const res = addHabit(state, draft);
    if (!res.ok) return { ok: false, error: res.error };
    setMeta(attachUndoSnapshot(state, meta, meta, `Thêm thói quen #${res.habit.id}`));
    setState(res.state);
    notify(`✅ Đã thêm thói quen #${res.habit.id}: ${res.habit.name}`, 'success');
    return { ok: true };
  };

  const handleUpdateHabit = (habitId: number, draft: HabitDraft) => {
    const res = updateHabit(state, habitId, draft);
    if (!res.ok) return { ok: false, error: res.error };
    setMeta(attachUndoSnapshot(state, meta, meta, `Sửa thói quen #${habitId}`));
    setState(res.state);
    notify(`✏️ Đã cập nhật thói quen #${habitId}.`, 'success');
    return { ok: true };
  };

  const handleDeleteHabit = (habitId: number) => {
    const res = deleteHabit(state, meta, habitId);
    if (!res.ok) {
      notify(res.error, 'error');
      return;
    }
    setMeta(attachUndoSnapshot(state, meta, res.meta, `Xoá thói quen #${habitId}`));
    setState(res.state);
    notify(`🗑️ Đã xoá thói quen #${habitId}.`, 'info');
  };

  const handleToggleHabitHidden = (habitId: number) => {
    const nextMeta = toggleHabitHidden(meta, habitId);
    const hidden = nextMeta.hiddenHabitIds.includes(habitId);
    setMeta(attachUndoSnapshot(state, meta, nextMeta, `${hidden ? 'Ẩn' : 'Hiện'} #${habitId}`));
    notify(hidden ? `👁️‍🗨️ Đã tạm ẩn thói quen #${habitId}.` : `👁️ Đã hiện lại thói quen #${habitId}.`, 'info');
  };

  const handleAddReward = (draft: RewardDraft) => {
    const res = addReward(state, draft);
    if (!res.ok) return { ok: false, error: res.error };
    setMeta(attachUndoSnapshot(state, meta, meta, 'Thêm phần thưởng Shop'));
    setState(res.state);
    notify(`🎁 Đã thêm phần thưởng: ${draft.name.trim()}`, 'success');
    return { ok: true };
  };

  const handleUpdateReward = (rewardId: number, draft: RewardDraft) => {
    const res = updateReward(state, rewardId, draft);
    if (!res.ok) return { ok: false, error: res.error };
    setMeta(attachUndoSnapshot(state, meta, meta, 'Sửa phần thưởng Shop'));
    setState(res.state);
    notify('✏️ Đã cập nhật phần thưởng Shop.', 'success');
    return { ok: true };
  };

  const handleDeleteReward = (rewardId: number) => {
    const res = deleteReward(state, rewardId);
    if (!res.ok) {
      notify(res.error, 'error');
      return;
    }
    setMeta(attachUndoSnapshot(state, meta, meta, 'Xoá phần thưởng Shop'));
    setState(res.state);
    notify('🗑️ Đã xoá phần thưởng Shop.', 'info');
  };

  const handleResolveQuest = (questId: string, outcome: QuestOutcome) => {
    const res = resolveBossQuest(state, meta, questId, outcome);
    const nextMeta = attachUndoSnapshot(state, meta, res.meta, `Quest ${questId} ${outcome}`);
    setState(res.state);
    setMeta(nextMeta);
    notify(res.events, outcome === 'MISS' || res.koTriggered ? 'error' : 'success');
  };

  const handleUndo = () => {
    const restored = restoreUndoSnapshot(meta);
    if (!restored) return;
    setState(restored.state);
    setMeta(restored.meta);
    notify(`↩️ Đã hoàn tác: ${restored.label}`, 'info');
  };

  const handleOpenPendingChest = () => {
    const res = openPendingChest(state, meta);
    const nextMeta = attachUndoSnapshot(state, meta, res.meta, 'Mở Rương Bí Ấn');
    setState(res.state);
    setMeta(nextMeta);
    if (res.chestRoll) setChestResult(res.chestRoll);
    if (res.events.length > 0) notify(res.events, 'success');
  };

  const handleBuyGameItem = (itemId: 'potion' | 'shield' | 'chest') => {
    const res = buyGameItem(state, meta, itemId);
    const changed = res.state.gold !== state.gold;
    const nextMeta = changed
      ? attachUndoSnapshot(state, meta, res.meta, `Mua vật phẩm (${itemId})`)
      : res.meta;
    setState(res.state);
    setMeta(nextMeta);
    if (res.chestRoll) setChestResult(res.chestRoll);
    notify(res.events, changed ? 'success' : 'error');
  };

  const handleBuyRealReward = (rewardId: number) => {
    const res = buyRealReward(state, rewardId);
    if (res.ok) {
      setMeta(attachUndoSnapshot(state, meta, meta, 'Đổi thưởng Shop'));
      setState(res.state);
      notify(res.events, 'success');
    } else {
      notify(res.events, 'error');
    }
  };

  const handlePauseConfirm = (untilDDMMYYYY: string, reason: string): string | undefined => {
    const res = applyPause(state, untilDDMMYYYY, reason);
    if (res.error) return res.error;
    setMeta(attachUndoSnapshot(state, meta, meta, `PAUSE đến ${untilDDMMYYYY}`));
    setState(res.state);
    notify(res.events, 'info');
    return undefined;
  };

  const handleResumePause = () => {
    const next = resumePause(state);
    setMeta(attachUndoSnapshot(state, meta, meta, 'RESUME PAUSE'));
    setState(next);
    notify('▶️ Đã kết thúc kỳ PAUSE sớm — quay lại lịch chạy!', 'success');
  };

  const handleApplyCatchUp = (choices: GapDayChoice[]) => {
    const eff = getEffectiveDate();
    setTodayEff(eff);
    const res = applyCatchUp(state, meta, choices, eff);
    const nextMeta = attachUndoSnapshot(state, meta, res.meta, 'Catch-up các ngày trống');
    setState(res.state);
    setMeta(nextMeta);
    setGapDates([]);
    notify(res.events.slice(-4), res.koTriggered ? 'error' : 'success');
  };

  const handleApplyAiPatch = (raw: string) => {
    const res = applyAiPatch(state, raw);
    if (!res.ok) return { ok: false, message: res.error };
    setMeta(attachUndoSnapshot(state, meta, meta, 'Nhập gói AI Patch'));
    setState(res.state);
    notify(res.summary, 'success');
    return { ok: true, message: res.summary };
  };

  const handleImportState = (raw: string) => {
    const res = importStateJson(raw);
    if (!res.ok) return { ok: false, message: res.error };
    const nextMeta: RuntimeMeta = {
      ...createInitialMeta(res.state.today),
      undoSnapshot: attachUndoSnapshot(state, meta, meta, 'Import [STATE]').undoSnapshot,
    };
    const nextState = ensureTodayLog(res.state, res.state.today);
    setState(nextState);
    setMeta(nextMeta);
    didCheckTransitionRef.current = true;
    const tr = detectDayTransition(nextState, getEffectiveDate());
    if (tr.kind === 'gap') {
      setGapDates(tr.gapDates);
    } else {
      setGapDates([]);
    }
    notify('✅ Đã Import [STATE] thành công!', 'success');
    return { ok: true, message: 'Đã Import [STATE] thành công!' };
  };

  const handleResetSeed = () => {
    clearPersistedApp();
    const seed = createSeedState();
    const freshMeta = createInitialMeta(seed.today);
    setState(seed);
    setMeta(freshMeta);
    setGapDates([]);
    setTab('today');
    notify('🔄 Đã khởi tạo lại Seed chuẩn tối 25/12/2026!', 'info');
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
      setTab(TABS[nextIdx].id);
    }
  };

  return (
    <div className="min-h-dvh bg-[#090d16] text-slate-100 flex flex-col">
      <HeaderHUD state={state} />

      <main className="mx-auto w-full max-w-lg flex-1 px-3.5 pt-4 pb-24">
        <div
          id="panel-today"
          role="tabpanel"
          aria-labelledby="tab-today"
          hidden={tab !== 'today'}
        >
          {tab === 'today' && (
            <TodayTab
              state={state}
              meta={meta}
              onCheckin={handleCheckin}
              onOpenSos={(h) => setSosHabit(h)}
              onResolveQuest={handleResolveQuest}
              onRemoveQuest={handleRemoveBossQuest}
              onOpenQuestModal={() => setQuestModalOpen(true)}
              onOpenHabitManager={() => setHabitManagerOpen(true)}
              onUndo={handleUndo}
              onOpenChest={handleOpenPendingChest}
              onOpenPause={() => setPauseOpen(true)}
              onResumePause={handleResumePause}
            />
          )}
        </div>

        <div
          id="panel-stats"
          role="tabpanel"
          aria-labelledby="tab-stats"
          hidden={tab !== 'stats'}
        >
          {tab === 'stats' && (
            <StatsTab
              state={state}
              meta={meta}
              onNotify={(msg, tone) => notify(msg, tone)}
            />
          )}
        </div>

        <div
          id="panel-shop"
          role="tabpanel"
          aria-labelledby="tab-shop"
          hidden={tab !== 'shop'}
        >
          {tab === 'shop' && (
            <ShopTab
              state={state}
              onBuyGameItem={handleBuyGameItem}
              onBuyRealReward={handleBuyRealReward}
              onOpenRewardManager={() => setRewardManagerOpen(true)}
            />
          )}
        </div>

        <div
          id="panel-bridge"
          role="tabpanel"
          aria-labelledby="tab-bridge"
          hidden={tab !== 'bridge'}
        >
          {tab === 'bridge' && (
            <BridgeTab
              state={state}
              notes={meta.notes ?? []}
              onApplyPatch={handleApplyAiPatch}
              onImportState={handleImportState}
              onOpenResetDialog={() => setResetOpen(true)}
              onNotify={(msg, tone) => notify(msg, tone)}
            />
          )}
        </div>
      </main>

      {/* Bottom mobile-first tab bar */}
      <nav
        aria-label="Điều hướng chính"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-800/90 bg-[#090d16]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div role="tablist" className="mx-auto grid max-w-lg grid-cols-4">
          {TABS.map((item, idx) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                id={`tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`panel-${item.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                  active
                    ? 'text-amber-300 border-t-2 border-amber-400 bg-amber-500/5'
                    : 'text-slate-400 border-t-2 border-transparent hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {waitingWorker && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 bottom-[70px] z-30 flex justify-center px-3"
        >
          <button
            type="button"
            onClick={handleApplySwUpdate}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-950/95 px-4 py-2 text-xs font-bold text-amber-100 shadow-xl backdrop-blur-md transition hover:bg-amber-900/95 active:scale-[0.98]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Có bản mới — Cập nhật
          </button>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <SosDialog habit={sosHabit} onClose={() => setSosHabit(null)} />
      <ChestDialog result={chestResult} onClose={() => setChestResult(null)} />
      <PauseDialog
        open={pauseOpen}
        today={state.today}
        used={state.pause_used_month}
        month={state.pause_month}
        onConfirm={handlePauseConfirm}
        onClose={() => setPauseOpen(false)}
      />
      <ResetConfirmDialog
        open={resetOpen}
        onConfirm={handleResetSeed}
        onClose={() => setResetOpen(false)}
      />
      <CatchUpDialog
        state={state}
        gapDates={gapDates}
        todayEff={todayEff}
        onApply={handleApplyCatchUp}
      />

      <QuickNoteDialog
        target={noteTarget}
        onSave={handleSaveQuickNote}
        onSkip={() => setNoteTarget(null)}
      />
      <QuestTemplateDialog
        open={questModalOpen}
        onAddQuest={handleAddBossQuest}
        onClose={() => setQuestModalOpen(false)}
      />
      <HabitManagerDialog
        open={habitManagerOpen}
        habits={state.habits}
        hiddenHabitIds={meta.hiddenHabitIds ?? []}
        onAdd={handleAddHabit}
        onUpdate={handleUpdateHabit}
        onDelete={handleDeleteHabit}
        onToggleHidden={handleToggleHabitHidden}
        onClose={() => setHabitManagerOpen(false)}
      />
      <RewardManagerDialog
        open={rewardManagerOpen}
        rewards={state.rewards}
        onAdd={handleAddReward}
        onUpdate={handleUpdateReward}
        onDelete={handleDeleteReward}
        onClose={() => setRewardManagerOpen(false)}
      />
    </div>
  );
}

export default App;
