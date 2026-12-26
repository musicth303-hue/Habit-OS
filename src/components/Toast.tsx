export interface ToastMessage {
  id: number;
  lines: string[];
  tone: 'info' | 'success' | 'error';
}

export function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  if (!toast) return null;

  const toneClass =
    toast.tone === 'success'
      ? 'border-emerald-500/45 bg-emerald-950/95 text-emerald-100'
      : toast.tone === 'error'
        ? 'border-rose-500/45 bg-rose-950/95 text-rose-100'
        : 'border-sky-500/45 bg-slate-900/95 text-slate-100';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-3"
    >
      <button
        type="button"
        onClick={onDismiss}
        className={`pointer-events-auto max-w-md rounded-xl border px-3.5 py-2.5 text-left text-xs shadow-xl backdrop-blur-md ${toneClass}`}
      >
        {toast.lines.map((line, i) => (
          <div key={i} className={i > 0 ? 'mt-0.5 text-slate-200/90' : 'font-semibold'}>
            {line}
          </div>
        ))}
      </button>
    </div>
  );
}
