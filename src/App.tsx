import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  CheckSquare,
  History,
  ReceiptText,
  RotateCw,
  Store,
} from 'lucide-react';
import {
  type Branch,
  branches,
  getBranchLabel,
  type Role,
} from './data/checklistData';
import {
  checklistStore,
  formatDateKey,
  formatDateLabel,
  parseDateKey,
  resolveLaunchDate,
} from './services/store';
import { ChecklistScreen } from './screens/ChecklistScreen';
import { ClosingScreen } from './screens/ClosingScreen';
import { PeriodicScreen } from './screens/PeriodicScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { Modal } from './components/Modal';

type NavIndex = 0 | 1 | 2 | 3;

const NAV_ITEMS: { index: NavIndex; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { index: 0, label: 'চেকলিস্ট', Icon: CheckSquare },
  { index: 1, label: 'ক্লোজিং', Icon: ReceiptText },
  { index: 2, label: 'সাপ্তাহিক', Icon: CalendarDays },
  { index: 3, label: 'ইতিহাস', Icon: History },
];

export const App: React.FC = () => {
  const [date, setDate] = useState<Date>(() =>
    resolveLaunchDate(checklistStore.getLastDateKey())
  );
  const [branch, setBranch] = useState<Branch>(() => {
    const lastId = checklistStore.getLastBranchId();
    return branches.find((b) => b.id === lastId) ?? branches[0];
  });
  const [role, setRole] = useState<Role>('accountant');
  const [page, setPage] = useState<NavIndex>(0);

  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState('');
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const dateKey = formatDateKey(date);
  const dateLabel = formatDateLabel(date);
  const isToday = formatDateKey(new Date()) === dateKey;

  const handleOpenBranchToday = (targetBranch: Branch) => {
    const today = new Date();
    setBranch(targetBranch);
    setDate(today);
    setPage(0);
    checklistStore.saveLastSelection(targetBranch.id, formatDateKey(today));
  };

  const handleGoToday = () => {
    const today = new Date();
    setDate(today);
    checklistStore.saveLastSelection(branch.id, formatDateKey(today));
  };

  const handleOpenDatePicker = () => {
    setDateDraft(dateKey);
    setDateModalOpen(true);
  };

  const handleConfirmDate = () => {
    const parsed = parseDateKey(dateDraft);
    if (parsed) {
      setDate(parsed);
      checklistStore.saveLastSelection(branch.id, formatDateKey(parsed));
    }
    setDateModalOpen(false);
  };

  const handleSelectBranch = (picked: Branch) => {
    setBranch(picked);
    checklistStore.saveLastSelection(picked.id, dateKey);
    setBranchModalOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      {/* Desktop / Tablet NavigationRail (>= 600px) */}
      <aside className="hidden w-24 shrink-0 border-r border-stone-200 bg-white pt-4 min-[600px]:flex min-[600px]:flex-col min-[600px]:items-center min-[600px]:gap-2 dark:border-stone-800 dark:bg-stone-900">
        {NAV_ITEMS.map(({ index, label, Icon }) => {
          const active = page === index;
          return (
            <button
              key={index}
              type="button"
              onClick={() => setPage(index)}
              className={`flex w-20 flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-teal-50 text-[#0B7A6E] dark:bg-teal-950/60 dark:text-teal-300'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col items-center pb-20 min-[600px]:pb-4">
        <div className="flex w-full max-w-[900px] flex-1 flex-col">
          {/* Header */}
          <header className="px-4 pb-2 pt-3">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              ফিরোজা এন্টারপ্রাইজ
            </h1>
            <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
              দৈনিক কাজের চেকলিস্ট — অ্যাকাউন্টেন্ট, ম্যানেজার ও অডিটর
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleOpenDatePicker}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                <Calendar className="h-4 w-4 text-[#0B7A6E] dark:text-teal-400" />
                <span className="tabular-nums whitespace-nowrap">{dateLabel}</span>
              </button>

              {!isToday && (
                <button
                  type="button"
                  onClick={handleGoToday}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  <RotateCw className="h-4 w-4 text-[#0B7A6E] dark:text-teal-400" />
                  <span className="whitespace-nowrap">আজ</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setBranchModalOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                <Store className="h-4 w-4 text-[#0B7A6E] dark:text-teal-400" />
                <span className="whitespace-nowrap">{getBranchLabel(branch)}</span>
              </button>
            </div>
          </header>

          {/* Active Page */}
          <main className="flex-1">
            {page === 0 && (
              <ChecklistScreen
                dateKey={dateKey}
                dateLabel={dateLabel}
                branch={branch}
                role={role}
                onRoleChanged={setRole}
                onToast={showToast}
              />
            )}
            {page === 1 && (
              <ClosingScreen
                dateKey={dateKey}
                dateLabel={dateLabel}
                branch={branch}
                onToast={showToast}
              />
            )}
            {page === 2 && (
              <PeriodicScreen
                date={date}
                dateKey={dateKey}
                dateLabel={dateLabel}
                branch={branch}
              />
            )}
            {page === 3 && (
              <HistoryScreen
                anchorDate={date}
                dateLabel={dateLabel}
                branch={branch}
                onOpenBranch={handleOpenBranchToday}
                onToast={showToast}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom NavigationBar (< 600px) */}
      <nav
        aria-label="মূল নেভিগেশন"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 border-t border-stone-200 bg-white min-[600px]:hidden dark:border-stone-800 dark:bg-stone-900"
      >
        {NAV_ITEMS.map(({ index, label, Icon }) => {
          const active = page === index;
          return (
            <button
              key={index}
              type="button"
              onClick={() => setPage(index)}
              className={`flex flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                active
                  ? 'text-[#0B7A6E] dark:text-teal-300'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Date Picker Modal */}
      <Modal
        open={dateModalOpen}
        title="তারিখ বাছুন"
        onClose={() => setDateModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDateModalOpen(false)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleConfirmDate}
              className="rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white hover:bg-[#09645a]"
            >
              ঠিক আছে
            </button>
          </>
        }
      >
        <input
          type="date"
          min="2024-01-01"
          max="2035-12-31"
          value={dateDraft}
          onChange={(e) => setDateDraft(e.target.value)}
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 focus:border-[#0B7A6E] focus:outline-none focus:ring-2 focus:ring-[#0B7A6E]/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />
      </Modal>

      {/* Branch Picker Modal */}
      <Modal
        open={branchModalOpen}
        title="শপ / হাউজ বাছুন"
        onClose={() => setBranchModalOpen(false)}
      >
        <div className="max-h-[60vh] space-y-1 overflow-y-auto">
          {branches.map((b) => {
            const selected = b.id === branch.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleSelectBranch(b)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                  selected
                    ? 'bg-teal-50 font-bold text-[#0B7A6E] dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800'
                }`}
              >
                <span>{getBranchLabel(b)}</span>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Toast / Snackbar */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg min-[600px]:bottom-6 dark:bg-stone-100 dark:text-stone-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
