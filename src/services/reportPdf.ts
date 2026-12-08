import { jsPDF } from 'jspdf';
import {
  type Branch,
  closingFields,
  type ClosingField,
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
} from './store';

export interface RoleReport {
  role: Role;
  name: string;
  done: number;
  total: number;
  signed: boolean;
  signaturePng: string | null;
}

export interface DailyReportData {
  branchLabel: string;
  dateLabel: string;
  roles: RoleReport[];
  closing: Record<string, string>;
  closingNote: string;
  flags: string[];
}

export function dailyReportFromStore(
  dateKey: string,
  dateLabel: string,
  branch: Branch
): DailyReportData {
  const roles: RoleReport[] = ROLES.map((role) => {
    const state = checklistStore.getDay(dateKey, branch.id, role);
    const all = [...roleMeta[role].items, ...state.customItems];
    const done = all.filter((e) => state.done.includes(e.id)).length;
    return {
      role,
      name: state.staffName,
      done,
      total: all.length,
      signed: state.signed,
      signaturePng: state.signaturePng ? state.signaturePng : null,
    };
  });

  const accountantState = checklistStore.getDay(dateKey, branch.id, 'accountant');
  return {
    branchLabel: getBranchLabel(branch),
    dateLabel,
    roles,
    closing: { ...accountantState.closing },
    closingNote: accountantState.closingNote,
    flags: checklistStore.getReportedFlags(dateKey, branch.id),
  };
}

function closingDisplayValue(
  closing: Record<string, string>,
  field: ClosingField
): string {
  const raw = (closing[field.id] ?? '').trim();
  if (!raw) return '—';
  if (field.isMoney) return formatTaka(parseAmount(raw));
  return raw;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    else if (paragraphs.length > 1) lines.push('');
  }
  return lines.length ? lines : [''];
}

