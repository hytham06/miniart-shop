'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import { Gift, ImagePlus, Loader2, Plus, Tag, Trash2, UploadCloud } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatJod } from '@/lib/constants';
import {
  createFeedbackItem,
  createPromoCode,
  deleteFeedbackItem,
  deleteGiftBundle,
  deletePromoCode,
  togglePromoCode,
  uploadImageToStorage,
  upsertGiftBundle,
} from '@/lib/store-service';
import type { FeedbackItem, GiftBundle, PromoCode } from '@/types';

interface StorefrontToolsManagerProps {
  promos: PromoCode[];
  bundles: GiftBundle[];
  feedbackItems: FeedbackItem[];
  onRefresh: () => Promise<void>;
}

type SubTab = 'promos' | 'bundles' | 'feedback';

export function StorefrontToolsManager({
  promos,
  bundles,
  feedbackItems,
  onRefresh,
}: StorefrontToolsManagerProps) {
  const { locale, showToast } = useApp();
  const [subTab, setSubTab] = useState<SubTab>('promos');

  // Promo form
  const [promoCode, setPromoCode] = useState('');
  const [promoPct, setPromoPct] = useState('10');
  const [savingPromo, setSavingPromo] = useState(false);

  // Bundle form
  const [bundleTitleAr, setBundleTitleAr] = useState('');
  const [bundleTitleEn, setBundleTitleEn] = useState('');
  const [bundleItemsAr, setBundleItemsAr] = useState('');
  const [bundleDescAr, setBundleDescAr] = useState('');
  const [bundleOrigPrice, setBundleOrigPrice] = useState('20');
  const [bundlePrice, setBundlePrice] = useState('16');
  const [bundleImageUrl, setBundleImageUrl] = useState('/images/products/painting-coffee-cat.jpg');
  const [uploadingBundleImg, setUploadingBundleImg] = useState(false);
  const [savingBundle, setSavingBundle] = useState(false);
  const bundleFileRef = useRef<HTMLInputElement | null>(null);

  // Feedback form
  const [fbCaptionAr, setFbCaptionAr] = useState('');
  const [fbCaptionEn, setFbCaptionEn] = useState('');
  const [fbKind, setFbKind] = useState<'feedback' | 'bazaar'>('feedback');
  const [fbImageUrl, setFbImageUrl] = useState('');
  const [uploadingFbImg, setUploadingFbImg] = useState(false);
  const [savingFb, setSavingFb] = useState(false);
  const fbFileRef = useRef<HTMLInputElement | null>(null);

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setSavingPromo(true);
    try {
      await createPromoCode({ code: promoCode, discount_percent: Number(promoPct) || 10 });
      setPromoCode('');
      setPromoPct('10');
      await onRefresh();
      showToast(locale === 'ar' ? 'تم إنشاء كود الخصم' : 'Promo code created', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed', 'error');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleBundleImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadingBundleImg(true);
    try {
      const { url } = await uploadImageToStorage(file, 'products');
      setBundleImageUrl(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingBundleImg(false);
    }
  };

  const handleCreateBundle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundleTitleAr.trim() || !bundleImageUrl.trim()) return;
    setSavingBundle(true);
    try {
      await upsertGiftBundle({
        title_ar: bundleTitleAr,
        title_en: bundleTitleEn || bundleTitleAr,
        items_summary_ar: bundleItemsAr || bundleTitleAr,
        items_summary_en: bundleItemsAr || bundleTitleEn || bundleTitleAr,
        description_ar: bundleDescAr,
        description_en: bundleDescAr,
        image_url: bundleImageUrl,
        original_price_jod: Number(bundleOrigPrice) || 0,
        bundle_price_jod: Number(bundlePrice) || 0,
        is_active: true,
      });
      setBundleTitleAr('');
      setBundleTitleEn('');
      setBundleItemsAr('');
      setBundleDescAr('');
      await onRefresh();
      showToast(locale === 'ar' ? 'تمت إضافة الباقة' : 'Bundle added', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed', 'error');
    } finally {
      setSavingBundle(false);
    }
  };

  const handleFeedbackImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadingFbImg(true);
    try {
      const { url } = await uploadImageToStorage(file, 'feedback');
      setFbImageUrl(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingFbImg(false);
    }
  };

  const handleCreateFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbImageUrl.trim()) {
      showToast(locale === 'ar' ? 'يرجى رفع صورة أولاً' : 'Please upload an image first', 'error');
      return;
    }
    setSavingFb(true);
    try {
      await createFeedbackItem({
        image_url: fbImageUrl,
        caption_ar: fbCaptionAr,
        caption_en: fbCaptionEn || fbCaptionAr,
        kind: fbKind,
      });
      setFbImageUrl('');
      setFbCaptionAr('');
      setFbCaptionEn('');
      await onRefresh();
      showToast(locale === 'ar' ? 'تمت إضافة الصورة للمعرض' : 'Added to gallery', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed', 'error');
    } finally {
      setSavingFb(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'promos' as const, icon: Tag, label: locale === 'ar' ? `أكواد الخصم (${promos.length})` : `Promo Codes (${promos.length})` },
            { id: 'bundles' as const, icon: Gift, label: locale === 'ar' ? `باقات الهدايا (${bundles.length})` : `Gift Bundles (${bundles.length})` },
            { id: 'feedback' as const, icon: ImagePlus, label: locale === 'ar' ? `آراء العملاء والبازارات (${feedbackItems.length})` : `Feedback & Bazaars (${feedbackItems.length})` },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-sm border px-3.5 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                  : 'border-black/15 bg-white text-neutral-600 hover:border-[#121214] dark:border-white/15 dark:bg-[#141417] dark:text-neutral-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. PROMO CODES */}
      {subTab === 'promos' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreatePromo}
            className="flex flex-wrap items-end gap-3 border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]"
          >
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-xs font-bold">
                {locale === 'ar' ? 'كود الخصم' : 'Promo Code'}
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="YU10"
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 font-mono text-xs uppercase dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>

            <div className="w-32">
              <label className="mb-1 block text-xs font-bold">
                {locale === 'ar' ? 'نسبة الخصم (%)' : 'Discount (%)'}
              </label>
              <input
                type="number"
                min="1"
                max="90"
                required
                value={promoPct}
                onChange={(e) => setPromoPct(e.target.value)}
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs tabular-nums dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>

            <button
              type="submit"
              disabled={savingPromo}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#121214] px-5 py-2 text-xs font-bold text-white disabled:opacity-60 dark:bg-white dark:text-[#121214]"
            >
              {savingPromo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{locale === 'ar' ? 'إضافة الكود' : 'Add Code'}</span>
            </button>
          </form>

          <div className="divide-y divide-black/10 border border-black/12 bg-white dark:divide-white/10 dark:border-white/12 dark:bg-[#141417]">
            {promos.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-black">{p.code}</span>
                  <span className="border border-black/12 px-2 py-0.5 font-bold tabular-nums dark:border-white/15">
                    -{p.discount_percent}%
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await togglePromoCode(p.id, !p.is_active);
                      await onRefresh();
                    }}
                    className={`rounded-sm border px-3 py-1 text-[11px] font-bold ${
                      p.is_active
                        ? 'border-emerald-700/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
                        : 'border-black/15 text-neutral-500 dark:border-white/15'
                    }`}
                  >
                    {p.is_active
                      ? locale === 'ar'
                        ? 'فعّال'
                        : 'Active'
                      : locale === 'ar'
                        ? 'معطّل'
                        : 'Inactive'}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await deletePromoCode(p.id);
                      await onRefresh();
                    }}
                    aria-label="Delete promo"
                    className="flex h-7 w-7 items-center justify-center rounded-sm border border-red-500/25 text-red-600 hover:bg-red-600 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. GIFT BUNDLES */}
      {subTab === 'bundles' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateBundle}
            className="space-y-4 border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]"
          >
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              {locale === 'ar' ? 'إضافة باقة هدية جديدة' : 'Add Gift Bundle'}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={bundleTitleAr}
                onChange={(e) => setBundleTitleAr(e.target.value)}
                placeholder="اسم الباقة (عربي) — مثال: باقة التخرج *"
                className="rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
              <input
                type="text"
                dir="ltr"
                value={bundleTitleEn}
                onChange={(e) => setBundleTitleEn(e.target.value)}
                placeholder="Bundle Title (EN)"
                className="rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
              <input
                type="text"
                value={bundleItemsAr}
                onChange={(e) => setBundleItemsAr(e.target.value)}
                placeholder="محتويات الباقة (مثال: لوحة 15×15 + ميدالية)"
                className="rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
              <input
                type="text"
                value={bundleDescAr}
                onChange={(e) => setBundleDescAr(e.target.value)}
                placeholder="وصف قصير للباقة"
                className="rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-bold">
                  {locale === 'ar' ? 'السعر الأصلي (د.أ)' : 'Original (JOD)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={bundleOrigPrice}
                  onChange={(e) => setBundleOrigPrice(e.target.value)}
                  className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs tabular-nums dark:border-white/15 dark:bg-[#0d0d0f]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold">
                  {locale === 'ar' ? 'سعر الباقة (د.أ)' : 'Bundle Price (JOD)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={bundlePrice}
                  onChange={(e) => setBundlePrice(e.target.value)}
                  className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs tabular-nums dark:border-white/15 dark:bg-[#0d0d0f]"
                />
              </div>
              <div className="col-span-2 flex items-end gap-2">
                <input
                  ref={bundleFileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleBundleImage(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bundleFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-black/15 px-3 py-2 text-xs font-bold dark:border-white/15"
                >
                  {uploadingBundleImg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
                  <span>{locale === 'ar' ? 'رفع صورة' : 'Upload Image'}</span>
                </button>
                <button
                  type="submit"
                  disabled={savingBundle}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm bg-[#121214] px-4 py-2 text-xs font-bold text-white dark:bg-white dark:text-[#121214]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{locale === 'ar' ? 'حفظ الباقة' : 'Save Bundle'}</span>
                </button>
              </div>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {bundles.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-4 border border-black/12 bg-white p-4 dark:border-white/12 dark:bg-[#141417]"
              >
                <div className="relative h-16 w-16 shrink-0 overflow-hidden bg-neutral-100">
                  <Image src={b.image_url} alt={b.title_ar} fill sizes="64px" className="object-cover" />
                </div>
                <div className="flex-1 text-xs">
                  <div className="font-bold">{locale === 'ar' ? b.title_ar : b.title_en}</div>
                  <div className="text-[11px] text-neutral-500">
                    {formatJod(b.bundle_price_jod, locale)}{' '}
                    <span className="line-through opacity-60">
                      {formatJod(b.original_price_jod, locale)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertGiftBundle({ ...b, is_active: !b.is_active });
                      await onRefresh();
                    }}
                    className={`rounded-sm border px-2.5 py-1 text-[11px] font-bold ${
                      b.is_active
                        ? 'border-emerald-700/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
                        : 'border-black/15 text-neutral-500'
                    }`}
                  >
                    {b.is_active ? (locale === 'ar' ? 'معروضة' : 'Active') : locale === 'ar' ? 'مخفية' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteGiftBundle(b.id);
                      await onRefresh();
                    }}
                    aria-label="Delete bundle"
                    className="flex h-7 w-7 items-center justify-center rounded-sm border border-red-500/25 text-red-600 hover:bg-red-600 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. CUSTOMER FEEDBACK & BAZAARS */}
      {subTab === 'feedback' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateFeedback}
            className="space-y-4 border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]"
          >
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              {locale === 'ar' ? 'رفع صورة رأي عميل أو بازار' : 'Upload Customer Feedback / Bazaar Photo'}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={fbCaptionAr}
                onChange={(e) => setFbCaptionAr(e.target.value)}
                placeholder="التعليق / الوصف (عربي)"
                className="rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
              <input
                type="text"
                dir="ltr"
                value={fbCaptionEn}
                onChange={(e) => setFbCaptionEn(e.target.value)}
                placeholder="Caption (EN - optional)"
                className="rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
              <select
                value={fbKind}
                onChange={(e) => setFbKind(e.target.value as 'feedback' | 'bazaar')}
                className="rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              >
                <option value="feedback">{locale === 'ar' ? 'رأي عميل' : 'Customer Feedback'}</option>
                <option value="bazaar">{locale === 'ar' ? 'بازار' : 'Bazaar Highlight'}</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fbFileRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleFeedbackImage(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fbFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-sm border border-black/15 px-4 py-2 text-xs font-bold dark:border-white/15"
              >
                {uploadingFbImg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
                <span>{locale === 'ar' ? 'اختيار صورة' : 'Choose Image'}</span>
              </button>

              {fbImageUrl && (
                <div className="relative h-10 w-10 overflow-hidden border border-black/15">
                  <Image src={fbImageUrl} alt="Preview" fill sizes="40px" className="object-cover" />
                </div>
              )}

              <button
                type="submit"
                disabled={savingFb || !fbImageUrl}
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#121214] px-5 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-[#121214]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? 'نشر في المعرض' : 'Publish'}</span>
              </button>
            </div>
          </form>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {feedbackItems.map((item) => (
              <div
                key={item.id}
                className="relative border border-black/12 bg-white dark:border-white/12 dark:bg-[#141417]"
              >
                <div className="relative aspect-square overflow-hidden bg-neutral-100">
                  <Image
                    src={item.image_url}
                    alt={item.caption_ar}
                    fill
                    sizes="200px"
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteFeedbackItem(item);
                      await onRefresh();
                    }}
                    aria-label="Delete feedback image"
                    className="absolute end-2 top-2 flex h-7 w-7 items-center justify-center rounded-sm bg-black/75 text-white hover:bg-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="p-3 text-[11px]">
                  <div className="font-bold text-neutral-500">
                    {item.kind === 'bazaar' ? (locale === 'ar' ? 'بازار' : 'Bazaar') : locale === 'ar' ? 'رأي عميل' : 'Feedback'}
                  </div>
                  <p className="mt-0.5 line-clamp-2">{locale === 'ar' ? item.caption_ar : item.caption_en}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
