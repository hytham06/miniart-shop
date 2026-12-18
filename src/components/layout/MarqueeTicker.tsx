'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';

export function MarqueeTicker() {
  const { locale, settings } = useApp();
  const text = locale === 'ar' ? settings.marquee_ar : settings.marquee_en;

  const segments = text
    .split('•')
    .map((s) => s.trim())
    .filter(Boolean);

  const items = segments.length > 0 ? segments : [text];

  return (
    <div
      dir="ltr"
      className="fixed bottom-0 left-0 right-0 z-30 overflow-hidden border-t border-black/15 bg-[#121214] text-[11px] font-medium tracking-wide text-[#f7f7f5] dark:border-white/15 dark:bg-[#141417]"
      role="region"
      aria-label="Store announcements"
    >
      <div className="marquee-track flex w-max animate-marquee items-center py-2">
        {[0, 1, 2, 3].map((copyIdx) => (
          <div key={copyIdx} className="flex shrink-0 items-center">
            {items.map((segment, i) => (
              <span
                key={`${copyIdx}-${i}`}
                dir={locale === 'ar' ? 'rtl' : 'ltr'}
                className="inline-flex items-center gap-4 px-6 whitespace-nowrap"
              >
                <span className="h-1 w-1 shrink-0 bg-neutral-400" />
                <span>{segment}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
