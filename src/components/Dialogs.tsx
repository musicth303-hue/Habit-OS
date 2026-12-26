import { useEffect, useRef, useState } from 'react';
import { Dices, ShieldAlert, X } from 'lucide-react';
import { getDayLabelVN, getScheduledHabitsForDate } from '../engine/rulesEngine';
import type { ChestRollResult, GapDayAction, GapDayChoice, Habit, HabitState } from '../engine/types';

function useModalDialog(open: boolean, onClose?: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      onClose?.();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  return ref;
}

export function SosDialog({ habit, onClose }: { habit: Habit | null; onClose: () => void }) {
  const ref = useModalDialog(Boolean(habit), onClose);

  return (
    <dialog
      ref={ref}
      aria-labelledby="sos-title"
      className="rpg-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {habit && (
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h1 id="sos-title" className="text-base font-bold text-sky-300">
              SOS 2 phút — #{habit.id}
            </h1>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Đóng"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p className="text-sm font-semibold text-slate-100">{habit.name}</p>

          <div className="space-y-2 text-xs">
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3">
              <div className="font-bold text-amber-300">Bản NHỎ (2 phút)</div>
              <p className="mt-0.5 text-slate-100">{habit.mini}</p>
            </div>
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
              <div className="font-bold text-sky-300">Điểm neo If-Then</div>
              <p className="mt-0.5 text-slate-200">{habit.anchor}</p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-emerald-100">
                <span className="font-bold text-emerald-300">Mở đường: </span>
                {habit.env_good}
              </div>
              <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-rose-100">
                <span className="font-bold text-rose-300">Chặn cám dỗ: </span>
                {habit.env_bad}
              </div>
            </div>
          </div>

          <form method="dialog">
            <button
              type="submit"
              autoFocus
              className="min-h-[44px] w-full rounded-xl bg-sky-500/25 text-xs font-bold text-sky-100 hover:bg-sky-500/35"
            >
              OK, làm ngay bản 2 phút
            </button>
          </form>
        </div>
      )}
    </dialog>
  );
}

export function ChestDialog({
  result,
  onClose,
}: {
  result: ChestRollResult | null;
  onClose: () => void;
}) {
  const ref = useModalDialog(Boolean(result), onClose);

  return (
    <dialog
      ref={ref}
      aria-labelledby="chest-title"
      className="rpg-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {result && (
        <div className="p-5 text-center space-y-3">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-500/15 text-amber-300">
            <Dices className="h-9 w-9" aria-hidden="true" />
          </div>
          <h1 id="chest-title" className="text-lg font-extrabold text-amber-200">
            Xúc xắc 1d6 = {result.die}
          </h1>
          <p className="text-sm font-semibold text-slate-100">{result.rewardText}</p>
          {result.doubled && (
            <span className="inline-block rounded-full bg-purple-500/20 px-2.5 py-0.5 text-[11px] font-bold text-purple-200">
              Wildcard: Boss Cuồng Nộ (×2 thưởng)
            </span>
          )}
          <form method="dialog" className="pt-1">
            <button
              type="submit"
              autoFocus
              className="min-h-[44px] w-full rounded-xl border border-amber-400/40 bg-amber-500/20 text-xs font-bold text-amber-100 hover:bg-amber-500/30"
            >
              Nhận thưởng
            </button>
          </form>
        </div>
      )}
    </dialog>
  );
}

