import React, { useEffect, useState } from 'react';
import { Copy, FileDown, RotateCcw } from 'lucide-react';
import {
  type Branch,
  closingFields,
  getBranchLabel,
  type Role,
  roleMeta,
  ROLES,
} from '../data/checklistData';
import {
  cashDifference,
  checklistStore,
  expectedCash,
  formatTaka,
  parseAmount,
  totalCollection,
  totalOut,
} from '../services/store';
import {
  dailyReportFromStore,
  downloadDailyReportPdf,
} from '../services/reportPdf';
import { useStoreAction, useStoreRevision } from '../hooks/useStore';
import { SignaturePadField } from '../components/SignaturePadField';
import { Modal } from '../components/Modal';

interface ClosingScreenProps {
  dateKey: string;
  dateLabel: string;
  branch: Branch;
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

export const ClosingScreen: React.FC<ClosingScreenProps> = ({
  dateKey,
  dateLabel,
  branch,
  onToast,
}) => {
  useStoreRevision();
  const runAction = useStoreAction();

  const [fieldsDraft, setFieldsDraft] = useState<Record<string, string>>({});
  const [noteDraft, setNoteDraft] = useState('');
  const [signoffNames, setSignoffNames] = useState<Record<Role, string>>({
    accountant: '',
    manager: '',
    auditor: '',
  });
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const syncFromStore = () => {
    const acc = checklistStore.getDay(dateKey, branch.id, 'accountant');
    const nextFields: Record<string, string> = {};
    for (const f of closingFields) {
      nextFields[f.id] = acc.closing[f.id] ?? '';
    }
    setFieldsDraft(nextFields);
    setNoteDraft(acc.closingNote);

    const nextNames: Record<Role, string> = {
      accountant: '',
      manager: '',
      auditor: '',
    };
    for (const r of ROLES) {
      nextNames[r] = checklistStore.getDay(dateKey, branch.id, r).staffName;
    }
    setSignoffNames(nextNames);
  };

  useEffect(() => {
    syncFromStore();
  }, [dateKey, branch.id]);

  const state = checklistStore.getDay(dateKey, branch.id, 'accountant');
  const counted = parseAmount(state.closing['cash-counted']);
  const book = parseAmount(state.closing['cash-book']);
  const difference = cashDifference(state.closing);
  const totalSale = parseAmount(state.closing['total-sale']);
  const collection = totalCollection(state.closing);
  const out = totalOut(state.closing);
  const opening = parseAmount(state.closing['opening-cash']);
  const expected = expectedCash(state.closing);
  const diffReason = (state.closing['cash-diff-reason'] ?? '').trim();
  const flags = checklistStore.getReportedFlags(dateKey, branch.id);

  const handleConfirmReset = () => {
    runAction(() => {
      checklistStore.resetClosing(dateKey, branch.id, 'accountant');
    });
    syncFromStore();
    setResetModalOpen(false);
  };

  const handleCopyClosing = async () => {
    const lines: string[] = [];
    lines.push('ফিরোজা এন্টারপ্রাইজ — দৈনিক ক্লোজিং');
    lines.push(`${getBranchLabel(branch)} • ${dateLabel}`);
    for (const field of closingFields) {
      const raw = (state.closing[field.id] ?? '').trim();
      if (!raw) continue;
      const shown = field.isMoney ? formatTaka(parseAmount(raw)) : raw;
      lines.push(`${field.label}: ${shown}`);
    }
    lines.push(`মোট আদায়: ${formatTaka(collection)}`);
    lines.push(`মোট খরচ: ${formatTaka(out)}`);
    lines.push(`প্রত্যাশিত হাতে ক্যাশ: ${formatTaka(expected)}`);
    lines.push(`ক্যাশ অমিল: ${formatTaka(difference)}`);
    if (difference !== 0 && diffReason) {
      lines.push(`অমিলের কারণ: ${diffReason}`);
    }
    if (state.closingNote.trim()) {
      lines.push(`ব্যতিক্রম/আগামীকাল: ${state.closingNote.trim()}`);
    }
    if (flags.length > 0) {
      lines.push('আজ জানানো লাল সংকেত:');
      for (const flag of flags) {
        lines.push(`- ${flag}`);
      }
    }
    lines.push('সই:');
    for (const r of ROLES) {
      const roleState = checklistStore.getDay(dateKey, branch.id, r);
      const name = roleState.staffName.trim();
      lines.push(
        `- ${roleMeta[r].title}: ${name || '(নাম নেই)'} ${
          roleState.signed ? `✓ ${dateLabel}` : '(সই হয়নি)'
        }`
      );
    }
    const ok = await copyToClipboard(lines.join('\n'));
    onToast(ok ? 'ক্লোজিং সারসংক্ষেপ কপি হয়েছে।' : 'কপি করা যায়নি।');
  };

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const data = dailyReportFromStore(dateKey, dateLabel, branch);
      const fileName = `firoza-closing-${dateKey}-${branch.id}.pdf`;
      await downloadDailyReportPdf(data, fileName);
      onToast('PDF তৈরি হয়েছে।');
    } catch (err) {
      onToast(`PDF বানানো যায়নি: ${String(err)}`);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-4 px-4 pb-8 pt-2">
      <div>
        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          আজকের দিনের হিসাব এক পৃষ্ঠায়
        </h2>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
          {getBranchLabel(branch)} • {dateLabel}
        </p>
      </div>

      {/* Auto-calculation summary card */}
      <section className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 dark:border-teal-900/60 dark:bg-teal-950/30">
        <div className="space-y-1.5 text-sm">
          <SummaryRow label="মোট বিক্রি" value={formatTaka(totalSale)} />
          <SummaryRow
            label="মোট আদায় (নগদ + মোবাইল ব্যাংক + কিস্তি + পার্টনার)"
            value={formatTaka(collection)}
          />
          <SummaryRow
            label="মোট খরচ (খরচ + সাপ্লায়ার পেমেন্ট)"
            value={formatTaka(out)}
          />
          <SummaryRow label="ওপেনিং ক্যাশ" value={formatTaka(opening)} />
          <SummaryRow label="প্রত্যাশিত হাতে ক্যাশ" value={formatTaka(expected)} />
          <SummaryRow label="হাতে ক্যাশ (গুনে)" value={formatTaka(counted)} />
          <SummaryRow label="ক্যাশ বই অনুযায়ী" value={formatTaka(book)} />
          <hr className="my-2 border-teal-200/80 dark:border-teal-800/60" />
          <SummaryRow
            label="ক্যাশ অমিল"
            value={formatTaka(difference)}
            highlight={difference !== 0}
          />
        </div>

        {difference !== 0 && (
          <div className="mt-3 space-y-1 text-sm text-red-700 dark:text-red-400">
            <p className="font-semibold">
              অমিল থাকলে কারণ লিখে মালিককে জানান — পরের দিনের জন্য ফেলে রাখবেন না।
            </p>
            {diffReason && <p>অমিলের কারণ: {diffReason}</p>}
          </div>
        )}

        {flags.length > 0 && (
          <p className="mt-3 text-sm font-semibold text-red-700 dark:text-red-400">
            আজ জানানো লাল সংকেত ({flags.length}টি): {flags.join(' ; ')}
          </p>
        )}
      </section>

      {/* 14 closing fields */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {closingFields.map((field) => {
          const val = fieldsDraft[field.id] ?? '';
          return (
            <div
              key={field.id}
              className={field.isText ? 'md:col-span-2' : undefined}
            >
              <label
                htmlFor={`closing-${field.id}`}
                className="mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                {field.label}
              </label>
              <div className="relative flex items-center">
                {field.isMoney && (
                  <span className="pointer-events-none absolute left-3 text-sm text-stone-500 dark:text-stone-400">
                    ৳
                  </span>
                )}
                <input
                  id={`closing-${field.id}`}
                  type="text"
                  inputMode={field.isText ? 'text' : 'decimal'}
                  value={val}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setFieldsDraft((prev) => ({ ...prev, [field.id]: nextVal }));
                    runAction(() => {
                      checklistStore.setClosingValue(
                        dateKey,
                        branch.id,
                        'accountant',
                        field.id,
                        nextVal
                      );
                    });
                  }}
                  className={`w-full rounded-lg border border-stone-300 bg-white py-2 text-sm text-stone-900 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 ${
                    field.isMoney ? 'pl-8 pr-3 tabular-nums' : 'px-3'
                  } ${!field.isMoney && !field.isText ? 'pr-9 tabular-nums' : ''}`}
                />
                {!field.isMoney && !field.isText && (
                  <span className="pointer-events-none absolute right-3 text-xs text-stone-500 dark:text-stone-400">
                    টি
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Closing note */}
      <div>
        <label
          htmlFor="closing-note"
          className="mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300"
        >
          আজকের ব্যতিক্রম ও আগামীকালের কাজ
        </label>
        <textarea
          id="closing-note"
          rows={3}
          value={noteDraft}
          placeholder="যেমন: অমিলের কারণ, বড় বকেয়া, আগামীকালের পেমেন্ট…"
          onChange={(e) => {
            const nextVal = e.target.value;
            setNoteDraft(nextVal);
            runAction(() => {
              checklistStore.setClosingNote(
                dateKey,
                branch.id,
                'accountant',
                nextVal
              );
            });
          }}
          className="w-full rounded-lg border border-stone-300 bg-white p-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        />
      </div>

      {/* Action buttons */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <RotateCcw className="h-4 w-4" />
            ফরম মুছুন
          </button>
          <button
            type="button"
            onClick={handleCopyClosing}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#09645a]"
          >
            <Copy className="h-4 w-4" />
            সারসংক্ষেপ কপি
          </button>
        </div>
        <button
          type="button"
          disabled={pdfBusy}
          onClick={handleDownloadPdf}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#09645a] disabled:opacity-60"
        >
          <FileDown className="h-4 w-4" />
          {pdfBusy ? 'PDF তৈরি হচ্ছে…' : 'PDF ডাউনলোড'}
        </button>
      </div>

      {/* Signatures section */}
      <section className="pt-2">
        <h3 className="mb-3 text-xl font-bold text-stone-900 dark:text-stone-100">
          সই
        </h3>
        <div className="space-y-3">
          {ROLES.map((r) => {
            const roleState = checklistStore.getDay(dateKey, branch.id, r);
            return (
              <div
                key={r}
                className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
              >
                <h4 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {roleMeta[r].title}
                </h4>
                <div className="mt-2">
                  <label
                    htmlFor={`signoff-name-${r}`}
                    className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400"
                  >
                    নাম
                  </label>
                  <input
                    id={`signoff-name-${r}`}
                    type="text"
                    value={signoffNames[r] ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSignoffNames((prev) => ({ ...prev, [r]: val }));
                      runAction(() => {
                        checklistStore.setStaffName(dateKey, branch.id, r, val);
                      });
                    }}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                  />
                </div>

                <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-stone-800 dark:text-stone-200">
                  <input
                    type="checkbox"
                    checked={roleState.signed}
                    onChange={(e) =>
                      runAction(() => {
                        checklistStore.setSigned(
                          dateKey,
                          branch.id,
                          r,
                          e.target.checked
                        );
                      })
                    }
                    className="h-5 w-5 rounded border-stone-300 accent-[#0B7A6E]"
                  />
                  <span>
                    {roleState.signed
                      ? `সই হয়েছে — ${dateLabel}`
                      : 'সই করলাম'}
                  </span>
                </label>

                <p className="mb-1.5 mt-3 text-xs font-medium text-stone-600 dark:text-stone-400">
                  সই আঁকুন (আঙুল দিয়ে):
                </p>
                <SignaturePadField
                  dateKey={dateKey}
                  branch={branch}
                  role={r}
                  onToast={onToast}
                />
              </div>
            );
          })}
        </div>
      </section>

      <Modal
        open={resetModalOpen}
        title="ফরম মুছবেন?"
        onClose={() => setResetModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              মুছে ফেলুন
            </button>
          </>
        }
      >
        <p>
          এই তারিখ ও শাখার ক্লোজিং ফরমের সব ঘর মুছে যাবে। চেকলিস্টের টিকগুলো থাকবে।
        </p>
      </Modal>
    </div>
  );
};

const SummaryRow: React.FC<{
  label: string;
  value: string;
  highlight?: boolean;
}> = ({ label, value, highlight = false }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-stone-700 dark:text-stone-300">{label}</span>
    <span
      className={`tabular-nums text-base font-bold ${
        highlight
          ? 'text-red-600 dark:text-red-400'
          : 'text-stone-900 dark:text-stone-100'
      }`}
    >
      {value}
    </span>
  </div>
);
