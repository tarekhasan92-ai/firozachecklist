import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, Pencil, Trash2 } from 'lucide-react';
import { type Branch, type Role } from '../data/checklistData';
import { checklistStore, useStoreAction, useStoreRevision } from '../hooks/useStore';

interface SignaturePadFieldProps {
  dateKey: string;
  branch: Branch;
  role: Role;
  onToast: (msg: string) => void;
}

export const SignaturePadField: React.FC<SignaturePadFieldProps> = ({
  dateKey,
  branch,
  role,
  onToast,
}) => {
  useStoreRevision();
  const runAction = useStoreAction();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPointerDown = useRef(false);
  const hasStrokeRef = useRef(false);
  const [drawingMode, setDrawingMode] = useState(false);

  const state = checklistStore.getDay(dateKey, branch.id, role);
  const savedPng = state.signaturePng;

  // Reset drawing mode when date/branch/role changes
  useEffect(() => {
    setDrawingMode(false);
    hasStrokeRef.current = false;
  }, [dateKey, branch.id, role]);

  const initCanvas = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(Math.round(rect.width * dpr), 300);
    const height = Math.max(Math.round(rect.height * dpr), 160);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3 * dpr;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  useEffect(() => {
    if (!savedPng || drawingMode) {
      initCanvas(canvasRef.current);
      hasStrokeRef.current = false;
    }
  }, [savedPng, drawingMode, dateKey, branch.id, role]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isPointerDown.current = true;
    hasStrokeRef.current = true;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.01, pt.y + 0.01);
    ctx.stroke();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPointerDown.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    isPointerDown.current = false;
  };

  const handleClear = () => {
    hasStrokeRef.current = false;
    initCanvas(canvasRef.current);
    setDrawingMode(false);
  };

  const handleSave = () => {
    if (!hasStrokeRef.current || !canvasRef.current) {
      onToast('আগে সই আঁকুন।');
      return;
    }
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    let saved = false;
    runAction(() => {
      saved = checklistStore.setSignature(dateKey, branch.id, role, base64);
    });
    if (!saved) {
      onToast('সইটি বড় হয়েছে — ছোট করে আবার আঁকুন।');
      return;
    }
    setDrawingMode(false);
    onToast('সই সংরক্ষণ হয়েছে।');
  };

  if (savedPng && !drawingMode) {
    const src = savedPng.startsWith('data:')
      ? savedPng
      : `data:image/png;base64,${savedPng}`;
    return (
      <div>
        <div className="h-[90px] w-full overflow-hidden rounded-lg border border-stone-300 bg-white dark:border-stone-700">
          <img
            src={src}
            alt="সংরক্ষিত সই"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawingMode(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/50"
          >
            <Pencil className="h-4 w-4" />
            নতুন করে আঁকুন
          </button>
          <button
            type="button"
            onClick={() =>
              runAction(() => {
                checklistStore.clearSignature(dateKey, branch.id, role);
              })
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <Trash2 className="h-4 w-4" />
            সই মুছুন
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="h-40 w-full overflow-hidden rounded-lg border border-stone-300 bg-white dark:border-stone-700">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="h-full w-full touch-none cursor-crosshair"
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B7A6E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#09645a]"
        >
          <Check className="h-4 w-4" />
          সই সংরক্ষণ
        </button>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
        >
          <Eraser className="h-4 w-4" />
          মুছে আবার আঁকুন
        </button>
      </div>
    </div>
  );
};
