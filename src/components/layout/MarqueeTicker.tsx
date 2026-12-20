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
      className="fixed bottom-0 left-0 right-0 z-30 overflow-hidden border-t border-[#D9A7B0]/35 bg-[#686E4E] text-[11px] font-medium tracking-wide text-[#F5F1EB] dark:border-[#D9A7B0]/25 dark:bg-[#1E211A]"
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
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D9A7B0]" />
                <span>{segment}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