export function PauseDialog({
  open,
  today,
  used,
  month,
  onConfirm,
  onClose,
}: {
  open: boolean;
  today: string;
  used: number;
  month: string;
  onConfirm: (untilDDMMYYYY: string, reason: string) => string | undefined;
  onClose: () => void;
}) {
  const ref = useModalDialog(open, onClose);
  const [dd, mm, yyyy] = today.split('/');
  const defaultIso = `${yyyy}-${mm}-${dd}`;
  const [untilIso, setUntilIso] = useState(defaultIso);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setUntilIso(defaultIso);
      setReason('');
      setError(null);
    }
  }, [open, defaultIso]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const [y, m, d] = untilIso.split('-');
    const err = onConfirm(`${d}/${m}/${y}`, reason.trim());
    if (err) {
      setError(err);
    } else {
      ref.current?.close();
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="pause-title"
      className="rpg-dialog"
      {...({ closedby: 'closerequest' } as Record<string, string>)}
    >
      <form onSubmit={handleSubmit} className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <h1 id="pause-title" className="text-base font-bold text-sky-200">
            Bật chế độ PAUSE
          </h1>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-slate-400">
          Đã dùng {used}/7 ngày trong tháng {month}. Đóng băng sát thương HP & giữ nguyên Streak.
        </p>

        <div className="space-y-1">
          <label htmlFor="pause-until" className="block text-xs font-semibold text-slate-200">
            Nghỉ đến hết ngày
          </label>
          <input
            id="pause-until"
            type="date"
            value={untilIso}
            min={defaultIso}
            onChange={(e) => setUntilIso(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pause-reason" className="block text-xs font-semibold text-slate-200">
            Lý do (tuỳ chọn)
          </label>
          <input
            id="pause-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ví dụ: thi học kỳ, bị ốm..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600"
          />
        </div>

        {error && <p className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-xs text-rose-200">{error}</p>}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-slate-200"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="min-h-[44px] rounded-xl border border-sky-500/40 bg-sky-500/20 text-xs font-bold text-sky-100"
          >
            Xác nhận PAUSE
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function ResetConfirmDialog({
  open,
  onConfirm,
  onClose,
}: {
  open: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useModalDialog(open, onClose);

  return (
    <dialog
      ref={ref}
      aria-labelledby="reset-title"
      className="rpg-dialog"
      {...({ closedby: 'closerequest' } as Record<string, string>)}
    >
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-rose-300">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          <h1 id="reset-title" className="text-base font-bold">
            Khởi tạo lại Seed 25/12/2026?
          </h1>
        </div>
        <p className="text-xs leading-relaxed text-slate-300">
          Toàn bộ tiến độ hiện tại trong trình duyệt sẽ quay về mốc chốt tối{' '}
          <strong>25/12/2026</strong> (Lv.3, 259/300 EXP, 371G, Streak 6). Bạn vẫn nên Copy [STATE]
          trước nếu muốn giữ bản sao lưu.
        </p>
        <form method="dialog" className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="submit"
            autoFocus
            value="cancel"
            className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-slate-100"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              ref.current?.close();
            }}
            className="min-h-[44px] rounded-xl border border-rose-500/45 bg-rose-600/30 text-xs font-bold text-rose-100 hover:bg-rose-600/45"
          >
            Đặt lại Seed
          </button>
        </form>
      </div>
    </dialog>
  );
}

const GAP_ACTIONS: readonly { value: GapDayAction; label: string; style: string }[] = [
  { value: 'OK', label: 'OK', style: 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200' },
  { value: 'NHỎ', label: 'NHỎ', style: 'border-amber-500/50 bg-amber-500/20 text-amber-200' },
  { value: 'PAUSE', label: 'PAUSE', style: 'border-sky-500/50 bg-sky-500/20 text-sky-200' },
  { value: 'MISS', label: 'MISS', style: 'border-rose-500/50 bg-rose-500/20 text-rose-200' },
];

export function CatchUpDialog({
  state,
  gapDates,
  todayEff,
  onApply,
}: {
  state: HabitState;
  gapDates: string[];
  todayEff: string;
  onApply: (choices: GapDayChoice[]) => void;
}) {
  const open = gapDates.length > 0;
  const ref = useModalDialog(open);
  const [map, setMap] = useState<Record<string, GapDayAction>>({});

  useEffect(() => {
    const initial: Record<string, GapDayAction> = {};
    for (const d of gapDates) initial[d] = 'OK';
    setMap(initial);
  }, [gapDates]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="catchup-title"
      className="rpg-dialog"
      onCancel={(e) => e.preventDefault()}
      {...({ closedby: 'none' } as Record<string, string>)}
    >
      <div className="p-4 space-y-3">
        <h1 id="catchup-title" className="text-base font-bold text-amber-300">
          Catch-up Gap Detection ({gapDates.length} ngày trống)
        </h1>
        <p className="text-xs leading-relaxed text-slate-300">
          App chưa tự trừ HP oan! Hãy gán nhanh từng ngày từ sau <strong>{state.last_date}</strong>{' '}
          trước khi vào hôm nay (<strong>{todayEff}</strong>).
        </p>

        <div className="space-y-2.5 max-h-[50dvh] overflow-y-auto pr-0.5">
          {gapDates.map((d) => {
            const count = getScheduledHabitsForDate(state, d).length;
            const selected = map[d] ?? 'OK';
            return (
              <div key={d} className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-100">
                    {getDayLabelVN(d)}, {d}
                  </span>
                  <span className="text-slate-400">{count} món có lịch</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {GAP_ACTIONS.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => setMap((prev) => ({ ...prev, [d]: a.value }))}
                      className={`min-h-[38px] rounded-lg border text-[11px] font-bold transition ${
                        selected === a.value
                          ? a.style
                          : 'border-slate-700 bg-slate-800/50 text-slate-400'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            const choices: GapDayChoice[] = gapDates.map((date) => ({
              date,
              action: map[date] ?? 'OK',
            }));
            onApply(choices);
          }}
          className="min-h-[44px] w-full rounded-xl border border-amber-400/50 bg-amber-500/20 text-xs font-bold text-amber-100 hover:bg-amber-500/30"
        >
          Áp dụng & vào ngày {todayEff}
        </button>
      </div>
    </dialog>
  );
}
