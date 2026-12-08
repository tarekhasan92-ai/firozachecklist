import { branches, type ChecklistItem, type Role } from '../data/checklistData';

export interface DayState {
  done: string[];
  notes: Record<string, string>;
  customItems: ChecklistItem[];
  closing: Record<string, string>;
  closingNote: string;
  staffName: string;
  signed: boolean;
  signaturePng: string;
}

export function createEmptyDayState(): DayState {
  return {
    done: [],
    notes: {},
    customItems: [],
    closing: {},
    closingNote: '',
    staffName: '',
    signed: false,
    signaturePng: '',
  };
}

function parseDayState(raw: string | null): DayState {
  if (!raw) return createEmptyDayState();
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      done: Array.isArray(parsed.done) ? parsed.done.map(String) : [],
      notes:
        parsed.notes && typeof parsed.notes === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.notes as Record<string, unknown>).map(([k, v]) => [
                String(k),
                String(v ?? ''),
              ])
            )
          : {},
      customItems: Array.isArray(parsed.custom)
        ? parsed.custom
            .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
            .map((e) => ({
              id: String(e.id ?? ''),
              time: String(e.time ?? ''),
              task: String(e.task ?? ''),
              proof: String(e.proof ?? ''),
            }))
        : [],
      closing:
        parsed.closing && typeof parsed.closing === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.closing as Record<string, unknown>).map(([k, v]) => [
                String(k),
                String(v ?? ''),
              ])
            )
          : {},
      closingNote: typeof parsed.closingNote === 'string' ? parsed.closingNote : '',
      staffName: typeof parsed.staffName === 'string' ? parsed.staffName : '',
      signed: Boolean(parsed.signed),
      signaturePng: typeof parsed.signaturePng === 'string' ? parsed.signaturePng : '',
    };
  } catch {
    return createEmptyDayState();
  }
}

function serializeDayState(state: DayState): string {
  return JSON.stringify({
    done: state.done,
    notes: state.notes,
    custom: state.customItems,
    closing: state.closing,
    closingNote: state.closingNote,
    staffName: state.staffName,
    signed: state.signed,
    signaturePng: state.signaturePng,
  });
}

export function formatDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateLabel(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

export function parseDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
    return null;
  }
  return d;
}

export function resolveLaunchDate(savedDateKey: string | null): Date {
  const now = new Date();
  if (!savedDateKey) return now;
  const parsed = parseDateKey(savedDateKey);
  if (!parsed) return now;
  if (
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate()
  ) {
    return parsed;
  }
  return now;
}

export function timeFilterAfterRoleChange(
  currentFilter: string,
  oldRole: Role,
  newRole: Role
): string {
  return oldRole === newRole ? currentFilter : 'সব সময়';
}

export function capSignaturePng(base64Png: string): string | null {
  if (!base64Png) return '';
  if (base64Png.length > 120000) return null;
  return base64Png;
}

export function parseAmount(raw?: string | null): number {
  if (!raw) return 0;
  let text = raw.trim();
  if (!text) return 0;
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  for (let i = 0; i < bnDigits.length; i++) {
    text = text.split(bnDigits[i]).join(String(i));
  }
  text = text.replace(/,/g, '').replace(/৳/g, '').replace(/টাকা/g, '').trim();
  const num = Number(text);
  return Number.isFinite(num) ? num : 0;
}

export function totalCollection(closing: Record<string, string>): number {
  return (
    parseAmount(closing['cash-collection']) +
    parseAmount(closing['mobile-bank']) +
    parseAmount(closing['kisti-collection']) +
    parseAmount(closing['partner-received'])
  );
}

export function totalOut(closing: Record<string, string>): number {
  return parseAmount(closing['expense']) + parseAmount(closing['supplier-payment']);
}

export function expectedCash(closing: Record<string, string>): number {
  return (
    parseAmount(closing['opening-cash']) +
    parseAmount(closing['cash-collection']) -
    parseAmount(closing['expense']) -
    parseAmount(closing['supplier-payment'])
  );
}

export function cashDifference(closing: Record<string, string>): number {
  return parseAmount(closing['cash-counted']) - parseAmount(closing['cash-book']);
}

export function formatTaka(value: number): string {
  const isNegative = value < 0;
  const abs = Math.abs(value);
  const whole = Math.trunc(abs);
  const text = String(whole);
  let formatted = '';
  if (text.length <= 3) {
    formatted = text;
  } else {
    const lastThree = text.slice(-3);
    let rest = text.slice(0, -3);
    const groups: string[] = [];
    while (rest.length > 2) {
      groups.unshift(rest.slice(-2));
      rest = rest.slice(0, -2);
    }
    if (rest.length > 0) groups.unshift(rest);
    formatted = `${groups.join(',')},${lastThree}`;
  }
  if (abs - whole > 0) {
    const fraction = String(Math.round((abs - whole) * 100)).padStart(2, '0');
    formatted += `.${fraction}`;
  }
  return `${isNegative ? '-' : ''}৳${formatted}`;
}

