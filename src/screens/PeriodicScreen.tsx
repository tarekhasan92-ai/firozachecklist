import React from 'react';
import { AlertTriangle, Bell, Clock } from 'lucide-react';
import {
  type Branch,
  dayFlow,
  getBranchLabel,
  monthlyTasks,
  redFlags,
  responsibilityMatrix,
  weeklyTasks,
} from '../data/checklistData';
import {
  checklistStore,
  monthlyPeriodKey,
  weeklyPeriodKey,
} from '../services/store';
import { useStoreAction, useStoreRevision } from '../hooks/useStore';

interface PeriodicScreenProps {
  date: Date;
  dateKey: string;
  dateLabel: string;
  branch: Branch;
}

export const PeriodicScreen: React.FC<PeriodicScreenProps> = ({
  date,
  dateKey,
  dateLabel,
  branch,
}) => {
  useStoreRevision();
  const runAction = useStoreAction();

  const wKey = weeklyPeriodKey(branch.id, date);
  const mKey = monthlyPeriodKey(branch.id, date);
  const weeklyDone = checklistStore.getPeriodicDone(wKey);
  const monthlyDone = checklistStore.getPeriodicDone(mKey);
  const reportedFlags = checklistStore.getReportedFlags(dateKey, branch.id);
  const remindersEnabled = checklistStore.getRemindersEnabled();

  return (
    <div className="space-y-6 px-4 pb-8 pt-2">
      <p className="text-sm text-stone-600 dark:text-stone-400">
        {getBranchLabel(branch)} • {dateLabel}
      </p>

      {/* Day flow */}
      <section>
        <h2 className="mb-2.5 text-xl font-bold text-stone-900 dark:text-stone-100">
          দিনের প্রবাহ
        </h2>
        <div className="space-y-2">
          {dayFlow.map((step) => (
            <div
              key={step.time}
              className="flex items-start gap-3 rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-stone-500 dark:text-stone-400" />
              <div>
                <p className="text-[15px] text-stone-900 dark:text-stone-100">
                  {step.description}
                </p>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  {step.time} • {step.responsible}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Weekly tasks */}
      <PeriodicTaskSection
        title="সাপ্তাহিক কাজ"
        tasks={weeklyTasks}
        done={weeklyDone}
        onToggle={(task) =>
          runAction(() => {
            checklistStore.togglePeriodic(wKey, task);
          })
        }
      />

      {/* Monthly tasks */}
      <PeriodicTaskSection
        title="মাসিক কাজ"
        tasks={monthlyTasks}
        done={monthlyDone}
        onToggle={(task) =>
          runAction(() => {
            checklistStore.togglePeriodic(mKey, task);
          })
        }
      />

      {/* Red flags */}
      <section>
        <h2 className="mb-2.5 text-xl font-bold text-red-600 dark:text-red-400">
          লাল সংকেত — দেখলেই মালিককে জানান
        </h2>
        <div className="space-y-2">
          {redFlags.map((flag) => {
            const reported = reportedFlags.includes(flag);
            return (
              <div
                key={flag}
                className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50/80 p-3.5 sm:flex-row sm:items-center dark:border-red-900/60 dark:bg-red-950/30"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                  <div>
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                      {flag}
                    </p>
                    {reported && (
                      <p className="mt-0.5 text-xs text-red-700 dark:text-red-300">
                        জানানো হয়েছে — {dateLabel}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={reported}
                  onClick={() =>
                    runAction(() => {
                      checklistStore.reportFlag(dateKey, branch.id, flag);
                    })
                  }
                  className="min-h-[36px] shrink-0 rounded-lg border border-red-300 bg-white px-3.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-800 dark:bg-stone-900 dark:text-red-300 dark:hover:bg-red-950/50"
                >
                  {reported ? 'জানানো হয়েছে' : 'জানান'}
                </button>
              </div>
            );
          })}
        </div>
        {reportedFlags.length > 0 && (
          <p className="mt-2.5 text-sm text-stone-600 dark:text-stone-400">
            আজ জানানো হয়েছে ({reportedFlags.length}টি) — ক্লোজিং ও ইতিহাসের সারসংক্ষেপেও যাবে।
          </p>
        )}
      </section>

      {/* Responsibility matrix */}
      <section>
        <h2 className="mb-2.5 text-xl font-bold text-stone-900 dark:text-stone-100">
          দায়িত্বের সারসংক্ষেপ
        </h2>
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-700">
                <th className="border border-stone-200 p-2 font-bold text-stone-900 dark:border-stone-700 dark:text-stone-100">
                  কাজ
                </th>
                <th className="border border-stone-200 p-2 font-bold text-stone-900 dark:border-stone-700 dark:text-stone-100">
                  ম্যানেজার
                </th>
                <th className="border border-stone-200 p-2 font-bold text-stone-900 dark:border-stone-700 dark:text-stone-100">
                  অ্যাকাউন্টেন্ট
                </th>
                <th className="border border-stone-200 p-2 font-bold text-stone-900 dark:border-stone-700 dark:text-stone-100">
                  অডিটর
                </th>
              </tr>
            </thead>
            <tbody>
              {responsibilityMatrix.map((row) => (
                <tr key={row.task}>
                  <td className="border border-stone-200 p-2 text-stone-800 dark:border-stone-700 dark:text-stone-200">
                    {row.task}
                  </td>
                  <td className="border border-stone-200 p-2 text-stone-700 dark:border-stone-700 dark:text-stone-300">
                    {row.manager}
                  </td>
                  <td className="border border-stone-200 p-2 text-stone-700 dark:border-stone-700 dark:text-stone-300">
                    {row.accountant}
                  </td>
                  <td className="border border-stone-200 p-2 text-stone-700 dark:border-stone-700 dark:text-stone-300">
                    {row.auditor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Daily reminder toggle */}
      <section className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Bell className="mt-0.5 h-5 w-5 shrink-0 text-stone-600 dark:text-stone-400" />
            <div>
              <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                দৈনিক রিমাইন্ডার
              </h3>
              <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
                প্রতিদিন সকাল ৯টায় (দিন শুরু) ও রাত ৮টায় (ক্লোজিং) মনে করিয়ে দেবে। শুধু ফোনে কাজ করে — ওয়েবে নয়।
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={remindersEnabled}
            aria-label="দৈনিক রিমাইন্ডার"
            onClick={() =>
              runAction(() => {
                checklistStore.setRemindersEnabled(!remindersEnabled);
              })
            }
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              remindersEnabled
                ? 'bg-[#0B7A6E]'
                : 'bg-stone-300 dark:bg-stone-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                remindersEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Core rule card */}
      <section className="rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
        মূল নিয়ম: যে ব্যক্তি টাকা/মাল হাতে নেবেন, তিনি একা সেটির এন্ট্রি অনুমোদন করবেন না। এন্ট্রি, অনুমোদন ও যাচাই — এই তিনটি কাজ যতটা সম্ভব আলাদা ব্যক্তি করবেন।
      </section>
    </div>
  );
};

const PeriodicTaskSection: React.FC<{
  title: string;
  tasks: string[];
  done: string[];
  onToggle: (task: string) => void;
}> = ({ title, tasks, done, onToggle }) => {
  const doneCount = tasks.filter((t) => done.includes(t)).length;
  const pct = tasks.length === 0 ? 0 : (doneCount / tasks.length) * 100;

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {title}
        </h2>
        <span className="tabular-nums text-base font-bold text-stone-900 dark:text-stone-100">
          {doneCount}/{tasks.length}
        </span>
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
        <div
          className="h-full rounded-full bg-[#0B7A6E] transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>
      <ul className="space-y-2">
        {tasks.map((task) => {
          const isDone = done.includes(task);
          return (
            <li key={task}>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-200 bg-white p-3.5 transition-colors hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-700">
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={() => onToggle(task)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-stone-300 accent-[#0B7A6E]"
                />
                <span
                  className={`text-[15px] ${
                    isDone
                      ? 'text-stone-400 line-through dark:text-stone-500'
                      : 'text-stone-900 dark:text-stone-100'
                  }`}
                >
                  {task}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
