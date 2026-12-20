'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Search, ShoppingBag } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  formatJod,
  isProductSoldOut,
  PRODUCT_CATEGORIES,
} from '@/lib/constants';
import { ArtworkLightbox } from '@/components/gallery/ArtworkLightbox';
import type { Locale, Product, ProductCategory } from '@/types';

interface CatalogProductCardProps {
  product: Product;
  idx: number;
  locale: Locale;
  addToCartLabel: string;
  madeToOrderLabel: string;
  onOpen: (idx: number) => void;
  onAdd: (product: Product) => void;
}

const CatalogProductCard = React.memo(function CatalogProductCard({
  product,
  idx,
  locale,
  addToCartLabel,
  madeToOrderLabel,
  onOpen,
  onAdd,
}: CatalogProductCardProps) {
  const isSoldOut = isProductSoldOut(product);
  const isInStock = !isSoldOut;
  const isLastPiece = isInStock && product.stock_count === 1;
  const title = locale === 'ar' ? product.title_ar : product.title_en;
  const isPng =
    product.image_url.split('?')[0].toLowerCase().endsWith('.png') ||
    product.image_url.startsWith('data:image/png');

  return (
    <article className="gpu-card group flex flex-col">
      <div
        onClick={() => onOpen(idx)}
        className={`relative aspect-square cursor-pointer overflow-hidden rounded-sm border border-[#686E4E]/15 dark:border-[#D9A7B0]/15 ${
          isPng ? 'bg-[#F5F1EB] dark:bg-[#1E211A]' : 'bg-[#F5F1EB] dark:bg-[#1E211A]'
        }`}
      >
        <Image
          src={product.image_url}
          alt={title}
          fill
          loading="lazy"
          decoding="async"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className={`opacity-100 transition-transform duration-500 will-change-transform group-hover:scale-[1.03] ${
            isPng
              ? 'object-contain p-4 drop-shadow-[0_12px_18px_rgba(59,64,43,0.16)] dark:drop-shadow-[0_16px_24px_rgba(0,0,0,0.7)]'
              : 'object-cover'
          }`}
        />

        {isInStock && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAdd(product);
            }}
            className="absolute inset-x-3 bottom-3 flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm bg-[#686E4E] py-2.5 text-xs font-bold text-[#F5F1EB] opacity-0 transition-opacity duration-200 will-change-[opacity] hover:opacity-95 group-hover:opacity-100 dark:bg-[#8D9473] dark:text-[#161813]"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{addToCartLabel}</span>
          </button>
        )}
      </div>

      {/* Minimal Caption Row + Smart Readiness / Stock Line */}
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpen(idx)}
          className="text-start text-sm font-bold text-[#3B402B] transition-opacity hover:opacity-75 dark:text-[#F5F1EB]"
        >
          {title}
        </button>
        <span className="shrink-0 text-sm font-bold tabular-nums text-[#686E4E] dark:text-[#D9A7B0]">
          {formatJod(product.price_jod, locale)}
        </span>
      </div>

      <div className="mt-1 text-[11px] font-medium">
        {!isInStock ? (
          <Link
            href={`/custom?ref=${encodeURIComponent(title)}`}
            className="text-[#8D9473] underline hover:text-[#686E4E] dark:text-[#D9A7B0]"
          >
            {locale === 'ar' ? 'سولد اوت — يمكن طلبها مجدداً' : 'Sold Out — Order Custom'}
          </Link>
        ) : isLastPiece ? (
          <span className="font-bold text-[#686E4E] dark:text-[#D9A7B0]">
            {locale === 'ar' ? 'آخر قطعة' : 'Last Piece'}
          </span>
        ) : product.ready_status === 'ready_now' ? (
          <span className="text-[#8D9473] dark:text-[#B6BCA1]">
            {locale === 'ar' ? 'تسليم فوري' : 'Ready to Ship'}
          </span>
        ) : (
          <span className="text-[#8D9473] dark:text-[#B6BCA1]">{madeToOrderLabel}</span>
        )}
      </div>
    </article>
  );
});

interface CatalogGridProps {
  initialCategory?: 'all' | ProductCategory;
  initialProductSlug?: string;
  compact?: boolean;
  limit?: number;
}

