'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import { HangingRailGallery } from '@/components/gallery/HangingRailGallery';
import { CatalogGrid } from '@/components/catalog/CatalogGrid';
import { GiftBundlesSection } from '@/components/home/GiftBundlesSection';
import { FeedbackBazaarsSection } from '@/components/home/FeedbackBazaarsSection';
import { FaqSection } from '@/components/layout/FaqSection';
import { useApp } from '@/context/AppContext';
import { PRODUCT_CATEGORIES } from '@/lib/constants';

export default function HomePage() {
  const { locale, t } = useApp();
  const ArrowIcon = locale === 'ar' ? ArrowUpLeft : ArrowUpRight;

  const categoryDescriptions: Record<string, { ar: string; en: string }> = {
    canvas: {
      ar: 'لوحات كانفس مرسومة يدوياً بألوان الأكريليك.',
      en: 'Hand-painted acrylic canvas artworks.',
    },
    wood: {
      ar: 'قطع خشبية فنية مرسومة ومجهّزة باليد.',
      en: 'Hand-painted wooden art pieces.',
    },
    keychain: {
      ar: 'ميداليات لطيفة مشغولة يدوياً بتفاصيل مميزة.',
      en: 'Handmade miniature keychains with fine detail.',
    },
    necklace: {
      ar: 'سناسيل فنية يدوية بتصاميم فريدة.',
      en: 'Unique handmade artistic necklaces.',
    },
    sold_out: {
      ar: 'أرشيف القطع المباعة — يمكنك طلب شبيه لها مخصصاً.',
      en: 'Archive of sold-out pieces — commission a similar one.',
    },
  };

  return (
    <div>
      {/* 3D Metallic Hanging Rail Hero ("Special Items") */}
      <HangingRailGallery />

      {/* 5-Category Editorial Index */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {PRODUCT_CATEGORIES.map((cat, idx) => (
            <Link
              key={cat.id}
              href={`/catalog?category=${cat.id}`}
              className="group flex flex-col justify-between rounded-sm border border-[#686E4E]/18 bg-[#FBF9F5] p-5 transition-colors hover:border-[#D9A7B0] hover:bg-[#D9A7B0]/10 dark:border-[#D9A7B0]/15 dark:bg-[#1E211A] dark:hover:border-[#D9A7B0]/40"
            >
              <div>
                <span className="font-mono text-[11px] font-bold text-[#8D9473] dark:text-[#D9A7B0]">
                  0{idx + 1}
                </span>
                <h2 className="mt-2 text-base font-extrabold text-[#686E4E] dark:text-[#F5F1EB]">
                  {locale === 'ar' ? cat.ar : cat.en}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#686E4E]/75 dark:text-[#F5F1EB]/70">
                  {locale === 'ar' ? categoryDescriptions[cat.id].ar : categoryDescriptions[cat.id].en}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#686E4E] group-hover:underline dark:text-[#D9A7B0]">
                <span>{locale === 'ar' ? 'تصفح' : 'View'}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Catalog Preview Grid */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-baseline justify-between gap-4 border-b border-[#686E4E]/20 pb-4 dark:border-[#D9A7B0]/15">
          <h2 className="text-xl font-black tracking-tight text-[#686E4E] dark:text-[#F5F1EB] sm:text-2xl">
            {t.catalog.heading}
          </h2>
          <Link
            href="/catalog"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#686E4E] hover:underline dark:text-[#D9A7B0]"
          >
            <span>{t.hero.ctaCatalog}</span>
            <ArrowIcon className="h-3.5 w-3.5" />
          </Link>
        </div>

        <CatalogGrid compact limit={6} />
      </section>

      {/* Ready-Made Gift Bundles */}
      <GiftBundlesSection />

      {/* Warm Editorial Custom Commission Section */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 rounded-sm border border-[#D9A7B0]/55 bg-[#FBF9F5] p-8 dark:border-[#D9A7B0]/25 dark:bg-[#1E211A] sm:p-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#8D9473] dark:text-[#D9A7B0]">
              {locale === 'ar' ? 'إربد، الأردن — رسم حسب الطلب' : 'IRBID, JORDAN — CUSTOM ORDERS'}
            </span>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-[#686E4E] dark:text-[#F5F1EB] sm:text-3xl">
              {locale === 'ar'
                ? 'تريد لوحة أو ميدالية بفكرة معينة؟'
                : 'Want a custom painting or keychain?'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#686E4E]/80 dark:text-[#F5F1EB]/75">
              {locale === 'ar'
                ? 'اختر نوع الرسم وأرفق صورة مرجعية إذا وجدت — تسليم مجاني داخل جامعة اليرموك أو توصيل بـ 2.5 د.أ لكل الأردن.'
                : 'Pick your artwork style and attach a reference image — free Yarmouk University pickup or 2.5 JOD delivery across Jordan.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/custom"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-sm bg-[#686E4E] px-6 py-3 text-xs font-bold text-[#F5F1EB] transition-opacity hover:opacity-90 dark:bg-[#8D9473] dark:text-[#161813]"
            >
              <span>{t.hero.ctaCustom}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/track"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-sm border border-[#686E4E]/30 px-6 py-3 text-xs font-bold text-[#686E4E] transition-colors hover:border-[#686E4E] hover:bg-[#D9A7B0]/15 dark:border-[#D9A7B0]/30 dark:text-[#F5F1EB]"
            >
              <span>{t.nav.track}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Customer Feedback & Bazaars */}
      <FeedbackBazaarsSection />

      {/* Collapsible FAQ */}
      <FaqSection />
    </div>
  );
}
