import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FilePlus2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import {
  type Branch,
  type ChecklistItem,
  getBranchLabel,
  type Role,
  roleMeta,
  ROLES,
} from '../data/checklistData';
import {
  checklistStore,
  formatDateKey,
  parseDateKey,
  timeFilterAfterRoleChange,
} from '../services/store';
import { useStoreAction, useStoreRevision } from '../hooks/useStore';
import { Modal } from '../components/Modal';

interface ChecklistScreenProps {
  dateKey: string;
  dateLabel: string;
  branch: Branch;
  role: Role;
  onRoleChanged: (role: Role) => void;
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

export const ChecklistScreen: React.FC<ChecklistScreenProps> = ({
  dateKey,
  dateLabel,
  branch,
  role,
  onRoleChanged,
  onToast,
}) => {
  useStoreRevision();
  const runAction = useStoreAction();

  const [query, setQuery] = useState('');
  const [timeFilter, setTimeFilter] = useState('সব সময়');
  const [prevRole, setPrevRole] = useState<Role>(role);

  const [noteModalItem, setNoteModalItem] = useState<ChecklistItem | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('দিনে');

  const [resetModalOpen, setResetModalOpen] = useState(false);

  // Role changed -> reset time filter to 'সব সময়', preserve search query
  useEffect(() => {
    if (prevRole !== role) {
      setTimeFilter((curr) =>
        timeFilterAfterRoleChange(curr, prevRole, role)
      );
      setPrevRole(role);
    }
  }, [role, prevRole]);

  const state = checklistStore.getDay(dateKey, branch.id, role);
  const [staffNameInput, setStaffNameInput] = useState(state.staffName);

  useEffect(() => {
    setStaffNameInput(checklistStore.getDay(dateKey, branch.id, role).staffName);
  }, [dateKey, branch.id, role]);

  const allItems = useMemo(
    () => [...roleMeta[role].items, ...state.customItems],
    [role, state.customItems]
  );

  const timeOptions = useMemo(() => {
    const times = Array.from(new Set(allItems.map((i) => i.time)));
    return ['সব সময়', ...times];
  }, [allItems]);

  const activeTimeFilter = timeOptions.includes(timeFilter) ? timeFilter : 'সব সময়';

  const doneCount = allItems.filter((e) => state.done.includes(e.id)).length;
  const progress = allItems.length === 0 ? 0 : (doneCount / allItems.length) * 100;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (activeTimeFilter !== 'সব সময়' && item.time !== activeTimeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.task.toLowerCase().includes(q) ||
        item.proof.toLowerCase().includes(q)
      );
    });
  }, [allItems, activeTimeFilter, query]);

  const yesterdayKey = useMemo(() => {
    const d = parseDateKey(dateKey);
    if (!d) return '';
    const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return formatDateKey(y);
  }, [dateKey]);

  const yesterdayState = yesterdayKey
    ? checklistStore.getDay(yesterdayKey, branch.id, role)
    : null;

  const yesterdayLeft = useMemo(() => {
    if (!yesterdayState) return [];
    return [...roleMeta[role].items, ...yesterdayState.customItems].filter(
      (e) => !yesterdayState.done.includes(e.id)
    );
  }, [role, yesterdayState]);

  const handleCarryForward = (item: ChecklistItem, note: string) => {
    runAction(() => {
      const newId = checklistStore.addCustomItem(
        dateKey,
        branch.id,
        role,
        item.time,
        item.task
      );
      if (note) {
        checklistStore.setNote(dateKey, branch.id, role, newId, note);
      }
    });
    onToast('আজকের তালিকায় যোগ করা হয়েছে।');
  };

  const handleCopySummary = async () => {
    const lines: string[] = [];
    lines.push(`ফিরোজা এন্টারপ্রাইজ — ${roleMeta[role].title}`);
    lines.push(`${getBranchLabel(branch)} • ${dateLabel}`);
    if (state.staffName.trim()) {
      lines.push(`নাম: ${state.staffName.trim()}`);
    }
    lines.push(`অগ্রগতি: ${doneCount}/${allItems.length}`);
    for (const item of allItems) {
      const mark = state.done.includes(item.id) ? '✓' : '☐';
      lines.push(`${mark} [${item.time}] ${item.task}`);
      const note = state.notes[item.id];
      if (note) lines.push(`    নোট: ${note}`);
    }
    const ok = await copyToClipboard(lines.join('\n'));
    onToast(
      ok
        ? 'সারসংক্ষেপ কপি হয়েছে — WhatsApp-এ পাঠাতে পারবেন।'
        : 'কপি করা যায়নি।'
    );
  };

  const handleSaveNote = () => {
    if (!noteModalItem) return;
    runAction(() => {
      checklistStore.setNote(dateKey, branch.id, role, noteModalItem.id, noteDraft);
    });
    setNoteModalItem(null);
  };

  const handleAddCustom = () => {
    const text = newTaskText.trim();
    if (!text) return;
    runAction(() => {
      checklistStore.addCustomItem(dateKey, branch.id, role, newTaskTime, text);
    });
    setNewTaskText('');
    setNewTaskTime('দিনে');
    setAddModalOpen(false);
  };

  const handleConfirmResetDay = () => {
    runAction(() => {
      checklistStore.resetDay(dateKey, branch.id, role);
    });
    setResetModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-3 px-4 pb-6 pt-2">
      {/* Role segmented tabs */}
      <div
        role="tablist"
        aria-label="ভূমিকা"
        className="grid grid-cols-3 gap-1 rounded-lg bg-stone-200/70 p-1 dark:bg-stone-800/80"
      >
        {ROLES.map((r) => {
          const active = r === role;
          return (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onRoleChanged(r)}
              className={`min-h-[40px] rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-white text-stone-900 shadow-sm dark:bg-stone-950 dark:text-stone-100'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              {roleMeta[r].title}
            </button>
          );
        })}
      </div>

      <p className="text-sm text-stone-600 dark:text-stone-400">
        {roleMeta[role].subtitle}
      </p>

      {/* Staff name input */}
      <div className="relative">
        <label htmlFor="staff-name-input" className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
          আপনার নাম
        </label>
        <div className="relative flex items-center">
          <User className="pointer-events-none absolute left-3 h-4 w-4 text-stone-400" />
          <input
            id="staff-name-input"
            type="text"
            value={staffNameInput}
            placeholder="যেমন: রহিম উদ্দিন"
            onChange={(e) => {
              const val = e.target.value;
              setStaffNameInput(val);
              runAction(() => {
                checklistStore.setStaffName(dateKey, branch.id, role, val);
              });
            }}
            className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          />
        </div>
      </div>

      {/* Progress bar */}
      <div className="flex items-center gap-3 pt-1">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
          <div
            className="h-full rounded-full bg-[#0B7A6E] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="tabular-nums text-base font-bold text-stone-900 dark:text-stone-100">
          {doneCount}/{allItems.length}
        </span>
      </div>

      {doneCount === allItems.length && allItems.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>সব কাজ শেষ — দিনের হিসাব বন্ধ করার সময় হয়েছে।</span>
        </div>
      )}

      {/* Search + Time filter */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="কাজ খুঁজুন…"
            aria-label="কাজ খুঁজুন"
            className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          />
        </div>
        <select
          value={activeTimeFilter}
          onChange={(e) => setTimeFilter(e.target.value)}
          aria-label="সময়ের ছাঁকনি"
          className="min-h-[40px] rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        >
          {timeOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {/* Yesterday's remaining tasks */}
      {yesterdayLeft.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
            গতকালের বাকি কাজ ({yesterdayLeft.length}টি)
          </h3>
          <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
            এগুলোতে টিক দেওয়া হয়নি — দরকার হলে আজকের তালিকায় যোগ করুন।
          </p>
          <div className="mt-3 space-y-2">
            {yesterdayLeft.map((item) => {
              const note = yesterdayState?.notes[item.id] ?? '';
              const alreadyAdded = state.customItems.some(
                (e) => e.task === item.task
              );
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2 border-t border-amber-200/70 pt-2 sm:flex-row sm:items-start dark:border-amber-900/50"
                >
                  <div className="flex-1 text-sm text-stone-800 dark:text-stone-200">
                    <p>{item.task}</p>
                    {note && (
                      <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
                        নোট: {note}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => handleCarryForward(item, note)}
                    className="min-h-[36px] shrink-0 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    {alreadyAdded ? 'যোগ করা হয়েছে' : 'আজকে যোগ করুন'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Checklist items */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white py-10 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          কোনো কাজ মিলল না।
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((item) => {
            const done = state.done.includes(item.id);
            const note = state.notes[item.id] ?? '';
            const isCustom = item.id.startsWith('custom-');
            return (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-stone-200 bg-white p-3.5 transition-colors hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-700"
              >
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={done}
                  onChange={() =>
                    runAction(() => {
                      checklistStore.toggleTask(dateKey, branch.id, role, item.id);
                    })
                  }
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-stone-300 accent-[#0B7A6E]"
                />
                <label
                  htmlFor={`chk-${item.id}`}
                  className="min-w-0 flex-1 cursor-pointer"
                >
                  <span
                    className={`block text-[15px] leading-snug ${
                      done
                        ? 'text-stone-400 line-through dark:text-stone-500'
                        : 'text-stone-900 dark:text-stone-100'
                    }`}
                  >
                    {item.task}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400">
                    <span className="font-medium text-teal-700 dark:text-teal-400">
                      {item.time}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>প্রমাণ: {item.proof}</span>
                  </span>
                  {note && (
                    <span className="mt-1.5 block text-xs text-stone-700 dark:text-stone-300">
                      নোট: {note}
                    </span>
                  )}
                </label>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title="নোট লিখুন"
                    aria-label="নোট লিখুন"
                    onClick={() => {
                      setNoteModalItem(item);
                      setNoteDraft(note);
                    }}
                    className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                  >
                    <FilePlus2 className="h-4 w-4" />
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      title="এই কাজটি মুছুন"
                      aria-label="এই কাজটি মুছুন"
                      onClick={() =>
                        runAction(() => {
                          checklistStore.removeCustomItem(
                            dateKey,
                            branch.id,
                            role,
                            item.id
                          );
                        })
                      }
                      className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-600 dark:text-stone-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Bottom actions */}
      <div className="mt-2 space-y-2">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Plus className="h-4 w-4" />
            নিজের কাজ যোগ করুন
          </button>
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#09645a]"
          >
            <Copy className="h-4 w-4" />
            সারসংক্ষেপ কপি
          </button>
        </div>
        <button
          type="button"
          onClick={() => setResetModalOpen(true)}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          <RotateCcw className="h-4 w-4" />
          দিনের টিক মুছুন
        </button>
      </div>

      {/* Note edit modal */}
      <Modal
        open={Boolean(noteModalItem)}
        title="নোট লিখুন"
        onClose={() => setNoteModalItem(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setNoteModalItem(null)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleSaveNote}
              className="rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white hover:bg-[#09645a]"
            >
              সংরক্ষণ
            </button>
          </>
        }
      >
        <textarea
          rows={3}
          autoFocus
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="যেমন: অমিলের কারণ, ফলো-আপের অবস্থা…"
          className="w-full rounded-lg border border-stone-300 bg-white p-2.5 text-sm text-stone-900 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />
      </Modal>

      {/* Add custom task modal */}
      <Modal
        open={addModalOpen}
        title="নিজের কাজ যোগ করুন"
        onClose={() => setAddModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleAddCustom}
              className="rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white hover:bg-[#09645a]"
            >
              যোগ করুন
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label htmlFor="custom-task-input" className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
              কাজটি কী?
            </label>
            <textarea
              id="custom-task-input"
              rows={2}
              autoFocus
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white p-2.5 text-sm text-stone-900 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>
          <div>
            <label htmlFor="custom-time-select" className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
              কখন
            </label>
            <select
              id="custom-time-select"
              value={newTaskTime}
              onChange={(e) => setNewTaskTime(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            >
              {['সকাল', 'দিনে', 'বিকাল', 'বন্ধের আগে', 'রাতে'].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Modal>

      {/* Reset confirmation modal */}
      <Modal
        open={resetModalOpen}
        title="দিনের টিক মুছবেন?"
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
              onClick={handleConfirmResetDay}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              মুছে ফেলুন
            </button>
          </>
        }
      >
        <p>
          এই তারিখ, শাখা ও ভূমিকার সব টিক, নোট ও নিজের যোগ করা কাজ মুছে যাবে।
          ক্লোজিং ফরম, নাম ও সই থাকবে।
        </p>
      </Modal>
    </div>
  );
};
