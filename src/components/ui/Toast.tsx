'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, AlertCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function ToastBanner() {
  const { toast } = useApp();

  return (
    <div className="pointer-events-none fixed bottom-12 left-1/2 z-50 -translate-x-1/2 px-4">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-auto flex items-center gap-2 rounded-sm border border-black/15 bg-[#121214] px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:border-white/15 dark:bg-white dark:text-[#121214]"
          >
            {toast.tone === 'success' ? (
              <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="h-3.5 w-3.5 text-red-400 dark:text-red-600" />
            ) : null}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