export interface BackupData {
  version: number;
  exportedAt: string;
  entries: Record<string, string>;
}

export function buildBackupData(entries: Record<string, string>): BackupData {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    entries,
  };
}

export function parseBackupData(text: string): Record<string, string> {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error('ব্যাকআপ ফাইলটি ঠিক ধরনের নয়।');
  }
  if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
    throw new Error('ব্যাকআপ ফাইলটি ঠিক ধরনের নয়।');
  }
  const obj = decoded as Record<string, unknown>;
  if (obj.version !== 1) {
    throw new Error('এই ব্যাকআপ ফাইলের ভার্সন চেনা যায়নি।');
  }
  const rawEntries = obj.entries;
  if (!rawEntries || typeof rawEntries !== 'object' || Array.isArray(rawEntries)) {
    throw new Error('ব্যাকআপ ফাইলে কোনো তথ্য নেই।');
  }
  const entries: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawEntries as Record<string, unknown>)) {
    if (!k.startsWith('firoza_')) continue;
    entries[k] = String(v ?? '');
  }
  return entries;
}

const LAST_BRANCH_KEY = 'firoza_last_branch';
const LAST_DATE_KEY = 'firoza_last_date';
const REMINDERS_KEY = 'firoza_reminders_enabled';

function dayStorageKey(dateKey: string, branchId: string, role: Role): string {
  return `firoza_day_${dateKey}_${branchId}_${role}`;
}

function periodicStorageKey(periodKey: string): string {
  return `firoza_periodic_${periodKey}`;
}

function flagStorageKey(dateKey: string, branchId: string): string {
  return `firoza_flags_${dateKey}_${branchId}`;
}

export function weeklyPeriodKey(branchId: string, date: Date): string {
  const day = date.getDay(); // 0 = Sunday, 1 = Monday...
  const diffToMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - diffToMonday);
  return `weekly_${branchId}_${formatDateKey(monday)}`;
}

export function monthlyPeriodKey(branchId: string, date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `monthly_${branchId}_${year}-${month}`;
}

