'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CatalogGrid } from '@/components/catalog/CatalogGrid';
import { useApp } from '@/context/AppContext';
import { getCategoryLabel } from '@/lib/constants';
import type { ProductCategory } from '@/types';

const VALID_CATEGORIES = new Set<ProductCategory>([
  'canvas',
  'wood',
  'keychain',
  'necklace',
  'sold_out',
]);

function CatalogContent() {
  const { locale, t } = useApp();
  const searchParams = useSearchParams();
  const rawCategory = searchParams.get('category');
  const productSlug = searchParams.get('product') || undefined;
  const normalizedCategory =
    rawCategory === 'ready_painting' || rawCategory === 'painting' ? 'canvas' : rawCategory;
  const initialCategory: 'all' | ProductCategory =
    normalizedCategory && VALID_CATEGORIES.has(normalizedCategory as ProductCategory)
      ? (normalizedCategory as ProductCategory)
      : 'all';

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-black tracking-tight text-[#686E4E] dark:text-[#F5F1EB]">
          {initialCategory === 'all'
            ? t.catalog.heading
            : getCategoryLabel(initialCategory, locale)}
        </h1>
        <p className="mt-1.5 text-sm text-[#686E4E]/80 dark:text-[#F5F1EB]/75">
          {t.catalog.subheading}
        </p>
      </div>

      <CatalogGrid initialCategory={initialCategory} initialProductSlug={productSlug} />
    </div>
  );
}

export default function CatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-8 w-44 animate-pulse bg-black/10 dark:bg-white/10" />
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse bg-black/10 dark:bg-white/10" />
            ))}
          </div>
        </div>
      }
    >
      <CatalogContent />
    </Suspense>
  );
}
