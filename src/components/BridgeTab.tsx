import { useState } from 'react';
import {
  ClipboardCopy,
  Download,
  FileJson,
  RefreshCw,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  buildGoogleTasksPrompt,
  buildWeeklyReport,
  exportStateJson,
} from '../engine/storage';
import type { CheckinNote, HabitState } from '../engine/types';

interface BridgeTabProps {
  state: HabitState;
  notes: readonly CheckinNote[];
  onApplyPatch: (raw: string) => { ok: boolean; message: string };
  onImportState: (raw: string) => { ok: boolean; message: string };
  onOpenResetDialog: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

const PATCH_PLACEHOLDER = `{
  "boss": { "name": "Rồng Trì Hoãn Tuần 2", "max": 70 },
  "boss_quests": [
    { "title": "Làm thêm 2 bài hình tổ hợp", "diff": "Vừa" }
  ]
}`;

export function BridgeTab({
  state,
  notes,
  onApplyPatch,
  onImportState,
  onOpenResetDialog,
  onNotify,
}: BridgeTabProps) {
  const [patchText, setPatchText] = useState('');
  const [patchFeedback, setPatchFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [showExport, setShowExport] = useState(false);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Đã copy ${label}!`, 'success');
    } catch {
      onNotify(`Không thể tự copy — hãy bôi đen và copy thủ công.`, 'error');
    }
  };

  const handleApplyPatch = () => {
    const res = onApplyPatch(patchText);
    setPatchFeedback(res);
    if (res.ok) setPatchText('');
  };

  const handleImport = () => {
    const res = onImportState(importText);
    setImportFeedback(res);
    if (res.ok) setImportText('');
  };

  const exportJson = exportStateJson(state, false);

  return (
    <div className="space-y-4">
      {/* Quick AI Bridge Copies */}
      <section aria-labelledby="bridge-copy-heading" className="space-y-2.5">
        <h2
          id="bridge-copy-heading"
          className="text-xs font-bold uppercase tracking-wider text-slate-400"
        >
          Cầu nối AI & Google Tasks
        </h2>

        <button
          type="button"
          onClick={() => copyText(buildGoogleTasksPrompt(state), 'prompt Google Tasks')}
          className="flex min-h-[52px] w-full items-center justify-between gap-2 rounded-2xl border border-sky-500/35 bg-sky-500/12 px-4 py-3 text-left text-sm font-semibold text-sky-100 transition hover:bg-sky-500/20"
        >
          <div>
            <div>Copy Boss Quest → Google Tasks</div>
            <div className="text-[11px] font-normal text-sky-200/75">
              Chỉ gắn ngày đến hạn, KHÔNG gắn giờ cố định
            </div>
          </div>
          <ClipboardCopy className="h-5 w-5 shrink-0 text-sky-300" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => copyText(buildWeeklyReport(state, notes), 'Báo cáo Tuần (WEEKLY/EVOLVE)')}
          className="flex min-h-[52px] w-full items-center justify-between gap-2 rounded-2xl border border-violet-500/35 bg-violet-500/12 px-4 py-3 text-left text-sm font-semibold text-violet-100 transition hover:bg-violet-500/20"
        >
          <div>
            <div>Copy Báo cáo Tuần (WEEKLY/EVOLVE)</div>
            <div className="text-[11px] font-normal text-violet-200/75">
              Tóm tắt chỉ số + week_log + JSON [STATE] nén
            </div>
          </div>
          <ClipboardCopy className="h-5 w-5 shrink-0 text-violet-300" aria-hidden="true" />
        </button>
      </section>

      {/* AI Patch Boss/Quest */}
      <section
        aria-labelledby="patch-heading"
        className="space-y-2.5 rounded-2xl border border-purple-500/30 bg-[#131326] p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="patch-heading"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-purple-200"
          >
            <Wand2 className="h-4 w-4 text-purple-400" aria-hidden="true" />
            Nhập gói AI (Patch Boss/Quest)
          </h2>
          <button
            type="button"
            onClick={() => setPatchText(PATCH_PLACEHOLDER)}
            className="text-[11px] font-semibold text-purple-300 underline-offset-2 hover:underline"
          >
            Dán mẫu
          </button>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          Chỉ cập nhật Boss tuần mới (tự đặt <code>boss.hp = boss.max</code>) và/hoặc thêm{' '}
          <code>boss_quests</code>. <strong>Không</strong> ghi đè EXP, Gold, HP, Khiên hay Streak.
        </p>

        <textarea
          value={patchText}
          onChange={(e) => setPatchText(e.target.value)}
          rows={5}
          spellCheck={false}
          aria-label="JSON Patch Boss/Quest"
          placeholder={PATCH_PLACEHOLDER}
          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-purple-400 focus:outline-none"
        />

        {patchFeedback && (
          <p
            className={`rounded-lg px-2.5 py-1.5 text-xs ${
              patchFeedback.ok
                ? 'bg-emerald-500/15 text-emerald-200'
                : 'bg-rose-500/15 text-rose-200'
            }`}
          >
            {patchFeedback.message}
          </p>
        )}

        <button
          type="button"
          onClick={handleApplyPatch}
          disabled={!patchText.trim()}
          className="min-h-[44px] w-full rounded-xl border border-purple-500/40 bg-purple-600/30 text-xs font-bold text-purple-100 transition hover:bg-purple-600/45 disabled:opacity-35"
        >
          Áp dụng gói AI Patch
        </button>
      </section>

      {/* Export / Import [STATE] */}
      <section
        aria-labelledby="state-io-heading"
        className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#111827] p-3.5"
      >
        <h2
          id="state-io-heading"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-100"
        >
          <FileJson className="h-4 w-4 text-amber-400" aria-hidden="true" />
          Sao lưu [STATE] JSON
        </h2>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => copyText(exportJson, 'JSON [STATE]')}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <Download className="h-4 w-4 text-amber-300" aria-hidden="true" />
            Copy [STATE]
          </button>
          <button
            type="button"
            onClick={() => setShowExport((v) => !v)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/60 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            {showExport ? 'Ẩn JSON' : 'Xem JSON'}
          </button>
        </div>

        {showExport && (
          <textarea
            readOnly
            value={exportJson}
            rows={7}
            aria-label="Nội dung Export [STATE]"
            className="w-full rounded-xl border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] text-slate-300"
          />
        )}

        <div className="pt-2 border-t border-slate-800/80 space-y-2">
          <label htmlFor="import-state-box" className="block text-xs font-semibold text-slate-300">
            Import [STATE] JSON (tương thích 100% key bản chat cũ)
          </label>
          <textarea
            id="import-state-box"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={4}
            spellCheck={false}
            placeholder='Dán khối JSON { "ver": "3.2", ... }'
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
          />
          {importFeedback && (
            <p
              className={`rounded-lg px-2.5 py-1.5 text-xs ${
                importFeedback.ok
                  ? 'bg-emerald-500/15 text-emerald-200'
                  : 'bg-rose-500/15 text-rose-200'
              }`}
            >
              {importFeedback.message}
            </p>
          )}
          <button
            type="button"
            disabled={!importText.trim()}
            onClick={handleImport}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-35"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import [STATE]
          </button>
        </div>
      </section>

      {/* Reset Seed */}
      <button
        type="button"
        onClick={onOpenResetDialog}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs font-bold text-rose-200 transition hover:bg-rose-500/20"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        Khởi tạo lại Seed 25/12/2026
      </button>
    </div>
  );
}
