'use client';

import React from 'react';
import Image from 'next/image';
import { Gift, ShoppingBag } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatJod } from '@/lib/constants';

export function GiftBundlesSection() {
  const { locale, bundles, addBundleToCart } = useApp();
  const activeBundles = bundles.filter((b) => b.is_active);

  if (activeBundles.length === 0) return null;

  return (
    <section
      id="bundles"
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
    >
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 border-b border-black/10 pb-4 dark:border-white/10">
        <div>
          <h2 className="text-xl font-black tracking-tight text-[#121214] dark:text-white sm:text-2xl">
            {locale === 'ar' ? 'باقات الهدايا' : 'Ready-Made Gift Bundles'}
          </h2>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            {locale === 'ar'
              ? 'لوحة + ميدالية متناسقة بسعر أوفر مع تغليف هدية وبطاقة مجاناً.'
              : 'Matching canvas + keychain sets at a bundle price with free gift wrap & card.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-neutral-500">
          <Gift className="h-3.5 w-3.5" />
          <span>{locale === 'ar' ? 'تغليف وبطاقة مجاناً' : 'Free Gift Wrap'}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {activeBundles.map((bundle) => {
          const savings = Math.max(0, bundle.original_price_jod - bundle.bundle_price_jod);
          return (
            <div
              key={bundle.id}
              className="grid grid-cols-1 border border-black/12 bg-white dark:border-white/12 dark:bg-[#141417] sm:grid-cols-12"
            >
              <div className="relative aspect-square bg-neutral-100 dark:bg-neutral-900 sm:col-span-5 sm:aspect-auto">
                <Image
                  src={bundle.image_url}
                  alt={locale === 'ar' ? bundle.title_ar : bundle.title_en}
                  fill
                  sizes="(max-width: 640px) 100vw, 240px"
                  className="object-cover"
                />
              </div>

              <div className="flex flex-col justify-between p-5 sm:col-span-7">
                <div>
                  <div className="text-[11px] font-semibold text-neutral-500">
                    {locale === 'ar' ? bundle.items_summary_ar : bundle.items_summary_en}
                  </div>
                  <h3 className="mt-1 text-base font-black text-[#121214] dark:text-white">
                    {locale === 'ar' ? bundle.title_ar : bundle.title_en}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                    {locale === 'ar' ? bundle.description_ar : bundle.description_en}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-4 dark:border-white/10">
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-black tabular-nums text-[#121214] dark:text-white">
                      {formatJod(bundle.bundle_price_jod, locale)}
                    </span>
                    {bundle.original_price_jod > bundle.bundle_price_jod && (
                      <span className="text-xs tabular-nums text-neutral-400 line-through">
                        {formatJod(bundle.original_price_jod, locale)}
                      </span>
                    )}
                    {savings > 0 && (
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        {locale === 'ar'
                          ? `وفّر ${formatJod(savings, 'ar')}`
                          : `Save ${formatJod(savings, 'en')}`}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => addBundleToCart(bundle)}
                    className="inline-flex items-center gap-1.5 rounded-sm bg-[#121214] px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#121214]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>{locale === 'ar' ? 'أضف الباقة' : 'Add Bundle'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
