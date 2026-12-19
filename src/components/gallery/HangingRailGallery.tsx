'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpLeft, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatJod } from '@/lib/constants';
import { ArtworkLightbox } from '@/components/gallery/ArtworkLightbox';
import type { Locale, Product, ProductCategory } from '@/types';

type RailFilter = 'all' | ProductCategory;

function isTransparentCutout(url: string): boolean {
  const clean = url.split('?')[0].toLowerCase();
  return clean.endsWith('.png') || clean.startsWith('data:image/png');
}

interface RailArtworkCardProps {
  item: Product;
  idx: number;
  isHovered: boolean;
  isDimmed: boolean;
  restRotateY: number;
  locale: Locale;
  keychainLabel: string;
  paintingLabel: string;
  soldOutLabel: string;
  onHover: (id: string | null) => void;
  onSelect: (idx: number) => void;
}

const RailArtworkCard = React.memo(function RailArtworkCard({
  item,
  idx,
  isHovered,
  isDimmed,
  restRotateY,
  locale,
  keychainLabel,
  paintingLabel,
  soldOutLabel,
  onHover,
  onSelect,
}: RailArtworkCardProps) {
  const isKeychain = item.category === 'keychain';
  const isSoldOut = !item.is_available || item.stock_count <= 0;
  const isPng = isTransparentCutout(item.image_url);
  const wireHeight = isKeychain ? 68 + (idx % 2) * 16 : 38 + (idx % 2) * 18;
  const title = locale === 'ar' ? item.title_ar : item.title_en;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(idx * 0.04, 0.24) }}
      onMouseEnter={() => onHover(item.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(item.id)}
      onBlur={() => onHover(null)}
      className="group relative flex shrink-0 snap-center flex-col items-center"
      style={{ zIndex: isHovered ? 35 : 10 + idx }}
    >
      {/* Minimal S-Hook & Thin Steel Drop Wire */}
      <div className="relative z-20 flex flex-col items-center">
        <div
          className={`h-3.5 w-2.5 rounded-full border-[1.5px] transition-colors duration-200 ${
            isHovered
              ? 'border-[#121214] dark:border-white'
              : 'border-neutral-500 dark:border-neutral-500'
          }`}
        />
        <div
          style={{ height: `${wireHeight}px` }}
          className="w-px bg-neutral-400/80 dark:bg-neutral-600"
        />
        <div
          className={`-mt-px bg-neutral-400 dark:bg-neutral-500 ${
            isKeychain ? 'h-2.5 w-2.5 rounded-full' : 'h-2 w-5'
          }`}
        />
      </div>

      {/* Pure Frameless 3D Artwork — GPU-composited transform & opacity */}
      <motion.button
        type="button"
        onClick={() => onSelect(idx)}
        aria-label={title}
        animate={{
          rotateY: isHovered ? 0 : restRotateY,
          scale: isHovered ? 1.07 : isDimmed ? 0.96 : 1,
          y: isHovered ? -4 : 0,
          opacity: isDimmed ? 0.72 : 1,
        }}
        whileTap={{ scale: 1.01 }}
        transition={{
          type: 'spring',
          stiffness: 280,
          damping: 26,
        }}
        style={{
          transformOrigin: 'top center',
          transformStyle: 'preserve-3d',
          willChange: 'transform, opacity',
          backfaceVisibility: 'hidden',
        }}
        className={`relative -mt-px cursor-pointer overflow-hidden text-start focus:outline-none focus-visible:ring-1 focus-visible:ring-[#121214] ${
          isKeychain
            ? 'h-[205px] w-[172px] rounded-md sm:h-[225px] sm:w-[190px]'
            : 'h-[245px] w-[215px] rounded-[2px] sm:h-[275px] sm:w-[242px]'
        } ${
          isPng
            ? 'bg-transparent'
            : 'bg-white shadow-[0_20px_42px_-16px_rgba(0,0,0,0.22)] dark:bg-[#141417] dark:shadow-[0_24px_52px_-14px_rgba(0,0,0,0.82)]'
        }`}
      >
        <Image
          src={item.image_url}
          alt={title}
          fill
          priority={idx < 2}
          loading={idx < 3 ? 'eager' : 'lazy'}
          decoding="async"
          sizes="(max-width: 640px) 220px, 260px"
          className={
            isPng
              ? 'object-contain p-2 drop-shadow-[0_18px_24px_rgba(0,0,0,0.26)] dark:drop-shadow-[0_20px_30px_rgba(0,0,0,0.82)]'
              : 'object-cover'
          }
        />

        {isSoldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <span className="bg-white px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#121214]">
              {soldOutLabel}
            </span>
          </div>
        )}

        {/* Revealed ONLY on Hover */}
        <motion.div
          initial={false}
          animate={{
            opacity: isHovered ? 1 : 0,
            y: isHovered ? 0 : 8,
          }}
          transition={{ duration: 0.16 }}
          style={{ willChange: 'transform, opacity' }}
          className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent p-3.5 pt-10 text-white"
        >
          <div className="text-[10px] font-medium uppercase tracking-wider text-neutral-300">
            {isKeychain ? keychainLabel : paintingLabel}
          </div>
          <div className="mt-0.5 flex items-baseline justify-between gap-2">
            <h3 className="truncate text-sm font-bold">{title}</h3>
            <span className="shrink-0 text-xs font-bold tabular-nums text-white">
              {formatJod(item.price_jod, locale)}
            </span>
          </div>
        </motion.div>
      </motion.button>

      {/* Soft Floor Drop Shadow */}
      <motion.div
        animate={{
          scaleX: isHovered ? 1.12 : 0.78,
          opacity: isHovered ? 0.28 : 0.14,
        }}
        transition={{ duration: 0.2 }}
        style={{ willChange: 'transform, opacity' }}
        className="mt-5 h-2.5 w-32 rounded-full bg-black blur-md"
      />
    </motion.div>
  );
});