export const checklistStore = {
  getLastBranchId(): string {
    return localStorage.getItem(LAST_BRANCH_KEY) ?? branches[0].id;
  },

  getLastDateKey(): string | null {
    return localStorage.getItem(LAST_DATE_KEY);
  },

  saveLastSelection(branchId: string, dateKey: string): void {
    localStorage.setItem(LAST_BRANCH_KEY, branchId);
    localStorage.setItem(LAST_DATE_KEY, dateKey);
  },

  getDay(dateKey: string, branchId: string, role: Role): DayState {
    return parseDayState(localStorage.getItem(dayStorageKey(dateKey, branchId, role)));
  },

  saveDay(dateKey: string, branchId: string, role: Role, state: DayState): void {
    localStorage.setItem(dayStorageKey(dateKey, branchId, role), serializeDayState(state));
  },

  toggleTask(dateKey: string, branchId: string, role: Role, itemId: string): void {
    const state = this.getDay(dateKey, branchId, role);
    if (state.done.includes(itemId)) {
      state.done = state.done.filter((id) => id !== itemId);
    } else {
      state.done = [...state.done, itemId];
    }
    this.saveDay(dateKey, branchId, role, state);
  },

  setNote(dateKey: string, branchId: string, role: Role, itemId: string, note: string): void {
    const state = this.getDay(dateKey, branchId, role);
    const trimmed = note.trim();
    if (!trimmed) {
      delete state.notes[itemId];
    } else {
      state.notes[itemId] = trimmed;
    }
    this.saveDay(dateKey, branchId, role, state);
  },

  addCustomItem(
    dateKey: string,
    branchId: string,
    role: Role,
    time: string,
    task: string
  ): string {
    const state = this.getDay(dateKey, branchId, role);
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    state.customItems = [
      ...state.customItems,
      { id, time, task, proof: 'নিজের কাজ' },
    ];
    this.saveDay(dateKey, branchId, role, state);
    return id;
  },

  removeCustomItem(dateKey: string, branchId: string, role: Role, itemId: string): void {
    const state = this.getDay(dateKey, branchId, role);
    state.customItems = state.customItems.filter((e) => e.id !== itemId);
    state.done = state.done.filter((id) => id !== itemId);
    delete state.notes[itemId];
    this.saveDay(dateKey, branchId, role, state);
  },

  setStaffName(dateKey: string, branchId: string, role: Role, name: string): void {
    const state = this.getDay(dateKey, branchId, role);
    state.staffName = name.trim();
    this.saveDay(dateKey, branchId, role, state);
  },

  setSigned(dateKey: string, branchId: string, role: Role, signed: boolean): void {
    const state = this.getDay(dateKey, branchId, role);
    state.signed = signed;
    this.saveDay(dateKey, branchId, role, state);
  },

  setSignature(dateKey: string, branchId: string, role: Role, base64Png: string): boolean {
    const capped = capSignaturePng(base64Png);
    if (capped === null) return false;
    const state = this.getDay(dateKey, branchId, role);
    state.signaturePng = capped;
    this.saveDay(dateKey, branchId, role, state);
    return true;
  },

  clearSignature(dateKey: string, branchId: string, role: Role): void {
    const state = this.getDay(dateKey, branchId, role);
    state.signaturePng = '';
    this.saveDay(dateKey, branchId, role, state);
  },

  setClosingValue(
    dateKey: string,
    branchId: string,
    role: Role,
    fieldId: string,
    value: string
  ): void {
    const state = this.getDay(dateKey, branchId, role);
    const trimmed = value.trim();
    if (!trimmed) {
      delete state.closing[fieldId];
    } else {
      state.closing[fieldId] = trimmed;
    }
    this.saveDay(dateKey, branchId, role, state);
  },

  setClosingNote(dateKey: string, branchId: string, role: Role, note: string): void {
    const state = this.getDay(dateKey, branchId, role);
    state.closingNote = note;
    this.saveDay(dateKey, branchId, role, state);
  },

  resetClosing(dateKey: string, branchId: string, role: Role): void {
    const state = this.getDay(dateKey, branchId, role);
    state.closing = {};
    state.closingNote = '';
    this.saveDay(dateKey, branchId, role, state);
  },

  resetDay(dateKey: string, branchId: string, role: Role): void {
    const state = this.getDay(dateKey, branchId, role);
    const kept: DayState = {
      done: [],
      notes: {},
      customItems: [],
      closing: state.closing,
      closingNote: state.closingNote,
      staffName: state.staffName,
      signed: state.signed,
      signaturePng: state.signaturePng,
    };
    this.saveDay(dateKey, branchId, role, kept);
  },

  getPeriodicDone(periodKey: string): string[] {
    const raw = localStorage.getItem(periodicStorageKey(periodKey));
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch {
      return [];
    }
  },

  togglePeriodic(periodKey: string, itemId: string): void {
    const done = this.getPeriodicDone(periodKey);
    const next = done.includes(itemId)
      ? done.filter((i) => i !== itemId)
      : [...done, itemId];
    localStorage.setItem(periodicStorageKey(periodKey), JSON.stringify(next));
  },

  getReportedFlags(dateKey: string, branchId: string): string[] {
    const raw = localStorage.getItem(flagStorageKey(dateKey, branchId));
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch {
      return [];
    }
  },

  reportFlag(dateKey: string, branchId: string, flag: string): void {
    const flags = this.getReportedFlags(dateKey, branchId);
    if (flags.includes(flag)) return;
    localStorage.setItem(flagStorageKey(dateKey, branchId), JSON.stringify([...flags, flag]));
  },

  getRemindersEnabled(): boolean {
    const raw = localStorage.getItem(REMINDERS_KEY);
    if (raw === null) return true;
    return raw === 'true' || raw === 'bool:1';
  },

  setRemindersEnabled(enabled: boolean): void {
    localStorage.setItem(REMINDERS_KEY, enabled ? 'true' : 'false');
  },

  exportBackup(): BackupData {
    const entries: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('firoza_')) continue;
      const value = localStorage.getItem(key);
      if (value === null) continue;
      if (key === REMINDERS_KEY) {
        entries[key] = value === 'true' || value === 'bool:1' ? 'bool:1' : 'bool:0';
      } else {
        entries[key] = value;
      }
    }
    return buildBackupData(entries);
  },

  importBackup(entries: Record<string, string>): number {
    let count = 0;
    for (const [key, value] of Object.entries(entries)) {
      if (!key.startsWith('firoza_')) continue;
      if (value.startsWith('bool:')) {
        localStorage.setItem(key, value === 'bool:1' ? 'true' : 'false');
      } else {
        localStorage.setItem(key, value);
      }
      count++;
    }
    return count;
  },
};
