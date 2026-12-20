'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Share2, ShoppingBag, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatJod, getCategoryLabel, isProductSoldOut } from '@/lib/constants';
import type { Product, ProductVariant } from '@/types';

interface ArtworkLightboxProps {
  products: Product[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export function ArtworkLightbox({
  products,
  activeIndex,
  onClose,
  onNavigate,
}: ArtworkLightboxProps) {
  const { locale, t, addToCart, setCartOpen, showToast } = useApp();
  const product = activeIndex !== null ? products[activeIndex] ?? null : null;

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(undefined);
  const [justAdded, setJustAdded] = useState(false);
  const [justShared, setJustShared] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants?.[0]);
      setJustAdded(false);
      setJustShared(false);
    }
  }, [product]);

  useEffect(() => {
    if (activeIndex === null || products.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        const delta = locale === 'ar' ? -1 : 1;
        onNavigate((activeIndex + delta + products.length) % products.length);
      } else if (e.key === 'ArrowLeft') {
        const delta = locale === 'ar' ? 1 : -1;
        onNavigate((activeIndex + delta + products.length) % products.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [activeIndex, products.length, locale, onClose, onNavigate]);

  const handleStep = (step: -1 | 1) => {
    if (activeIndex === null || products.length <= 1) return;
    onNavigate((activeIndex + step + products.length) % products.length);
  };

  const finalPrice = product
    ? Number(product.price_jod) + Number(selectedVariant?.price_delta ?? 0)
    : 0;

  const isInStock = Boolean(product && !isProductSoldOut(product));
  const isLastPiece = Boolean(product && isInStock && product.stock_count === 1);

  const handleAdd = () => {
    if (!product || !isInStock) return;
    addToCart(product, selectedVariant);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };

  const handleShare = async () => {
    if (!product) return;
    const shareUrl = `${window.location.origin}/catalog?product=${encodeURIComponent(product.slug)}`;
    const title = locale === 'ar' ? product.title_ar : product.title_en;
    const text =
      locale === 'ar'
        ? `${product.title_ar} — ${formatJod(finalPrice, 'ar')} من ميني آرت (@miniartshop_)`
        : `${product.title_en} — ${formatJod(finalPrice, 'en')} from MiniArt (@miniartshop_)`;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title, text, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setJustShared(true);
      showToast(
        locale === 'ar' ? 'تم نسخ رابط القطعة للمشاركة' : 'Product link copied to share',
        'success'
      );
      window.setTimeout(() => setJustShared(false), 2000);
    } catch {
      // User cancelled native share or clipboard blocked
    }
  };

  const productTitle = product ? (locale === 'ar' ? product.title_ar : product.title_en) : '';

  return (
    <AnimatePresence>
      {product && activeIndex !== null && (
        <motion.div
          key="lightbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-md sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={productTitle}
        >
          {products.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleStep(locale === 'ar' ? 1 : -1);
                }}
                aria-label={t.product.prev}
                className="fixed left-4 top-1/2 z-50 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-sm border border-white/20 bg-black/50 text-white transition-colors hover:bg-black/80 sm:flex"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleStep(locale === 'ar' ? -1 : 1);
                }}
                aria-label={t.product.next}
                className="fixed right-4 top-1/2 z-50 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-sm border border-white/20 bg-black/50 text-white transition-colors hover:bg-black/80 sm:flex"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <motion.div
            key={product.id}
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative grid max-h-[92vh] w-full max-w-4xl grid-cols-1 overflow-y-auto border border-[#686E4E]/20 bg-[#F5F1EB] shadow-2xl dark:border-[#D9A7B0]/20 dark:bg-[#161813] sm:rounded-sm md:grid-cols-12"
          >
            {/* Top-end Controls: Share + Close */}
            <div className="absolute end-4 top-4 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleShare}
                aria-label={locale === 'ar' ? 'مشاركة' : 'Share'}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-black/15 bg-white px-2.5 text-[11px] font-bold text-[#121214] transition-colors hover:bg-[#121214] hover:text-white dark:border-white/15 dark:bg-[#1a1a1f] dark:text-white dark:hover:bg-white dark:hover:text-[#121214]"
              >
                {justShared ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{t.cart.copied}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{locale === 'ar' ? 'مشاركة' : 'Share'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.product.close}
                className="flex h-8 w-8 items-center justify-center rounded-sm border border-black/15 bg-white text-[#121214] transition-colors hover:bg-[#121214] hover:text-white dark:border-white/15 dark:bg-[#1a1a1f] dark:text-white dark:hover:bg-white dark:hover:text-[#121214]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Artwork Panel — True Natural Colors on Warm Cream */}
            <div className="relative flex flex-col items-center justify-center border-b border-[#686E4E]/15 bg-[#F5F1EB] p-6 dark:border-[#D9A7B0]/15 dark:bg-[#1E211A] md:col-span-6 md:border-b-0 md:border-e md:p-10">
              <div className="relative aspect-square w-full max-w-[360px] overflow-hidden bg-transparent">
                <Image
                  src={product.image_url}
                  alt={productTitle}
                  fill
                  sizes="(max-width: 768px) 90vw, 380px"
                  className={
                    product.image_url.split('?')[0].toLowerCase().endsWith('.png') ||
                    product.image_url.startsWith('data:image/png')
                      ? 'opacity-100 object-contain p-4 drop-shadow-[0_14px_24px_rgba(59,64,43,0.2)] dark:drop-shadow-[0_20px_30px_rgba(0,0,0,0.75)]'
                      : 'opacity-100 object-cover'
                  }
                  priority
                />
                {!isInStock && (
                  <div className="absolute end-3 top-3">
                    <span className="rounded-sm bg-[#686E4E] px-3 py-1 text-xs font-bold text-[#F5F1EB] shadow-sm">
                      {locale === 'ar' ? 'سولد اوت — يمكن طلبها مجدداً' : 'Sold Out — Order Custom'}
                    </span>
                  </div>
                )}
              </div>

              {products.length > 1 && (
                <div className="mt-4 flex items-center gap-4 sm:hidden">
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    className="flex h-8 w-8 items-center justify-center rounded-sm border border-black/15 dark:border-white/15"
                    aria-label={t.product.prev}
                  >
                    {locale === 'ar' ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronLeft className="h-4 w-4" />
                    )}
                  </button>
                  <span className="text-xs tabular-nums text-neutral-500">
                    {activeIndex + 1} / {products.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    className="flex h-8 w-8 items-center justify-center rounded-sm border border-black/15 dark:border-white/15"
                    aria-label={t.product.next}
                  >
                    {locale === 'ar' ? (
                      <ChevronLeft className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Product Details */}
            <div className="flex flex-col justify-between p-6 pt-14 md:col-span-6 md:p-8 md:pt-14">
              <div>
                <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-[#8D9473] dark:text-[#D9A7B0]">
                  <span>{getCategoryLabel(product.category, locale)}</span>
                  <span>•</span>
                  <span>
                    {product.ready_status === 'made_to_order'
                      ? t.product.madeToOrder
                      : product.ready_status === 'sold_out'
                        ? t.product.soldOut
                        : t.product.readyNow}
                  </span>
                  <span>•</span>
                  {!isInStock ? (
                    <span className="text-red-600 dark:text-red-400">
                      {locale === 'ar' ? 'نفدت — يمكن طلبها مجدداً' : 'Sold Out — Order Custom'}
                    </span>
                  ) : isLastPiece ? (
                    <span className="font-bold text-amber-700 dark:text-amber-400">
                      {locale === 'ar' ? 'آخر قطعة' : 'Last Piece'}
                    </span>
                  ) : (
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {t.product.available} ({product.stock_count})
                    </span>
                  )}
                </div>

                <h2 className="mt-2 text-2xl font-black tracking-tight text-[#121214] dark:text-white">
                  {productTitle}
                </h2>

                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-xl font-black tabular-nums text-[#121214] dark:text-white">
                    {formatJod(finalPrice, locale)}
                  </span>
                  {product.dimensions && (
                    <span className="text-xs text-neutral-500 dark:text-neutral-400" dir="ltr">
                      {product.dimensions}
                    </span>
                  )}
                </div>

                <p className="mt-4 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                  {locale === 'ar' ? product.description_ar : product.description_en}
                </p>

                {product.variants && product.variants.length > 0 && (
                  <div className="mt-6">
                    <span className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      {t.product.selectVariant}
                    </span>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {product.variants.map((variant) => {
                        const active = selectedVariant?.id === variant.id;
                        const variantPrice =
                          Number(product.price_jod) + Number(variant.price_delta ?? 0);
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() => setSelectedVariant(variant)}
                            className={`flex items-center justify-between rounded-sm border px-3 py-2.5 text-start text-xs font-semibold transition-colors ${
                              active
                                ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                                : 'border-black/12 bg-white text-[#121214] hover:border-[#121214] dark:border-white/15 dark:bg-[#19191d] dark:text-neutral-200 dark:hover:border-white'
                            }`}
                          >
                            <span>{locale === 'ar' ? variant.label_ar : variant.label_en}</span>
                            <span className="tabular-nums opacity-85">
                              {formatJod(variantPrice, locale)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 flex flex-col gap-2 sm:flex-row">
                {isInStock ? (
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="flex flex-1 items-center justify-center gap-2 rounded-sm bg-[#121214] px-5 py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-[#121214]"
                  >
                    {justAdded ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>{t.product.addedToCart}</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4" />
                        <span>
                          {t.product.addToCart} — {formatJod(finalPrice, locale)}
                        </span>
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    href={`/custom?ref=${encodeURIComponent(productTitle)}`}
                    onClick={onClose}
                    className="flex flex-1 items-center justify-center rounded-sm bg-[#121214] px-5 py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-[#121214]"
                  >
                    {locale === 'ar' ? 'نفدت — اطلبها مجدداً حسب الطلب' : 'Sold Out — Re-order Custom'}
                  </Link>
                )}

                {justAdded && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setCartOpen(true);
                    }}
                    className="rounded-sm border border-[#121214] px-4 py-3 text-xs font-bold text-[#121214] dark:border-white dark:text-white"
                  >
                    {t.cart.title}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