export const HangingRailGallery = React.memo(function HangingRailGallery() {
  const { locale, t, products, loadingProducts } = useApp();
  const [railFilter, setRailFilter] = useState<RailFilter>('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const handleHover = useCallback((id: string | null) => setHoveredId(id), []);
  const handleSelect = useCallback((idx: number) => setLightboxIndex(idx), []);
  const handleCloseLightbox = useCallback(() => setLightboxIndex(null), []);
  const handleNavigateLightbox = useCallback((nextIdx: number) => setLightboxIndex(nextIdx), []);

  const railItems = useMemo<Product[]>(() => {
    const featured = products
      .filter((p) => p.featured_on_rail)
      .sort((a, b) => (a.rail_order ?? 0) - (b.rail_order ?? 0));
    const source = featured.length > 0 ? featured : products.slice(0, 6);
    if (railFilter === 'all') return source;
    return source.filter((p) => p.category === railFilter);
  }, [products, railFilter]);

  const scrollRail = (direction: 'prev' | 'next') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = 300;
    const dirMultiplier = locale === 'ar' ? -1 : 1;
    el.scrollBy({ left: (direction === 'next' ? distance : -distance) * dirMultiplier, behavior: 'smooth' });
  };

  const restRotateY = locale === 'ar' ? 22 : -22;
  const ArrowIcon = locale === 'ar' ? ArrowUpLeft : ArrowUpRight;

  return (
    <section className="relative overflow-hidden bg-[#f7f7f5] pb-14 pt-10 dark:bg-[#0d0d0f] sm:pt-14">
      {/* Editorial Minimalist Header — zero floating pill badges */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-black/10 pb-8 dark:border-white/10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-black leading-[1.15] tracking-tight text-[#121214] dark:text-[#f5f5f3] sm:text-4xl lg:text-[42px]">
              {t.hero.title}
            </h1>
            <p className="mt-2.5 text-sm font-medium text-neutral-600 dark:text-neutral-400 sm:text-base">
              {t.hero.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Minimal flat category tabs */}
            <div className="flex items-center gap-1 border border-black/12 bg-white p-0.5 dark:border-white/15 dark:bg-[#141417]">
              {(
                [
                  { id: 'all', label: t.hero.allRail },
                  { id: 'ready_painting', label: t.nav.paintings },
                  { id: 'keychain', label: t.nav.keychains },
                ] as const
              ).map((tab) => {
                const active = railFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRailFilter(tab.id)}
                    className={`min-h-[44px] rounded-sm px-3.5 py-2 text-xs font-bold transition-colors sm:min-h-[34px] sm:px-3 sm:py-1.5 ${
                      active
                        ? 'bg-[#121214] text-white dark:bg-white dark:text-[#121214]'
                        : 'text-neutral-600 hover:text-[#121214] dark:text-neutral-400 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Link
              href="/custom"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-sm bg-[#121214] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#121214] sm:min-h-[36px] sm:py-2"
            >
              <span>{t.hero.ctaCustom}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MINIMALIST 3D METALLIC HANGING RAIL                                   */}
      {/* ===================================================================== */}
      <div className="relative mt-10 sm:mt-14">
        {/* Thin Horizontal Metallic Rod */}
        <div className="pointer-events-none absolute inset-x-0 top-[20px] z-20 flex items-center">
          <div className="h-5 w-2 shrink-0 bg-neutral-400 dark:bg-neutral-700" />
          <div className="gallery-metallic-rail h-[6px] flex-1" />
          <div className="h-5 w-2 shrink-0 bg-neutral-400 dark:bg-neutral-700" />
        </div>

        {/* Thin Architectural Ceiling Wires */}
        <div className="pointer-events-none absolute left-[10%] top-0 z-10 h-[22px] w-px bg-neutral-400/70 dark:bg-neutral-700" />
        <div className="pointer-events-none absolute right-[10%] top-0 z-10 h-[22px] w-px bg-neutral-400/70 dark:bg-neutral-700" />

        {/* Subtle Desktop Scroll Arrows */}
        {railItems.length > 4 && (
          <>
            <button
              type="button"
              onClick={() => scrollRail('prev')}
              aria-label="Scroll rail left"
              className="absolute start-3 top-[52%] z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-sm border border-black/15 bg-white/90 text-[#121214] backdrop-blur-sm transition-colors hover:bg-[#121214] hover:text-white dark:border-white/15 dark:bg-[#141417]/90 dark:text-white dark:hover:bg-white dark:hover:text-[#121214] lg:flex"
            >
              {locale === 'ar' ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollRail('next')}
              aria-label="Scroll rail right"
              className="absolute end-3 top-[52%] z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-sm border border-black/15 bg-white/90 text-[#121214] backdrop-blur-sm transition-colors hover:bg-[#121214] hover:text-white dark:border-white/15 dark:bg-[#141417]/90 dark:text-white dark:hover:bg-white dark:hover:text-[#121214] lg:flex"
            >
              {locale === 'ar' ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          </>
        )}

        {/* Hanging Items Track — smooth horizontal touch swipe on mobile */}
        <div
          ref={scrollRef}
          className="gallery-stage no-scrollbar smooth-scroll-x relative flex touch-pan-x snap-x snap-mandatory items-start gap-5 overflow-x-auto px-6 pb-14 pt-[19px] sm:gap-7 sm:px-14 lg:justify-center lg:gap-5 lg:px-16"
        >
          {loadingProducts && products.length === 0 ? (
            Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="flex shrink-0 flex-col items-center pt-12">
                <div className="h-[240px] w-[210px] animate-pulse bg-black/[0.06] dark:bg-white/[0.06]" />
              </div>
            ))
          ) : railItems.length === 0 ? (
            <div className="mx-auto my-14 max-w-sm border border-dashed border-black/15 bg-white/60 px-6 py-10 text-center dark:border-white/15 dark:bg-white/[0.02]">
              <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                {locale === 'ar'
                  ? 'لا توجد قطع في هذا القسم حالياً — يمكنك طلب تصميم مخصص.'
                  : 'No pieces in this category yet — commission a custom piece anytime.'}
              </p>
              <Link
                href="/custom"
                className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-sm bg-[#121214] px-4 py-2 text-xs font-bold text-white dark:bg-white dark:text-[#121214]"
              >
                {t.hero.ctaCustom}
              </Link>
            </div>
          ) : (
            railItems.map((item, idx) => (
              <RailArtworkCard
                key={item.id}
                item={item}
                idx={idx}
                isHovered={hoveredId === item.id}
                isDimmed={hoveredId !== null && hoveredId !== item.id}
                restRotateY={restRotateY}
                locale={locale}
                keychainLabel={t.product.keychain}
                paintingLabel={t.product.painting}
                soldOutLabel={t.product.soldOut}
                onHover={handleHover}
                onSelect={handleSelect}
              />
            ))
          )}
        </div>

        {/* Minimal Footer Caption Line */}
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-[11px] text-neutral-500 dark:text-neutral-400 sm:px-6 lg:px-8">
          <span className="hidden sm:inline">{t.hero.hintDesktop}</span>
          <span className="sm:hidden">{t.hero.hintMobile}</span>
          <div className="flex items-center gap-4">
            <span className="tabular-nums">
              {railItems.length} {t.hero.railCountLabel}
            </span>
            <Link
              href="/catalog"
              className="inline-flex items-center gap-1 font-bold text-[#121214] hover:underline dark:text-white"
            >
              <span>{t.hero.ctaCatalog}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Focus Lightbox Modal */}
      <ArtworkLightbox
        products={railItems}
        activeIndex={lightboxIndex}
        onClose={handleCloseLightbox}
        onNavigate={handleNavigateLightbox}
      />
    </section>
  );
});
