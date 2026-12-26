import { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  MessageSquarePlus,
  Pencil,
  Plus,
  ShoppingBag,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import {
  DAY_TOKENS,
  NOTE_REASON_PRESETS,
  QUEST_TEMPLATES,
  QUEST_TEMPLATE_CATEGORIES,
  type QuestTemplateCategory,
} from '../data/templates';
import { BOSS_QUEST_TABLE } from '../engine/rules';
import type {
  Habit,
  HabitDifficulty,
  HabitDraft,
  QuestDifficulty,
  RewardDraft,
  RewardItem,
} from '../engine/types';

function useModalDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [open]);
  return ref;
}

// ---------------------------------------------------------------------------
// 1. QuickNoteDialog (after NHỎ / MISS check-in — 1-tap skip)
// ---------------------------------------------------------------------------

export interface PendingNoteTarget {
  habitId: number;
  habitName: string;
  status: 'NHỎ' | 'MISS';
  date: string;
}

export function QuickNoteDialog({
  target,
  onSave,
  onSkip,
}: {
  target: PendingNoteTarget | null;
  onSave: (target: PendingNoteTarget, reason: string) => void;
  onSkip: () => void;
}) {
  const ref = useModalDialog(target !== null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (target) setReason('');
  }, [target]);

  const handleSave = (selectedReason?: string) => {
    if (!target) return;
    const text = (selectedReason ?? reason).trim();
    if (!text) {
      onSkip();
      return;
    }
    onSave(target, text);
  };

  return (
    <dialog
      ref={ref}
      onClose={onSkip}
      className="m-auto w-[min(92vw,420px)] rounded-2xl border border-amber-500/40 bg-[#0f172a] p-0 text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      {target && (
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-200">
                <MessageSquarePlus className="h-4 w-4 text-amber-300" aria-hidden="true" />
                Ghi chú nhanh lý do ({target.status})
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                #{target.habitId} {target.habitName} — có thể bỏ qua 1 chạm.
              </p>
            </div>
            <button
              type="button"
              onClick={onSkip}
              aria-label="Bỏ qua ghi chú"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {NOTE_REASON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleSave(preset)}
                className="min-h-[34px] rounded-full border border-slate-700 bg-slate-800/80 px-2.5 text-[11px] font-medium text-slate-200 transition hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-amber-100"
              >
                {preset}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Hoặc nhập lý do khác..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              Bỏ qua
            </button>
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={!reason.trim()}
              className="min-h-[42px] rounded-xl bg-amber-500 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-35"
            >
              Lưu ghi chú
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// 2. QuestTemplateDialog (Templates by theme + custom Boss Quest form)
// ---------------------------------------------------------------------------

const QUEST_DIFFS: readonly QuestDifficulty[] = ['Dễ', 'Vừa', 'Khó', 'Siêu khó'];

export function QuestTemplateDialog({
  open,
  onAddQuest,
  onClose,
}: {
  open: boolean;
  onAddQuest: (title: string, diff: QuestDifficulty) => { ok: boolean; error?: string };
  onClose: () => void;
}) {
  const ref = useModalDialog(open);
  const [category, setCategory] = useState<QuestTemplateCategory>('HSG Toán');
  const [customTitle, setCustomTitle] = useState('');
  const [customDiff, setCustomDiff] = useState<QuestDifficulty>('Vừa');
  const [error, setError] = useState<string | null>(null);

  const filtered = QUEST_TEMPLATES.filter((t) => t.category === category);

  const handleAddCustom = () => {
    const res = onAddQuest(customTitle, customDiff);
    if (!res.ok) {
      setError(res.error ?? 'Không thể thêm Quest.');
      return;
    }
    setCustomTitle('');
    setError(null);
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(94vw,460px)] max-h-[86dvh] overflow-y-auto rounded-2xl border border-purple-500/40 bg-[#0f172a] p-0 text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      <div className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-purple-200">
              <Swords className="h-4 w-4 text-purple-400" aria-hidden="true" />
              Thêm Boss Quest
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Chọn 1 chạm từ kho mẫu hoặc tự nhập nhiệm vụ riêng.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Custom Quest Form */}
        <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Tự nhập Boss Quest
          </p>
          <input
            type="text"
            value={customTitle}
            onChange={(e) => {
              setCustomTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="VD: Giải 2 bài hình học không gian..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-purple-400 focus:outline-none"
          />
          <div className="grid grid-cols-4 gap-1.5">
            {QUEST_DIFFS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setCustomDiff(d)}
                className={`min-h-[34px] rounded-lg border text-[11px] font-semibold transition ${
                  customDiff === d
                    ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                    : 'border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          {error && <p className="text-[11px] text-rose-300">{error}</p>}
          <button
            type="button"
            onClick={handleAddCustom}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-purple-600 text-xs font-bold text-white hover:bg-purple-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Thêm Quest riêng
          </button>
        </div>

        {/* Template Library */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {QUEST_TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[34px] rounded-full border px-3 text-[11px] font-semibold transition ${
                  category === cat
                    ? 'border-purple-400/70 bg-purple-500/25 text-purple-100'
                    : 'border-slate-700 bg-slate-800/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filtered.map((tpl) => {
              const spec = BOSS_QUEST_TABLE[tpl.diff];
              return (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#131326] p-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] text-purple-300/90">
                      <span className="rounded bg-purple-500/20 px-1.5 py-0.5 font-bold">
                        {tpl.diff}
                      </span>
                      <span className="tabular-nums text-slate-400">
                        +{spec.exp} EXP / +{spec.gold}G / -{spec.bossDmg} Boss
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-100">{tpl.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddQuest(tpl.title, tpl.diff)}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-500/20 px-2.5 text-xs font-bold text-purple-100 hover:bg-purple-500/30"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Thêm
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// 3. HabitManagerDialog (CRUD + Hide/Unhide)
// ---------------------------------------------------------------------------

const HABIT_DIFFS: readonly HabitDifficulty[] = ['Dễ', 'Vừa', 'Khó'];

const EMPTY_HABIT_DRAFT: HabitDraft = {
  name: '',
  schedule: '7/7',
  diff: 'Vừa',
  anchor: '',
  mini: '',
  env_good: '',
  env_bad: '',
};

function parseScheduleDays(schedule: string): string[] {
  const upper = schedule.trim().toUpperCase();
  if (upper === '7/7' || upper === 'DAILY' || upper === 'HÀNG NGÀY') return [...DAY_TOKENS];
  return DAY_TOKENS.filter((tok) => upper.split(/[\s,\-/]+/).includes(tok));
}

export function HabitManagerDialog({
  open,
  habits,
  hiddenHabitIds,
  onAdd,
  onUpdate,
  onDelete,
  onToggleHidden,
  onClose,
}: {
  open: boolean;
  habits: readonly Habit[];
  hiddenHabitIds: readonly number[];
  onAdd: (draft: HabitDraft) => { ok: boolean; error?: string };
  onUpdate: (habitId: number, draft: HabitDraft) => { ok: boolean; error?: string };
  onDelete: (habitId: number) => void;
  onToggleHidden: (habitId: number) => void;
  onClose: () => void;
}) {
  const ref = useModalDialog(open);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<HabitDraft>(EMPTY_HABIT_DRAFT);
  const [isDaily, setIsDaily] = useState(true);
  const [selectedDays, setSelectedDays] = useState<string[]>([...DAY_TOKENS]);
  const [error, setError] = useState<string | null>(null);

  const hiddenSet = new Set(hiddenHabitIds);

  const resetForm = () => {
    setEditingId(null);
    setDraft(EMPTY_HABIT_DRAFT);
    setIsDaily(true);
    setSelectedDays([...DAY_TOKENS]);
    setError(null);
  };

  const startEdit = (h: Habit) => {
    setEditingId(h.id);
    setDraft({
      name: h.name,
      schedule: h.schedule,
      diff: h.diff,
      anchor: h.anchor,
      mini: h.mini,
      env_good: h.env_good,
      env_bad: h.env_bad,
    });
    const daily = h.schedule.trim() === '7/7';
    setIsDaily(daily);
    setSelectedDays(daily ? [...DAY_TOKENS] : parseScheduleDays(h.schedule));
    setError(null);
  };

  const toggleDay = (tok: string) => {
    setSelectedDays((prev) =>
      prev.includes(tok) ? prev.filter((d) => d !== tok) : [...prev, tok],
    );
  };

  const handleSubmit = () => {
    const schedule = isDaily
      ? '7/7'
      : DAY_TOKENS.filter((d) => selectedDays.includes(d)).join('-') || '7/7';
    const payload: HabitDraft = { ...draft, schedule };
    const res = editingId === null ? onAdd(payload) : onUpdate(editingId, payload);
    if (!res.ok) {
      setError(res.error ?? 'Có lỗi xảy ra.');
      return;
    }
    resetForm();
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(94vw,480px)] max-h-[88dvh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0f172a] p-0 text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      <div className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-100">Quản lý thói quen</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Thêm, sửa, tạm ẩn hoặc xoá thói quen (không đổi công thức v3.2).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Existing habits */}
        <div className="space-y-2">
          {habits.map((h) => {
            const isHidden = hiddenSet.has(h.id);
            return (
              <div
                key={h.id}
                className={`rounded-xl border p-2.5 ${
                  isHidden
                    ? 'border-slate-800/70 bg-slate-900/40 opacity-65'
                    : 'border-slate-800 bg-[#111827]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-bold text-slate-300">
                        #{h.id}
                      </span>
                      <span className="text-slate-400">
                        {h.diff} · {h.schedule}
                      </span>
                      {isHidden && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-semibold text-amber-200">
                          Đang ẩn
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-100">{h.name}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleHidden(h.id)}
                      title={isHidden ? 'Hiện lại thói quen' : 'Tạm ẩn thói quen'}
                      aria-label={isHidden ? `Hiện #${h.id}` : `Tạm ẩn #${h.id}`}
                      className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 hover:bg-slate-700"
                    >
                      {isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(h)}
                      aria-label={`Sửa #${h.id}`}
                      className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-sky-300 hover:bg-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(h.id);
                        if (editingId === h.id) resetForm();
                      }}
                      aria-label={`Xoá #${h.id}`}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add / Edit form */}
        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {editingId === null ? 'Thêm thói quen mới' : `Sửa thói quen #${editingId}`}
            </h3>
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] text-slate-400 hover:text-slate-200"
              >
                Huỷ sửa
              </button>
            )}
          </div>

          <input
            type="text"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Tên thói quen *"
            className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
          />

          <div className="grid grid-cols-3 gap-1.5">
            {HABIT_DIFFS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDraft({ ...draft, diff: d })}
                className={`min-h-[34px] rounded-lg border text-[11px] font-semibold ${
                  draft.diff === d
                    ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                    : 'border-slate-700 bg-slate-800/70 text-slate-400'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setIsDaily(true)}
                className={`flex-1 min-h-[32px] rounded-lg border text-[11px] font-semibold ${
                  isDaily
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                    : 'border-slate-700 bg-slate-800/70 text-slate-400'
                }`}
              >
                Hàng ngày (7/7)
              </button>
              <button
                type="button"
                onClick={() => setIsDaily(false)}
                className={`flex-1 min-h-[32px] rounded-lg border text-[11px] font-semibold ${
                  !isDaily
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                    : 'border-slate-700 bg-slate-800/70 text-slate-400'
                }`}
              >
                Chọn thứ
              </button>
            </div>
            {!isDaily && (
              <div className="grid grid-cols-7 gap-1">
                {DAY_TOKENS.map((tok) => (
                  <button
                    key={tok}
                    type="button"
                    onClick={() => toggleDay(tok)}
                    className={`min-h-[30px] rounded border text-[10px] font-bold ${
                      selectedDays.includes(tok)
                        ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                        : 'border-slate-700 bg-slate-900 text-slate-500'
                    }`}
                  >
                    {tok}
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            type="text"
            value={draft.anchor}
            onChange={(e) => setDraft({ ...draft, anchor: e.target.value })}
            placeholder="Điểm neo (anchor): VD ngay sau khi soạn cặp..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
          />
          <input
            type="text"
            value={draft.mini}
            onChange={(e) => setDraft({ ...draft, mini: e.target.value })}
            placeholder="Bản NHỎ (2 phút)"
            className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={draft.env_good}
              onChange={(e) => setDraft({ ...draft, env_good: e.target.value })}
              placeholder="Môi trường tốt"
              className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
            />
            <input
              type="text"
              value={draft.env_bad}
              onChange={(e) => setDraft({ ...draft, env_bad: e.target.value })}
              placeholder="Chặn gây xao nhãng"
              className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {error && <p className="text-[11px] text-rose-300">{error}</p>}

          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {editingId === null ? 'Thêm thói quen' : 'Lưu thay đổi'}
          </button>
        </div>
      </div>
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// 4. RewardManagerDialog (Real-life Shop CRUD)
// ---------------------------------------------------------------------------

const REWARD_TIERS: readonly ('Nhỏ' | 'Vừa' | 'Lớn')[] = ['Nhỏ', 'Vừa', 'Lớn'];

export function RewardManagerDialog({
  open,
  rewards,
  onAdd,
  onUpdate,
  onDelete,
  onClose,
}: {
  open: boolean;
  rewards: readonly RewardItem[];
  onAdd: (draft: RewardDraft) => { ok: boolean; error?: string };
  onUpdate: (rewardId: number, draft: RewardDraft) => { ok: boolean; error?: string };
  onDelete: (rewardId: number) => void;
  onClose: () => void;
}) {
  const ref = useModalDialog(open);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [tier, setTier] = useState<'Nhỏ' | 'Vừa' | 'Lớn'>('Nhỏ');
  const [cost, setCost] = useState('100');
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setTier('Nhỏ');
    setCost('100');
    setError(null);
  };

  const startEdit = (r: RewardItem) => {
    setEditingId(r.id);
    setName(r.name);
    setTier(r.tier);
    setCost(String(r.cost));
    setError(null);
  };

  const handleSubmit = () => {
    const payload: RewardDraft = { name, tier, cost: Number(cost) };
    const res = editingId === null ? onAdd(payload) : onUpdate(editingId, payload);
    if (!res.ok) {
      setError(res.error ?? 'Có lỗi xảy ra.');
      return;
    }
    resetForm();
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(94vw,440px)] max-h-[86dvh] overflow-y-auto rounded-2xl border border-emerald-500/35 bg-[#0f172a] p-0 text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      <div className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-emerald-200">
              <ShoppingBag className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Quản lý thưởng đời thực
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Tự do thêm/sửa/xoá phần thưởng Shop đổi bằng Gold.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          {rewards.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#111827] p-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px]">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-bold text-slate-300">
                    Bậc {r.tier}
                  </span>
                  <span className="tabular-nums font-semibold text-amber-300">{r.cost}G</span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-100">{r.name}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => startEdit(r)}
                  aria-label={`Sửa thưởng ${r.name}`}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-sky-300 hover:bg-slate-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(r.id);
                    if (editingId === r.id) resetForm();
                  }}
                  aria-label={`Xoá thưởng ${r.name}`}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              {editingId === null ? 'Thêm phần thưởng mới' : 'Sửa phần thưởng'}
            </h3>
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] text-slate-400 hover:text-slate-200"
              >
                Huỷ sửa
              </button>
            )}
          </div>

          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tên phần thưởng *"
            className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none"
          />

          <div className="grid grid-cols-3 gap-1.5">
            {REWARD_TIERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTier(t)}
                className={`min-h-[34px] rounded-lg border text-[11px] font-semibold ${
                  tier === t
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                    : 'border-slate-700 bg-slate-800/70 text-slate-400'
                }`}
              >
                Bậc {t}
              </button>
            ))}
          </div>

          <input
            type="number"
            min={1}
            step={10}
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            placeholder="Giá Gold"
            className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs tabular-nums text-slate-100 focus:border-emerald-400 focus:outline-none"
          />

          {error && <p className="text-[11px] text-rose-300">{error}</p>}

          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {editingId === null ? 'Thêm phần thưởng' : 'Lưu thay đổi'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
