'use client';

import React from 'react';
import Image from 'next/image';
import { Instagram } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function FeedbackBazaarsSection() {
  const { locale, feedbackItems, settings } = useApp();

  if (feedbackItems.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 border-b border-black/10 pb-4 dark:border-white/10">
        <div>
          <h2 className="text-xl font-black tracking-tight text-[#121214] dark:text-white sm:text-2xl">
            {locale === 'ar' ? 'آراء العملاء والبازارات' : 'Customer Feedback & Bazaars'}
          </h2>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            {locale === 'ar'
              ? 'لقطات من طلبات عملائنا ومشاركاتنا في بازارات جامعة اليرموك وإربد.'
              : 'Highlights from customer orders and our Yarmouk University & Irbid bazaars.'}
          </p>
        </div>

        <a
          href={`https://instagram.com/${settings.instagram_handle}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#121214] hover:underline dark:text-white"
        >
          <Instagram className="h-3.5 w-3.5" />
          <span>@{settings.instagram_handle}</span>
        </a>
      </div>

      <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
        {feedbackItems.map((item) => (
          <figure
            key={item.id}
            className="w-[260px] shrink-0 snap-start border border-black/10 bg-white dark:border-white/10 dark:bg-[#141417] lg:w-auto"
          >
            <div className="relative aspect-square overflow-hidden bg-neutral-100 dark:bg-neutral-900">
              <Image
                src={item.image_url}
                alt={locale === 'ar' ? item.caption_ar : item.caption_en}
                fill
                sizes="(max-width: 1024px) 260px, 25vw"
                className="object-cover"
              />
            </div>
            <figcaption className="p-3.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                {item.kind === 'bazaar'
                  ? locale === 'ar'
                    ? 'بازار'
                    : 'Bazaar'
                  : locale === 'ar'
                    ? 'رأي عميل'
                    : 'Feedback'}
              </span>
              <p className="mt-1 text-xs leading-relaxed text-[#121214] dark:text-neutral-200">
                {locale === 'ar' ? item.caption_ar : item.caption_en}
              </p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
