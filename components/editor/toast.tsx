"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ToastAction = { label: string; run: () => void };
type ToastState = { id: number; message: string; action?: ToastAction } | null;

/** One toast at a time, as in the prototype. A toast with an action stays up longer. */
export function useToast() {
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nextId = useRef(0);

  const hide = useCallback(() => setToast(null), []);
  const show = useCallback((message: string, action?: ToastAction) => {
    clearTimeout(timer.current);
    setToast({ id: ++nextId.current, message, action });
    timer.current = setTimeout(() => setToast(null), action ? 6000 : 2400);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  return { toast, show, hide };
}

export function Toast({ toast, onDone }: { toast: ToastState; onDone: () => void }) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-80 flex justify-center px-4">
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-3 rounded-full bg-lime px-[15px] py-[9px] text-[12.5px] font-medium text-ink shadow-[0_12px_30px_-10px_rgba(214,247,107,.6)]"
        >
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              className="font-semibold underline underline-offset-2"
              onClick={() => {
                toast.action?.run();
                onDone();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
