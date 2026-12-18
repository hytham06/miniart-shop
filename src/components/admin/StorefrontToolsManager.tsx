'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import { Gift, Loader2, Plus, Tag, Trash2, UploadCloud } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatJod } from '@/lib/constants';
import {
  createPromoCode,
  deleteGiftBundle,
  deletePromoCode,
  togglePromoCode,
  uploadImageToStorage,
  upsertGiftBundle,
  validateImageFile,
} from '@/lib/store-service';
import type { GiftBundle, PromoCode } from '@/types';

interface StorefrontToolsManagerProps {
  promos: PromoCode[];
  bundles: GiftBundle[];
  onPromosChange: React.Dispatch<React.SetStateAction<PromoCode[]>>;
  onBundlesChange: React.Dispatch<React.SetStateAction<GiftBundle[]>>;
  onSyncStore: () => Promise<void>;
}

type SubTab = 'promos' | 'bundles';

export function StorefrontToolsManager({
  promos,
  bundles,
  onPromosChange,
  onBundlesChange,
  onSyncStore,
}: StorefrontToolsManagerProps) {
  const { locale, showToast } = useApp();
  const [subTab, setSubTab] = useState<SubTab>('promos');

  // Promo form & per-row busy states
  const [promoCode, setPromoCode] = useState('');
  const [promoPct, setPromoPct] = useState('10');
  const [savingPromo, setSavingPromo] = useState(false);
  const [busyPromoId, setBusyPromoId] = useState<string | null>(null);
  const [deletingPromoId, setDeletingPromoId] = useState<string | null>(null);

  // Bundle form & per-row busy states
  const [bundleTitleAr, setBundleTitleAr] = useState('');
  const [bundleTitleEn, setBundleTitleEn] = useState('');
  const [bundleItemsAr, setBundleItemsAr] = useState('');
  const [bundleDescAr, setBundleDescAr] = useState('');
  const [bundleOrigPrice, setBundleOrigPrice] = useState('20');
  const [bundlePrice, setBundlePrice] = useState('16');
  const [bundleImageUrl, setBundleImageUrl] = useState('/images/products/painting-coffee-cat.jpg');
  const [uploadingBundleImg, setUploadingBundleImg] = useState(false);
  const [savingBundle, setSavingBundle] = useState(false);
  const [busyBundleId, setBusyBundleId] = useState<string | null>(null);
  const [deletingBundleId, setDeletingBundleId] = useState<string | null>(null);
  const bundleFileRef = useRef<HTMLInputElement | null>(null);

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setSavingPromo(true);
    try {
      const created = await createPromoCode({
        code: promoCode,
        discount_percent: Number(promoPct) || 10,
      });
      onPromosChange((prev) => [created, ...prev]);
      setPromoCode('');
      setPromoPct('10');
      showToast(locale === 'ar' ? 'تم إنشاء كود الخصم' : 'Promo code created', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create promo code', 'error');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleTogglePromo = async (p: PromoCode) => {
    if (busyPromoId || deletingPromoId) return;
    const nextActive = !p.is_active;
    setBusyPromoId(p.id);
    try {
      await togglePromoCode(p.id, nextActive);
      onPromosChange((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, is_active: nextActive } : item))
      );
      showToast(
        nextActive
          ? locale === 'ar'
            ? `تم تفعيل الكود ${p.code}`
            : `Activated ${p.code}`
          : locale === 'ar'
            ? `تم تعطيل الكود ${p.code}`
            : `Deactivated ${p.code}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update promo code', 'error');
    } finally {
      setBusyPromoId(null);
    }
  };

  const handleDeletePromo = async (p: PromoCode) => {
    if (deletingPromoId || busyPromoId) return;
    setDeletingPromoId(p.id);
    try {
      await deletePromoCode(p.id);
      onPromosChange((prev) => prev.filter((item) => item.id !== p.id));
      showToast(
        locale === 'ar' ? `تم حذف كود الخصم ${p.code}` : `Deleted promo ${p.code}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete promo code', 'error');
    } finally {
      setDeletingPromoId(null);
    }
  };

  const handleBundleImage = async (file: File | undefined) => {
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      showToast(err, 'error');
      return;
    }
    setUploadingBundleImg(true);
    try {
      const { url } = await uploadImageToStorage(file, 'products');
      setBundleImageUrl(url);
      showToast(locale === 'ar' ? 'تم رفع صورة الباقة' : 'Bundle image uploaded', 'success');
    } catch (uploadErr) {
      showToast(
        uploadErr instanceof Error ? uploadErr.message : 'Upload failed',
        'error'
      );
    } finally {
      setUploadingBundleImg(false);
      if (bundleFileRef.current) bundleFileRef.current.value = '';
    }
  };

  const handleCreateBundle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundleTitleAr.trim() || !bundleImageUrl.trim()) return;
    setSavingBundle(true);
    try {
      const created = await upsertGiftBundle({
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
      onBundlesChange((prev) => [created, ...prev]);
      setBundleTitleAr('');
      setBundleTitleEn('');
      setBundleItemsAr('');
      setBundleDescAr('');
      showToast(locale === 'ar' ? 'تمت إضافة الباقة بنجاح' : 'Gift bundle added', 'success');
      void onSyncStore();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save bundle', 'error');
    } finally {
      setSavingBundle(false);
    }
  };

  const handleToggleBundle = async (b: GiftBundle) => {
    if (busyBundleId || deletingBundleId) return;
    const nextActive = !b.is_active;
    setBusyBundleId(b.id);
    try {
      const updated = await upsertGiftBundle({ ...b, is_active: nextActive });
      onBundlesChange((prev) =>
        prev.map((item) => (item.id === b.id ? updated : item))
      );
      showToast(
        nextActive
          ? locale === 'ar'
            ? 'تم عرض الباقة في المتجر'
            : 'Bundle visible on storefront'
          : locale === 'ar'
            ? 'تم إخفاء الباقة من المتجر'
            : 'Bundle hidden from storefront',
        'success'
      );
      void onSyncStore();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update bundle', 'error');
    } finally {
      setBusyBundleId(null);
    }
  };

  const handleDeleteBundle = async (b: GiftBundle) => {
    if (deletingBundleId || busyBundleId) return;
    setDeletingBundleId(b.id);
    try {
      await deleteGiftBundle(b.id, b.image_url);
      onBundlesChange((prev) => prev.filter((item) => item.id !== b.id));
      showToast(locale === 'ar' ? 'تم حذف الباقة بنجاح' : 'Gift bundle deleted', 'success');
      void onSyncStore();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete bundle', 'error');
    } finally {
      setDeletingBundleId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            {
              id: 'promos' as const,
              icon: Tag,
              label:
                locale === 'ar'
                  ? `أكواد الخصم (${promos.length})`
                  : `Promo Codes (${promos.length})`,
            },
            {
              id: 'bundles' as const,
              icon: Gift,
              label:
                locale === 'ar'
                  ? `باقات الهدايا (${bundles.length})`
                  : `Gift Bundles (${bundles.length})`,
            },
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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm bg-[#121214] px-5 py-2 text-xs font-bold text-white disabled:opacity-60 dark:bg-white dark:text-[#121214]"
            >
              {savingPromo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{locale === 'ar' ? 'إضافة الكود' : 'Add Code'}</span>
            </button>
          </form>

          {promos.length === 0 ? (
            <div className="border border-dashed border-black/15 bg-white/60 py-10 text-center text-xs text-neutral-500 dark:border-white/15 dark:bg-[#141417]/60">
              {locale === 'ar'
                ? 'لا توجد أكواد خصم حالياً — أضف أول كود من النموذج أعلاه.'
                : 'No promo codes yet — create your first code above.'}
            </div>
          ) : (
            <div className="divide-y divide-black/10 border border-black/12 bg-white dark:divide-white/10 dark:border-white/12 dark:bg-[#141417]">
              {promos.map((p) => {
                const isToggling = busyPromoId === p.id;
                const isDeleting = deletingPromoId === p.id;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-black">{p.code}</span>
                      <span className="border border-black/12 px-2 py-0.5 font-bold tabular-nums dark:border-white/15">
                        -{p.discount_percent}%
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isToggling || isDeleting}
                        onClick={() => handleTogglePromo(p)}
                        className={`inline-flex min-w-[68px] items-center justify-center rounded-sm border px-3 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                          p.is_active
                            ? 'border-emerald-700/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
                            : 'border-black/15 text-neutral-500 dark:border-white/15'
                        }`}
                      >
                        {isToggling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : p.is_active ? (
                          locale === 'ar' ? (
                            'فعّال'
                          ) : (
                            'Active'
                          )
                        ) : locale === 'ar' ? (
                          'معطّل'
                        ) : (
                          'Inactive'
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isDeleting || isToggling}
                        onClick={() => handleDeletePromo(p)}
                        aria-label={locale === 'ar' ? 'حذف الكود' : 'Delete promo'}
                        className="flex h-8 w-8 items-center justify-center rounded-sm border border-red-500/25 text-red-600 transition-colors hover:bg-red-600 hover:text-white disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
                placeholder="محتويات الباقة (مثال: لوحة + ميدالية متناسقة)"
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
                  disabled={uploadingBundleImg || savingBundle}
                  onClick={() => bundleFileRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-black/15 px-3 py-2 text-xs font-bold disabled:opacity-50 dark:border-white/15"
                >
                  {uploadingBundleImg ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  <span>{locale === 'ar' ? 'رفع صورة' : 'Upload Image'}</span>
                </button>
                <button
                  type="submit"
                  disabled={savingBundle || uploadingBundleImg}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-sm bg-[#121214] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-[#121214]"
                >
                  {savingBundle ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>{locale === 'ar' ? 'حفظ الباقة' : 'Save Bundle'}</span>
                </button>
              </div>
            </div>
          </form>

          {bundles.length === 0 ? (
            <div className="border border-dashed border-black/15 bg-white/60 py-10 text-center text-xs text-neutral-500 dark:border-white/15 dark:bg-[#141417]/60">
              {locale === 'ar'
                ? 'لا توجد باقات هدايا مضافة حالياً — القسم مخفي من الصفحة الرئيسية حتى تضيف باقة.'
                : 'No gift bundles yet — the section stays hidden on the storefront until you add one.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {bundles.map((b) => {
                const isToggling = busyBundleId === b.id;
                const isDeleting = deletingBundleId === b.id;
                return (
                  <div
                    key={b.id}
                    className="flex items-center gap-4 border border-black/12 bg-white p-4 dark:border-white/12 dark:bg-[#141417]"
                  >
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden bg-neutral-100 dark:bg-neutral-900">
                      <Image
                        src={b.image_url}
                        alt={b.title_ar}
                        fill
                        loading="lazy"
                        decoding="async"
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="truncate font-bold">
                        {locale === 'ar' ? b.title_ar : b.title_en}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {formatJod(b.bundle_price_jod, locale)}{' '}
                        {b.original_price_jod > b.bundle_price_jod && (
                          <span className="line-through opacity-60">
                            {formatJod(b.original_price_jod, locale)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isToggling || isDeleting}
                        onClick={() => handleToggleBundle(b)}
                        className={`inline-flex min-w-[64px] items-center justify-center rounded-sm border px-2.5 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                          b.is_active
                            ? 'border-emerald-700/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
                            : 'border-black/15 text-neutral-500 dark:border-white/15'
                        }`}
                      >
                        {isToggling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : b.is_active ? (
                          locale === 'ar' ? (
                            'معروضة'
                          ) : (
                            'Active'
                          )
                        ) : locale === 'ar' ? (
                          'مخفية'
                        ) : (
                          'Hidden'
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting || isToggling}
                        onClick={() => handleDeleteBundle(b)}
                        aria-label={locale === 'ar' ? 'حذف الباقة' : 'Delete bundle'}
                        className="flex h-8 w-8 items-center justify-center rounded-sm border border-red-500/25 text-red-600 transition-colors hover:bg-red-600 hover:text-white disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
