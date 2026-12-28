import React from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../context/WemantcheContext';

export function ToastStack() {
  const { toasts } = useWemantche();

  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-md bg-white text-sm ${
              toast.kind === 'error'
                ? 'border-red-200 text-red-900'
                : toast.kind === 'success'
                ? 'border-emerald-200 text-[#0B1F33]'
                : 'border-[#DCE7F0] text-[#0B1F33]'
            }`}
          >
            {toast.kind === 'success' && <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />}
            {toast.kind === 'error' && <AlertCircle size={18} className="text-red-600 shrink-0" />}
            {toast.kind === 'info' && <Info size={18} className="text-[#0057B8] shrink-0" />}
            <span className="leading-snug">{toast.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