export async function downloadDailyReportPdf(
  data: DailyReportData,
  fileName: string
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // A4 proportions at ~150 DPI
  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN = 72;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const FONT = '"Hind Siliguri", system-ui, sans-serif';

  const pages: HTMLCanvasElement[] = [];

  const createPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    pages.push(canvas);
    return ctx;
  };

  let ctx = createPage();
  let y = MARGIN;

  const drawHeader = () => {
    ctx.fillStyle = '#111827';
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText('ফিরোজা এন্টারপ্রাইজ — দৈনিক রিপোর্ট', MARGIN, y + 30);
    y += 46;

    ctx.fillStyle = '#374151';
    ctx.font = `400 22px ${FONT}`;
    ctx.fillText(`${data.branchLabel} • ${data.dateLabel}`, MARGIN, y + 20);
    y += 32;

    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y);
    ctx.lineTo(PAGE_W - MARGIN, y);
    ctx.stroke();
    y += 28;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_H - MARGIN) {
      ctx = createPage();
      y = MARGIN;
      drawHeader();
    }
  };

  const drawTableRow = (
    cells: { text: string; width: number; bold?: boolean }[],
    bg?: string
  ) => {
    const lineH = 26;
    const padX = 12;
    const padY = 10;

    const wrappedCells = cells.map((c) => {
      ctx.font = `${c.bold ? 700 : 400} 19px ${FONT}`;
      return wrapText(ctx, c.text, c.width - padX * 2);
    });
    const maxLines = Math.max(...wrappedCells.map((l) => l.length), 1);
    const rowH = maxLines * lineH + padY * 2;

    ensureSpace(rowH + 4);

    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(MARGIN, y, CONTENT_W, rowH);
    }

    let x = MARGIN;
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 1.2;

    cells.forEach((c, idx) => {
      ctx.strokeRect(x, y, c.width, rowH);
      ctx.fillStyle = '#111827';
      ctx.font = `${c.bold ? 700 : 400} 19px ${FONT}`;
      const lines = wrappedCells[idx];
      lines.forEach((line, lineIdx) => {
        ctx.fillText(line, x + padX, y + padY + 20 + lineIdx * lineH);
      });
      x += c.width;
    });

    y += rowH;
  };

  drawHeader();

  // Section 1: Role progress
  ensureSpace(60);
  ctx.fillStyle = '#111827';
  ctx.font = `700 25px ${FONT}`;
  ctx.fillText('ভূমিকা অনুযায়ী অগ্রগতি', MARGIN, y + 24);
  y += 38;

  const colW1 = [CONTENT_W * 0.3, CONTENT_W * 0.34, CONTENT_W * 0.18, CONTENT_W * 0.18];
  drawTableRow(
    [
      { text: 'ভূমিকা', width: colW1[0], bold: true },
      { text: 'নাম', width: colW1[1], bold: true },
      { text: 'অগ্রগতি', width: colW1[2], bold: true },
      { text: 'সই', width: colW1[3], bold: true },
    ],
    '#f3f4f6'
  );

  for (const r of data.roles) {
    drawTableRow([
      { text: roleMeta[r.role].title, width: colW1[0] },
      { text: r.name.trim() || '—', width: colW1[1] },
      { text: `${r.done}/${r.total}`, width: colW1[2] },
      { text: r.signed ? 'হ্যাঁ' : 'না', width: colW1[3] },
    ]);
  }

  y += 28;

  // Section 2: Daily Closing
  ensureSpace(60);
  ctx.fillStyle = '#111827';
  ctx.font = `700 25px ${FONT}`;
  ctx.fillText('দৈনিক ক্লোজিং', MARGIN, y + 24);
  y += 38;

  const colW2 = [CONTENT_W * 0.6, CONTENT_W * 0.4];
  for (const field of closingFields) {
    drawTableRow([
      { text: field.label, width: colW2[0] },
      { text: closingDisplayValue(data.closing, field), width: colW2[1] },
    ]);
  }

  const difference = cashDifference(data.closing);
  const diffReason = (data.closing['cash-diff-reason'] ?? '').trim();

  const summaryRows: [string, string][] = [
    ['মোট আদায়', formatTaka(totalCollection(data.closing))],
    ['মোট খরচ', formatTaka(totalOut(data.closing))],
    ['প্রত্যাশিত হাতে ক্যাশ', formatTaka(expectedCash(data.closing))],
    ['ক্যাশ অমিল', formatTaka(difference)],
  ];

  for (const [label, val] of summaryRows) {
    drawTableRow(
      [
        { text: label, width: colW2[0], bold: true },
        { text: val, width: colW2[1], bold: true },
      ],
      '#f9fafb'
    );
  }

  if (difference !== 0 && diffReason) {
    y += 18;
    ctx.font = `700 20px ${FONT}`;
    const lines = wrapText(ctx, `অমিলের কারণ: ${diffReason}`, CONTENT_W);
    ensureSpace(lines.length * 28 + 10);
    ctx.fillStyle = '#b91c1c';
    lines.forEach((line) => {
      ctx.fillText(line, MARGIN, y + 20);
      y += 28;
    });
  }

  if (data.closingNote.trim()) {
    y += 18;
    ensureSpace(60);
    ctx.fillStyle = '#111827';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('ব্যতিক্রম ও আগামীকালের কাজ:', MARGIN, y + 20);
    y += 30;
    ctx.font = `400 19px ${FONT}`;
    const lines = wrapText(ctx, data.closingNote.trim(), CONTENT_W);
    for (const line of lines) {
      ensureSpace(30);
      ctx.fillStyle = '#1f2937';
      ctx.fillText(line, MARGIN, y + 18);
      y += 26;
    }
  }

  if (data.flags.length > 0) {
    y += 24;
    ensureSpace(60);
    ctx.fillStyle = '#991b1b';
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`জানানো লাল সংকেত (${data.flags.length}টি)`, MARGIN, y + 24);
    y += 36;
    ctx.font = `400 19px ${FONT}`;
    for (const flag of data.flags) {
      const lines = wrapText(ctx, `• ${flag}`, CONTENT_W - 12);
      ensureSpace(lines.length * 28 + 8);
      ctx.fillStyle = '#111827';
      for (const line of lines) {
        ctx.fillText(line, MARGIN + 8, y + 18);
        y += 26;
      }
      y += 4;
    }
  }

  // Section 3: Signatures
  y += 28;
  ensureSpace(90);
  ctx.fillStyle = '#111827';
  ctx.font = `700 25px ${FONT}`;
  ctx.fillText('সই', MARGIN, y + 24);
  y += 40;

  for (const r of data.roles) {
    ensureSpace(84);
    const name = r.name.trim() || '(নাম নেই)';
    ctx.fillStyle = '#111827';
    ctx.font = `400 21px ${FONT}`;
    ctx.fillText(`${roleMeta[r.role].title}: ${name}`, MARGIN, y + 26);

    if (r.signaturePng) {
      try {
        const src = r.signaturePng.startsWith('data:')
          ? r.signaturePng
          : `data:image/png;base64,${r.signaturePng}`;
        const img = await loadImage(src);
        const boxW = 190;
        const boxH = 72;
        const scale = Math.min(boxW / img.width, boxH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        ctx.drawImage(img, PAGE_W - MARGIN - drawW, y, drawW, drawH);
      } catch {
        ctx.fillStyle = '#374151';
        ctx.fillText(r.signed ? '(সই হয়েছে)' : '(সই হয়নি)', PAGE_W - MARGIN - 160, y + 26);
      }
    } else {
      ctx.fillStyle = '#374151';
      ctx.fillText(r.signed ? '(সই হয়েছে)' : '(সই হয়নি)', PAGE_W - MARGIN - 160, y + 26);
    }

    y += 82;
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH);
  });

  pdf.save(fileName);
}
