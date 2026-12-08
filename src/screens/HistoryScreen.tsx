import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Copy,
  Download,
  FileDown,
  Upload,
} from 'lucide-react';
import {
  type Branch,
  branches,
  getBranchLabel,
  type Role,
  roleMeta,
  ROLES,
} from '../data/checklistData';
import {
  cashDifference,
  checklistStore,
  formatDateKey,
  formatDateLabel,
  formatTaka,
  parseBackupData,
} from '../services/store';
import {
  dailyReportFromStore,
  downloadDailyReportPdf,
} from '../services/reportPdf';
import { useStoreAction, useStoreRevision } from '../hooks/useStore';
import { Modal } from '../components/Modal';

interface HistoryScreenProps {
  anchorDate: Date;
  dateLabel: string;
  branch: Branch;
  onOpenBranch: (branch: Branch) => void;
  onToast: (msg: string) => void;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  anchorDate,
  dateLabel,
  branch,
  onOpenBranch,
  onToast,
}) => {
  useStoreRevision();
  const runAction = useStoreAction();

  const [selectedBranch, setSelectedBranch] = useState<Branch>(branch);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestoreEntries, setPendingRestoreEntries] = useState<Record<
    string,
    string
  > | null>(null);

  useEffect(() => {
    setSelectedBranch(branch);
  }, [branch]);

  const now = new Date();
  const todayKey = formatDateKey(now);
  const todayLabel = formatDateLabel(now);

  const days = Array.from({ length: 7 }, (_, i) => {
    return new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      anchorDate.getDate() - i
    );
  });

  const getProgress = (dKey: string, r: Role): [number, number] => {
    const st = checklistStore.getDay(dKey, selectedBranch.id, r);
    const all = [...roleMeta[r].items, ...st.customItems];
    const done = all.filter((e) => st.done.includes(e.id)).length;
    return [done, all.length];
  };

  const hasAnyData = (dKey: string): boolean => {
    for (const r of ROLES) {
      const st = checklistStore.getDay(dKey, selectedBranch.id, r);
      if (
        st.done.length > 0 ||
        Object.keys(st.notes).length > 0 ||
        st.customItems.length > 0 ||
        Object.keys(st.closing).length > 0 ||
        st.staffName.length > 0 ||
        st.signed
      ) {
        return true;
      }
    }
    return checklistStore.getReportedFlags(dKey, selectedBranch.id).length > 0;
  };

  const handleDownloadDayPdf = async (day: Date, dKey: string) => {
    try {
      const data = dailyReportFromStore(
        dKey,
        formatDateLabel(day),
        selectedBranch
      );
      await downloadDailyReportPdf(
        data,
        `firoza-closing-${dKey}-${selectedBranch.id}.pdf`
      );
      onToast('PDF তৈরি হয়েছে।');
    } catch (err) {
      onToast(`PDF বানানো যায়নি: ${String(err)}`);
    }
  };

  const handleExportBackup = () => {
    try {
      const data = checklistStore.exportBackup();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `firoza-checklist-backup-${formatDateKey(new Date())}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      onToast(`ব্যাকআপ নেওয়া যায়নি: ${String(err)}`);
    }
  };

  const handleBackupFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const entries = parseBackupData(text);
      setPendingRestoreEntries(entries);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onToast(`ফাইলটি ব্যাকআপ নয়: ${msg}`);
    }
  };

  const handleConfirmRestore = () => {
    if (!pendingRestoreEntries) return;
    let count = 0;
    runAction(() => {
      count = checklistStore.importBackup(pendingRestoreEntries);
    });
    setPendingRestoreEntries(null);
    onToast(`ব্যাকআপ ফেরানো হয়েছে — ${count}টি তথ্য বসেছে।`);
  };

  const handleCopyAllBranchesSummary = async () => {
    const dKey = formatDateKey(anchorDate);
    const lines: string[] = [];
    lines.push('ফিরোজা এন্টারপ্রাইজ — সব শাখার আজকের সারসংক্ষেপ');
    lines.push(dateLabel);
    for (const b of branches) {
      lines.push('');
      lines.push(getBranchLabel(b));
      for (const r of ROLES) {
        const st = checklistStore.getDay(dKey, b.id, r);
        const all = [...roleMeta[r].items, ...st.customItems];
        const done = all.filter((e) => st.done.includes(e.id)).length;
        const name = st.staffName.trim();
        lines.push(
          `- ${roleMeta[r].title}${name ? ` (${name})` : ''}: ${done}/${all.length}`
        );
      }
      const acc = checklistStore.getDay(dKey, b.id, 'accountant');
      if (Object.keys(acc.closing).length > 0) {
        lines.push(`  ক্যাশ অমিল: ${formatTaka(cashDifference(acc.closing))}`);
        const reason = (acc.closing['cash-diff-reason'] ?? '').trim();
        if (reason) lines.push(`  অমিলের কারণ: ${reason}`);
      }
      const flags = checklistStore.getReportedFlags(dKey, b.id);
      if (flags.length > 0) {
        lines.push(`  জানানো লাল সংকেত: ${flags.join(' ; ')}`);
      }
    }
    const ok = await copyToClipboard(lines.join('\n'));
    onToast(ok ? 'সব শাখার সারসংক্ষেপ কপি হয়েছে।' : 'কপি করা যায়নি।');
  };

  return (
    <div className="space-y-6 px-4 pb-8 pt-2">
      {/* Owner's Today Summary */}
      <section>
        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          আজকের মালিকের সারসংক্ষেপ
        </h2>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
          {todayLabel} — সব শাখা এক নজরে (শাখা চাপলে আজকের চেকলিস্ট খুলবে)
        </p>

        <div className="mt-3 space-y-2">
          {branches.map((b) => {
            let done = 0;
            let total = 0;
            for (const r of ROLES) {
              const st = checklistStore.getDay(todayKey, b.id, r);
              const all = [...roleMeta[r].items, ...st.customItems];
              done += all.filter((e) => st.done.includes(e.id)).length;
              total += all.length;
            }
            const accState = checklistStore.getDay(todayKey, b.id, 'accountant');
            const hasClosing = Object.keys(accState.closing).length > 0;
            const diff = cashDifference(accState.closing);
            const flags = checklistStore.getReportedFlags(todayKey, b.id);

            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onOpenBranch(b)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3.5 text-left transition-colors hover:border-[#0B7A6E] hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-teal-700 dark:hover:bg-stone-800/70"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-stone-900 dark:text-stone-100">
                    {getBranchLabel(b)}
                  </p>
                  <p
                    className={`mt-0.5 tabular-nums text-sm ${
                      hasClosing && diff !== 0
                        ? 'font-bold text-red-600 dark:text-red-400'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    কাজ: {done}/{total}
                    {hasClosing ? ` • ক্যাশ অমিল: ${formatTaka(diff)}` : ''}
                    {flags.length > 0 ? ` • লাল সংকেত: ${flags.length}টি` : ''}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              </button>
            );
          })}
        </div>

        {/* Backup / Restore buttons */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Download className="h-4 w-4" />
            ব্যাকআপ নিন
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Upload className="h-4 w-4" />
            ব্যাকআপ ফেরান
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleBackupFileSelected}
          />
        </div>
      </section>

      {/* Last 7 days history */}
      <section>
        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          গত ৭ দিনের ইতিহাস
        </h2>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
          {dateLabel} পর্যন্ত — {getBranchLabel(selectedBranch)}
        </p>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex-1">
            <label htmlFor="history-branch-select" className="sr-only">
              শাখা
            </label>
            <select
              id="history-branch-select"
              value={selectedBranch.id}
              onChange={(e) => {
                const found = branches.find((b) => b.id === e.target.value);
                if (found) setSelectedBranch(found);
              }}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {getBranchLabel(b)}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleCopyAllBranchesSummary}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#09645a]"
          >
            <Copy className="h-4 w-4" />
            সব শাখার আজকের সারসংক্ষেপ
          </button>
        </div>

        <div className="mt-3 space-y-2.5">
          {days.map((day) => {
            const dKey = formatDateKey(day);
            const anyData = hasAnyData(dKey);
            const accState = checklistStore.getDay(
              dKey,
              selectedBranch.id,
              'accountant'
            );
            const hasClosing = Object.keys(accState.closing).length > 0;
            const diff = cashDifference(accState.closing);
            const flags = checklistStore.getReportedFlags(
              dKey,
              selectedBranch.id
            );

            return (
              <div
                key={dKey}
                className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums text-base font-bold text-stone-900 dark:text-stone-100">
                    {formatDateLabel(day)}
                  </span>
                  <div className="flex items-center gap-2">
                    {hasClosing && (
                      <span
                        className={`tabular-nums text-sm font-bold ${
                          diff === 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        ক্যাশ অমিল: {formatTaka(diff)}
                      </span>
                    )}
                    <button
                      type="button"
                      title="এই দিনের PDF"
                      aria-label="এই দিনের PDF"
                      onClick={() => handleDownloadDayPdf(day, dKey)}
                      className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                    >
                      <FileDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-2">
                  {!anyData ? (
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      এই দিনের কোনো তথ্য নেই।
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {ROLES.map((r) => {
                        const [done, total] = getProgress(dKey, r);
                        const name = checklistStore
                          .getDay(dKey, selectedBranch.id, r)
                          .staffName.trim();
                        const pct = total === 0 ? 0 : (done / total) * 100;
                        return (
                          <div
                            key={r}
                            className="flex items-center gap-2 text-sm"
                          >
                            <span className="min-w-0 flex-1 truncate text-stone-800 dark:text-stone-200">
                              {name ? `${roleMeta[r].title} (${name})` : roleMeta[r].title}
                            </span>
                            <span className="tabular-nums font-bold text-stone-900 dark:text-stone-100">
                              {done}/{total}
                            </span>
                            <div className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                              <div
                                className="h-full rounded-full bg-[#0B7A6E]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {flags.length > 0 && (
                    <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
                      জানানো লাল সংকেত ({flags.length}টি): {flags.join(' ; ')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Restore confirmation modal */}
      <Modal
        open={Boolean(pendingRestoreEntries)}
        title="ব্যাকআপ ফেরাবেন?"
        onClose={() => setPendingRestoreEntries(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setPendingRestoreEntries(null)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleConfirmRestore}
              className="rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white hover:bg-[#09645a]"
            >
              ফেরান
            </button>
          </>
        }
      >
        <p>
          ফাইলে {pendingRestoreEntries ? Object.keys(pendingRestoreEntries).length : 0}টি তথ্য আছে — এগুলো ফোনের তথ্যের সঙ্গে মিলিয়ে বসানো হবে। ফাইলে নেই এমন পুরোনো তথ্য মোছা হবে না।
        </p>
      </Modal>
    </div>
  );
};