export const CatalogGrid = React.memo(function CatalogGrid({
  initialCategory = 'all',
  initialProductSlug,
  compact = false,
  limit,
}: CatalogGridProps) {
  const { locale, t, products, loadingProducts, addToCart } = useApp();
  const [category, setCategory] = useState<'all' | ProductCategory>(initialCategory);
  const [search, setSearch] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number>(60);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const handleOpenLightbox = useCallback((idx: number) => setLightboxIdx(idx), []);
  const handleCloseLightbox = useCallback(() => setLightboxIdx(null), []);
  const handleNavigateLightbox = useCallback((nextIdx: number) => setLightboxIdx(nextIdx), []);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (category === 'sold_out') {
        if (!isProductSoldOut(p)) return false;
      } else if (category !== 'all') {
        if (p.category !== category) return false;
      }
      if (onlyAvailable && isProductSoldOut(p)) return false;
      if (!compact && p.price_jod > maxPrice) return false;
      if (q) {
        const hay =
          `${p.title_ar} ${p.title_en} ${p.description_ar} ${p.description_en}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price_jod - b.price_jod;
      if (sortBy === 'price-desc') return b.price_jod - a.price_jod;
      if (a.featured_on_rail !== b.featured_on_rail) {
        return a.featured_on_rail ? -1 : 1;
      }
      return (a.rail_order ?? 99) - (b.rail_order ?? 99);
    });

    return limit ? sorted.slice(0, limit) : sorted;
  }, [products, category, onlyAvailable, maxPrice, search, sortBy, compact, limit]);

  // Open deep-linked product directly in Lightbox when `?product=<slug>` is present
  useEffect(() => {
    if (!initialProductSlug || filtered.length === 0) return;
    const idx = filtered.findIndex((p) => p.slug === initialProductSlug);
    if (idx !== -1) {
      setLightboxIdx(idx);
    }
  }, [initialProductSlug, filtered]);

  const resetFilters = () => {
    setCategory('all');
    setSearch('');
    setOnlyAvailable(false);
    setMaxPrice(60);
    setSortBy('featured');
  };

  return (
    <div>
      {!compact && (
        <div className="mb-8 space-y-4 border-y border-black/10 py-4 dark:border-white/10">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-sm">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.catalog.searchPlaceholder}
                className="min-h-[44px] w-full rounded-sm border border-black/12 bg-white py-2.5 pe-3 ps-9 text-xs text-[#121214] placeholder:text-neutral-400 focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#141417] dark:text-white dark:focus:border-white sm:min-h-[36px] sm:py-2"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all' as const, label: t.catalog.allCategories },
                  ...PRODUCT_CATEGORIES.map((c) => ({
                    id: c.id,
                    label: locale === 'ar' ? c.ar : c.en,
                  })),
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`min-h-[44px] rounded-sm border px-3.5 py-2 text-xs font-bold transition-colors sm:min-h-[36px] sm:py-1.5 ${
                    category === tab.id
                      ? 'border-[#686E4E] bg-[#686E4E] text-[#F5F1EB] dark:border-[#8D9473] dark:bg-[#8D9473] dark:text-[#161813]'
                      : 'border-[#686E4E]/20 bg-transparent text-[#686E4E] hover:border-[#D9A7B0] hover:bg-[#D9A7B0]/15 dark:border-[#D9A7B0]/20 dark:text-[#F5F1EB]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(e) => setOnlyAvailable(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#121214] dark:accent-white"
                />
                <span>{t.catalog.onlyAvailable}</span>
              </label>

              <div className="flex items-center gap-2.5">
                <span className="text-neutral-500 dark:text-neutral-400">
                  {t.catalog.maxPrice}:
                </span>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={1}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-24 accent-[#121214] dark:accent-white"
                />
                <span className="min-w-[50px] font-bold tabular-nums">
                  {formatJod(maxPrice, locale)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-neutral-500 tabular-nums">
                {filtered.length} {t.catalog.resultsCount}
              </span>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')
                }
                aria-label="Sort artworks"
                className="rounded-sm border border-black/12 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#121214] focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#141417] dark:text-white"
              >
                <option value="featured">{t.catalog.sortFeatured}</option>
                <option value="price-asc">{t.catalog.sortPriceAsc}</option>
                <option value="price-desc">{t.catalog.sortPriceDesc}</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Clean Editorial Product Grid — Zero stacked badges over images */}
      {loadingProducts && products.length === 0 ? (
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="aspect-square animate-pulse bg-black/[0.06] dark:bg-white/[0.06]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-black/15 bg-white/60 px-6 py-14 text-center dark:border-white/15 dark:bg-white/[0.02]">
          <p className="text-sm font-bold text-[#121214] dark:text-white">
            {t.product.noProducts}
          </p>
          <p className="mt-1.5 text-xs text-neutral-500">
            {locale === 'ar'
              ? 'يمكنك إعادة ضبط الفلاتر أو طلب رسمة مخصصة حسب ذوقك.'
              : 'Reset filters or request a custom hand-painted piece anytime.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] rounded-sm bg-[#121214] px-5 py-2 text-xs font-bold text-white dark:bg-white dark:text-[#121214]"
            >
              {t.product.resetFilters}
            </button>
            <Link
              href="/custom"
              className="inline-flex min-h-[44px] items-center rounded-sm border border-black/15 px-5 py-2 text-xs font-bold text-[#121214] dark:border-white/15 dark:text-white"
            >
              {t.hero.ctaCustom}
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product, idx) => (
            <CatalogProductCard
              key={product.id}
              product={product}
              idx={idx}
              locale={locale}
              addToCartLabel={t.product.addToCart}
              madeToOrderLabel={t.product.madeToOrder}
              onOpen={handleOpenLightbox}
              onAdd={addToCart}
            />
          ))}
        </div>
      )}

      <ArtworkLightbox
        products={filtered}
        activeIndex={lightboxIdx}
        onClose={handleCloseLightbox}
        onNavigate={handleNavigateLightbox}
      />
    </div>
  );
});
