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

export default function HomePage() {
  const { locale, t } = useApp();
  const ArrowIcon = locale === 'ar' ? ArrowUpLeft : ArrowUpRight;

  const categories = [
    {
      num: '01',
      href: '/catalog?category=ready_painting',
      title: t.nav.paintings,
      desc:
        locale === 'ar'
          ? 'لوحات كانفاس مرسومة بالأكريليك وجاهزة للشحن.'
          : 'Hand-painted acrylic canvases ready to ship.',
    },
    {
      num: '02',
      href: '/catalog?category=keychain',
      title: t.nav.keychains,
      desc:
        locale === 'ar'
          ? 'ميداليات صلصال حراري وريزن مشغولة يدوياً.'
          : 'Handmade polymer clay and resin keychains.',
    },
    {
      num: '03',
      href: '/custom',
      title: t.nav.custom,
      desc:
        locale === 'ar'
          ? 'لوحة باسمك أو بشخصية من اختيارك بالمقاس الذي تريده.'
          : 'Your name or chosen character on any canvas size.',
    },
  ];

  return (
    <div>
      {/* 3D Metallic Hanging Rail Hero */}
      <HangingRailGallery />

      {/* Sharp 3-Column Editorial Index */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 border-y border-black/10 dark:border-white/10 md:grid-cols-3 md:divide-x md:divide-black/10 rtl:md:divide-x-reverse dark:md:divide-white/10">
          {categories.map((cat) => (
            <Link
              key={cat.href}
              href={cat.href}
              className="group flex flex-col justify-between border-b border-black/10 py-6 transition-colors last:border-b-0 hover:bg-black/[0.02] dark:border-white/10 dark:hover:bg-white/[0.02] md:border-b-0 md:px-6 first:md:ps-0 last:md:pe-0"
            >
              <div>
                <span className="font-mono text-[11px] text-neutral-400">{cat.num}</span>
                <h2 className="mt-2 text-lg font-extrabold text-[#121214] dark:text-white">
                  {cat.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {cat.desc}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#121214] group-hover:underline dark:text-white">
                <span>{locale === 'ar' ? 'تصفح' : 'View'}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Catalog Preview Grid */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-baseline justify-between gap-4 border-b border-black/10 pb-4 dark:border-white/10">
          <h2 className="text-xl font-black tracking-tight text-[#121214] dark:text-white sm:text-2xl">
            {t.catalog.heading}
          </h2>
          <Link
            href="/catalog"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#121214] hover:underline dark:text-white"
          >
            <span>{t.hero.ctaCatalog}</span>
            <ArrowIcon className="h-3.5 w-3.5" />
          </Link>
        </div>

        <CatalogGrid compact limit={6} />
      </section>

      {/* Ready-Made Gift Bundles */}
      <GiftBundlesSection />

      {/* Flat Monochrome Editorial Custom Commission Section */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border border-black/15 bg-white p-8 dark:border-white/15 dark:bg-[#141417] sm:p-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-500">
              {locale === 'ar' ? 'إربد، الأردن — رسم حسب الطلب' : 'IRBID, JORDAN — CUSTOM ORDERS'}
            </span>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-[#121214] dark:text-white sm:text-3xl">
              {locale === 'ar'
                ? 'تريد لوحة باسم أو فكرة معينة؟'
                : 'Want a painting with a specific name or character?'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              {locale === 'ar'
                ? 'اختر نوع الرسم وأرفق صورة مرجعية إذا وجدت — تسليم مجاني داخل جامعة اليرموك أو توصيل بـ 2 د.أ لكل الأردن.'
                : 'Pick your artwork style and attach a reference image — free Yarmouk University pickup or 2 JOD delivery across Jordan.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/custom"
              className="inline-flex items-center gap-2 rounded-sm bg-[#121214] px-6 py-3 text-xs font-bold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#121214]"
            >
              <span>{t.hero.ctaCustom}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/track"
              className="inline-flex items-center gap-2 rounded-sm border border-black/15 px-6 py-3 text-xs font-bold text-[#121214] transition-colors hover:border-[#121214] dark:border-white/15 dark:text-white dark:hover:border-white"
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
