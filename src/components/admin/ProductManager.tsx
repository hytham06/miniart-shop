'use client';

import React, { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  AlertTriangle,
  Edit3,
  Eraser,
  ImagePlus,
  KeyRound,
  Loader2,
  Palette,
  Plus,
  Scissors,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  formatJod,
  getCategoryLabel,
  isProductSoldOut,
  PRODUCT_CATEGORIES,
} from '@/lib/constants';
import { protectCutoutBlob, trimTransparentBlob } from '@/lib/image-editor-utils';
import {
  deleteProduct,
  isSupabaseConfigured,
  uploadImageToStorage,
  upsertProduct,
  validateImageFile,
} from '@/lib/store-service';
import { productFormSchema } from '@/lib/validators';
import type { Product, ProductCategory, ProductVariant, ReadyStatus } from '@/types';
import { ProductImageEditorModal, type RemovalMode } from './ProductImageEditorModal';

function categoryToRemovalMode(cat: ProductCategory): RemovalMode {
  if (cat === 'wood' || cat === 'keychain' || cat === 'necklace') return cat;
  return 'canvas';
}

const REMOVAL_MODE_OPTIONS: Array<{
  id: RemovalMode;
  ar: string;
  en: string;
  padding: number;
  hintAr: string;
  hintEn: string;
}> = [
  {
    id: 'canvas',
    ar: 'لوحات كانفس',
    en: 'Canvas',
    padding: 0.05,
    hintAr: 'يحافظ على اللوحة مع إطارها الخارجي ويزيل الخلفية خلفها فقط.',
    hintEn: 'Keeps painting artwork and outer canvas frame intact; removes wall/background.',
  },
  {
    id: 'wood',
    ar: 'خشب',
    en: 'Wood',
    padding: 0.06,
    hintAr: 'يحافظ على حواف القطعة الخشبية وألوانها الطبيعية دون قص زائد.',
    hintEn: 'Preserves wooden silhouette, edges, and warm natural grain.',
  },
  {
    id: 'keychain',
    ar: 'ميداليات',
    en: 'Keychain',
    padding: 0.06,
    hintAr: 'يعزل الميدالية مع الحلقة والحبل ويزيل اليد أو الستاند (مع أداة تنظيف دقيقة).',
    hintEn: 'Isolates charm + ring/cord and strips stands/hands with fine erase tool.',
  },
  {
    id: 'necklace',
    ar: 'سناسيل',
    en: 'Necklace',
    padding: 0.06,
    hintAr: 'يعزل السنسال والحبل فقط ويساعدك على مسح الرقبة أو الستاند بدقة.',
    hintEn: 'Isolates pendant + chain/cord with fine brush to clear neck/display bust.',
  },
];

interface ProductManagerProps {
  products: Product[];
  onRefresh: () => Promise<void>;
}

const EMPTY_VARIANT: ProductVariant = {
  id: 'standard',
  label_ar: 'قياسي',
  label_en: 'Standard',
  price_delta: 0,
};

function ToggleSwitch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-sm border transition-colors disabled:opacity-50 ${
        checked
          ? 'border-[#121214] bg-[#121214] dark:border-white dark:bg-white'
          : 'border-black/20 bg-neutral-200 dark:border-white/20 dark:bg-neutral-800'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-[1px] transition-transform ${
          checked
            ? 'translate-x-4 bg-white rtl:-translate-x-4 dark:bg-[#121214]'
            : 'translate-x-0.5 bg-white rtl:-translate-x-0.5 dark:bg-neutral-400'
        }`}
      />
    </button>
  );
}

export function ProductManager({ products, onRefresh }: ProductManagerProps) {
  const { locale, t, showToast } = useApp();
  const supabaseReady = isSupabaseConfigured();

  const [productTab, setProductTab] = useState<ProductCategory>('canvas');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previousImageUrl, setPreviousImageUrl] = useState<string | undefined>(undefined);

  const categoryCounts = useMemo(() => {
    const counts: Record<ProductCategory, number> = {
      canvas: 0,
      wood: 0,
      keychain: 0,
      necklace: 0,
      sold_out: 0,
    };
    for (const p of products) {
      if (isProductSoldOut(p)) {
        counts.sold_out += 1;
      }
      if (p.category !== 'sold_out' && counts[p.category] !== undefined) {
        counts[p.category] += 1;
      }
    }
    return counts;
  }, [products]);

  const visibleProducts = useMemo(() => {
    if (productTab === 'sold_out') {
      return products.filter((p) => isProductSoldOut(p));
    }
    return products.filter((p) => p.category === productTab);
  }, [products, productTab]);

  const activeCategoryMeta =
    PRODUCT_CATEGORIES.find((c) => c.id === productTab) ?? PRODUCT_CATEGORIES[0];

  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descAr, setDescAr] = useState('');
  const [descEn, setDescEn] = useState('');
  const [category, setCategory] = useState<ProductCategory>('canvas');
  const [readyStatus, setReadyStatus] = useState<ReadyStatus>('ready_now');
  const [priceJod, setPriceJod] = useState('15');
  const [dimensions, setDimensions] = useState('');
  const [stockCount, setStockCount] = useState('5');
  const [isAvailable, setIsAvailable] = useState(true);
  const [featuredOnRail, setFeaturedOnRail] = useState(true);
  const [railOrder, setRailOrder] = useState('1');
  const [imageUrl, setImageUrl] = useState('');

  // Original + Automatic Background Removal + Manual Editor state
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [removalMode, setRemovalMode] = useState<RemovalMode>('canvas');
  const [useOriginalImage, setUseOriginalImage] = useState(false);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string | null>(null);
  const [rawCutoutPreviewUrl, setRawCutoutPreviewUrl] = useState<string | null>(null);
  const [cutoutFile, setCutoutFile] = useState<File | null>(null);
  const [cutoutPreviewUrl, setCutoutPreviewUrl] = useState<string | null>(null);
  const [editedPreviewUrl, setEditedPreviewUrl] = useState<string | null>(null);
  const [editedAlreadyUploaded, setEditedAlreadyUploaded] = useState(false);
  const [removingBg, setRemovingBg] = useState(false);
  const [bgProgress, setBgProgress] = useState<number | null>(null);
  const [bgWarning, setBgWarning] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const [dragActive, setDragActive] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>([EMPTY_VARIANT]);

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const clearImageFiles = () => {
    if (originalPreviewUrl && originalPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(originalPreviewUrl);
    }
    if (rawCutoutPreviewUrl && rawCutoutPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(rawCutoutPreviewUrl);
    }
    if (cutoutPreviewUrl && cutoutPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(cutoutPreviewUrl);
    }
    if (editedPreviewUrl && editedPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(editedPreviewUrl);
    }
    setOriginalFile(null);
    setOriginalPreviewUrl(null);
    setRawCutoutPreviewUrl(null);
    setCutoutFile(null);
    setCutoutPreviewUrl(null);
    setEditedPreviewUrl(null);
    setEditedAlreadyUploaded(false);
    setUseOriginalImage(false);
    setRemovingBg(false);
    setBgProgress(null);
    setBgWarning(null);
    setEditorOpen(false);
  };

  const openCreate = (targetCategory: ProductCategory = productTab) => {
    clearImageFiles();
    setEditingId(null);
    setPreviousImageUrl(undefined);
    setTitleAr('');
    setTitleEn('');
    setDescAr('');
    setDescEn('');
    setCategory(targetCategory);
    setRemovalMode(categoryToRemovalMode(targetCategory));
    setReadyStatus(targetCategory === 'sold_out' ? 'sold_out' : 'ready_now');
    setPriceJod(targetCategory === 'keychain' || targetCategory === 'necklace' ? '4' : '15');
    setDimensions('');
    setStockCount(targetCategory === 'sold_out' ? '0' : '5');
    setIsAvailable(targetCategory !== 'sold_out');
    setFeaturedOnRail(targetCategory !== 'sold_out');
    setRailOrder(String(products.length + 1));
    setImageUrl('');
    setVariants([{ ...EMPTY_VARIANT }]);
    setUploadError(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    clearImageFiles();
    setEditingId(p.id);
    setPreviousImageUrl(p.image_url);
    setTitleAr(p.title_ar);
    setTitleEn(p.title_en);
    setDescAr(p.description_ar);
    setDescEn(p.description_en);
    setCategory(p.category);
    setRemovalMode(categoryToRemovalMode(p.category));
    setReadyStatus(p.ready_status ?? 'ready_now');
    setPriceJod(String(p.price_jod));
    setDimensions(p.dimensions || '');
    setStockCount(String(p.stock_count));
    setIsAvailable(p.is_available);
    setFeaturedOnRail(p.featured_on_rail);
    setRailOrder(String(p.rail_order ?? 0));
    setImageUrl(p.image_url);
    setVariants(p.variants?.length ? p.variants : [{ ...EMPTY_VARIANT }]);
    setUploadError(null);
    setFormError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    clearImageFiles();
    setModalOpen(false);
  };

  const runBackgroundRemoval = async (sourceFile: File, mode: RemovalMode = removalMode) => {
    setRemovingBg(true);
    setBgProgress(null);
    setBgWarning(null);
    try {
      const { removeBackground } = await import('@imgly/background-removal');
      const progressCb = (_key: string, current: number, total: number) => {
        if (total > 0) {
          setBgProgress(Math.min(99, Math.round((current / total) * 100)));
        }
      };

      let resultBlob: Blob;
      try {
        // High-accuracy full-precision ISNet model first
        resultBlob = await removeBackground(sourceFile, {
          model: 'isnet',
          output: { format: 'image/png', quality: 1 },
          progress: progressCb,
        });
      } catch (primaryErr) {
        console.warn('ISNet primary model failed, trying isnet_fp16:', primaryErr);
        // Fallback to fp16 model on memory-constrained browsers
        resultBlob = await removeBackground(sourceFile, {
          model: 'isnet_fp16',
          output: { format: 'image/png', quality: 1 },
          progress: progressCb,
        });
      }

      // Universal edge & thin-detail preservation across all 4 modes
      const protectedBlob = await protectCutoutBlob(resultBlob, sourceFile, mode);

      // Preserve full-frame untrimmed cutout so Restore brush & Ghost Original align 1:1 with original photo
      const rawUrl = URL.createObjectURL(protectedBlob);
      setRawCutoutPreviewUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return rawUrl;
      });

      // Auto-trim transparent padding with safe balanced margins around edges/corners/cords
      const modePadding =
        REMOVAL_MODE_OPTIONS.find((m) => m.id === mode)?.padding ?? 0.06;
      const trimmedBlob = await trimTransparentBlob(protectedBlob, modePadding);
      const baseName = sourceFile.name.replace(/\.[^.]+$/, '') || 'product';
      const pngFile = new File([trimmedBlob], `${baseName}-cutout.png`, {
        type: 'image/png',
      });
      const cutoutUrl = URL.createObjectURL(pngFile);
      setCutoutFile(pngFile);
      setCutoutPreviewUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return cutoutUrl;
      });
      setEditedPreviewUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return null;
      });
      setEditedAlreadyUploaded(false);
      setUseOriginalImage(false);
    } catch (err) {
      console.error('BG removal failed:', err);
      setBgWarning(
        locale === 'ar'
          ? 'تعذرت إزالة الخلفية تلقائياً على هذا المتصفح — تم اعتماد الصورة الأصلية.'
          : 'Auto background removal could not run in this browser — using original image.'
      );
      setUseOriginalImage(true);
    } finally {
      setRemovingBg(false);
      setBgProgress(null);
    }
  };

  const handleSelectImageFile = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setBgWarning(null);

    const err = validateImageFile(file);
    if (err) {
      setUploadError(err);
      return;
    }

    if (originalPreviewUrl && originalPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(originalPreviewUrl);
    }
    if (rawCutoutPreviewUrl && rawCutoutPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(rawCutoutPreviewUrl);
    }
    if (cutoutPreviewUrl && cutoutPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(cutoutPreviewUrl);
    }
    if (editedPreviewUrl && editedPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(editedPreviewUrl);
    }

    const origUrl = URL.createObjectURL(file);
    setOriginalFile(file);
    setOriginalPreviewUrl(origUrl);
    setRawCutoutPreviewUrl(null);
    setCutoutFile(null);
    setCutoutPreviewUrl(null);
    setEditedPreviewUrl(null);
    setEditedAlreadyUploaded(false);
    setUseOriginalImage(!autoRemoveBg);

    if (autoRemoveBg) {
      runBackgroundRemoval(file);
    }
  };

  const handleEditorSave = async (editedFile: File) => {
    setUploadError(null);
    const previewUrl = URL.createObjectURL(editedFile);
    setEditedPreviewUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return previewUrl;
    });
    setCutoutPreviewUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return previewUrl;
    });
    setUseOriginalImage(false);

    if (supabaseReady) {
      const uploaded = await uploadImageToStorage(editedFile, 'products');
      setImageUrl(uploaded.url);
      setCutoutFile(null);
      setEditedAlreadyUploaded(true);
      showToast(
        locale === 'ar'
          ? 'تم حفظ التعديلات ورفع الصورة الشفافة بنجاح'
          : 'Edits saved and transparent PNG uploaded',
        'success'
      );
    } else {
      setCutoutFile(editedFile);
      setEditedAlreadyUploaded(false);
      showToast(
        locale === 'ar'
          ? 'تم حفظ التعديلات محلياً'
          : 'Edits applied locally',
        'success'
      );
    }
  };

  const activeFileToUpload = useOriginalImage
    ? originalFile
    : editedAlreadyUploaded
      ? null
      : cutoutFile || originalFile;

  const activePreviewSrc = useOriginalImage
    ? originalPreviewUrl || imageUrl
    : editedPreviewUrl || cutoutPreviewUrl || originalPreviewUrl || imageUrl;

  const editorWorkingSrc = useOriginalImage
    ? originalPreviewUrl || imageUrl
    : editedPreviewUrl || rawCutoutPreviewUrl || cutoutPreviewUrl || originalPreviewUrl || imageUrl;

  const editorOriginalSrc = originalPreviewUrl || imageUrl || editorWorkingSrc;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setUploadError(null);

    if (removingBg) {
      setFormError(
        locale === 'ar'
          ? 'يرجى الانتظار حتى تنتهي إزالة الخلفية...'
          : 'Please wait for background removal to finish...'
      );
      return;
    }

    let finalImageUrl = imageUrl.trim();

    if (activeFileToUpload) {
      setUploading(true);
      try {
        const uploaded = await uploadImageToStorage(activeFileToUpload, 'products');
        finalImageUrl = uploaded.url;
        setImageUrl(uploaded.url);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Image upload failed');
        setUploading(false);
        return;
      } finally {
        setUploading(false);
      }
    }

    const parsed = productFormSchema.safeParse({
      title_ar: titleAr,
      title_en: titleEn,
      description_ar: descAr,
      description_en: descEn,
      category,
      ready_status: readyStatus,
      price_jod: priceJod,
      dimensions,
      stock_count: stockCount,
      is_available: isAvailable,
      featured_on_rail: featuredOnRail,
      rail_order: railOrder,
      image_url: finalImageUrl,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Validation failed');
      return;
    }

    setSaving(true);
    try {
      const cleanVariants = variants
        .filter((v) => v.label_ar.trim() || v.label_en.trim())
        .map((v, idx) => ({
          id: v.id || `var-${idx + 1}`,
          label_ar: v.label_ar.trim() || v.label_en.trim(),
          label_en: v.label_en.trim() || v.label_ar.trim(),
          price_delta: Number(v.price_delta) || 0,
        }));

      await upsertProduct({
        id: editingId ?? undefined,
        previous_image_url: previousImageUrl,
        ...parsed.data,
        variants: cleanVariants,
      });

      await onRefresh();
      closeModal();
      showToast(
        locale === 'ar' ? 'تم حفظ المنتج بنجاح' : 'Product saved successfully',
        'success'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (
    product: Product,
    field: 'is_available' | 'featured_on_rail',
    nextValue: boolean
  ) => {
    setBusyId(product.id);
    try {
      await upsertProduct({
        ...product,
        [field]: nextValue,
      });
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (product: Product) => {
    if (
      !window.confirm(
        locale === 'ar'
          ? `هل أنت متأكد من حذف "${product.title_ar}" نهائياً؟`
          : `Delete "${product.title_en}" permanently?`
      )
    ) {
      return;
    }
    setBusyId(product.id);
    try {
      await deleteProduct(product);
      await onRefresh();
      showToast(locale === 'ar' ? 'تم حذف المنتج' : 'Product deleted', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4 dark:border-white/10">
        <div>
          <h2 className="text-base font-extrabold text-[#121214] dark:text-white">
            {t.admin.tabProducts} ({products.length})
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {locale === 'ar'
              ? 'إدارة اللوحات الجاهزة والميداليات بشكل منفصل مع إزالة الخلفية تلقائياً وأداة القص.'
              : 'Manage Paintings and Keychains separately with automatic background removal and built-in crop/brush editor.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreate(productTab)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-sm bg-[#686E4E] px-4 py-2.5 text-xs font-bold text-[#F5F1EB] transition-opacity hover:opacity-90 dark:bg-[#8D9473] dark:text-[#161813]"
        >
          <Plus className="h-4 w-4" />
          <span>
            {locale === 'ar'
              ? `إضافة ${activeCategoryMeta.singular_ar} جديدة`
              : `Add New ${activeCategoryMeta.singular_en}`}
          </span>
        </button>
      </div>

      {/* Dedicated 5-Category Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 border border-[#686E4E]/20 bg-[#FBF9F5] p-1 dark:border-[#D9A7B0]/20 dark:bg-[#1E211A]">
          {PRODUCT_CATEGORIES.map((cat) => {
            const active = productTab === cat.id;
            const Icon = cat.id === 'keychain' ? KeyRound : Palette;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setProductTab(cat.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#686E4E] text-[#F5F1EB] dark:bg-[#8D9473] dark:text-[#161813]'
                    : 'text-[#686E4E]/80 hover:bg-[#D9A7B0]/20 hover:text-[#686E4E] dark:text-[#F5F1EB]/75 dark:hover:text-[#F5F1EB]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? cat.ar : cat.en}</span>
                <span className="font-mono text-[11px] opacity-75">
                  ({categoryCounts[cat.id]})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {!supabaseReady && (
        <div className="flex items-start gap-2.5 border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>
              {locale === 'ar'
                ? 'تنبيه: Supabase غير مربوط في .env.local حالياً.'
                : 'Notice: Supabase is not configured in .env.local yet.'}
            </strong>
          </div>
        </div>
      )}

      {/* Products Table (Filtered by Active Category Tab) */}
      <div className="overflow-x-auto border border-black/12 bg-white dark:border-white/12 dark:bg-[#141417]">
        {visibleProducts.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-500">
            {locale === 'ar'
              ? `لا توجد عناصر في قسم «${activeCategoryMeta.ar}» بعد — انقر «إضافة ${activeCategoryMeta.singular_ar} جديدة» للبدء.`
              : `No items in "${activeCategoryMeta.en}" yet — click "Add New ${activeCategoryMeta.singular_en}" to start.`}
          </div>
        ) : (
          <table className="w-full min-w-[780px] border-collapse text-start text-xs">
            <thead>
              <tr className="border-b border-black/10 bg-[#f7f7f5] text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:border-white/10 dark:bg-[#0d0d0f]">
                <th className="px-4 py-3 text-start">
                  {locale === 'ar' ? activeCategoryMeta.singular_ar : activeCategoryMeta.singular_en}
                </th>
                <th className="px-4 py-3 text-start">{t.admin.readyStatusLabel}</th>
                <th className="px-4 py-3 text-start">{locale === 'ar' ? 'السعر' : 'Price'}</th>
                <th className="px-4 py-3 text-start">{locale === 'ar' ? 'المخزون' : 'Stock'}</th>
                <th className="px-4 py-3 text-start">{locale === 'ar' ? 'الحالة' : 'Availability'}</th>
                <th className="px-4 py-3 text-start">{locale === 'ar' ? 'السكة' : 'Rail'}</th>
                <th className="px-4 py-3 text-end">{locale === 'ar' ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.07] dark:divide-white/[0.07]">
              {visibleProducts.map((p) => {
                const isBusy = busyId === p.id;
                return (
                  <tr key={p.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-sm border border-black/10 bg-neutral-100 dark:border-white/10 dark:bg-neutral-900">
                          <Image
                            src={p.image_url}
                            alt={locale === 'ar' ? p.title_ar : p.title_en}
                            fill
                            loading="lazy"
                            decoding="async"
                            sizes="48px"
                            className="object-contain p-0.5"
                          />
                        </div>
                        <div>
                          <div className="font-bold text-[#121214] dark:text-white">
                            {locale === 'ar' ? p.title_ar : p.title_en}
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            {locale === 'ar' ? p.title_en : p.title_ar}
                            {p.dimensions ? ` • ${p.dimensions}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                      {p.ready_status === 'made_to_order'
                        ? t.product.madeToOrder
                        : t.product.readyNow}
                    </td>

                    <td className="px-4 py-3 font-bold tabular-nums text-[#121214] dark:text-white">
                      {formatJod(p.price_jod, locale)}
                    </td>

                    <td className="px-4 py-3 tabular-nums">
                      <span
                        className={
                          p.stock_count <= 3
                            ? 'font-bold text-amber-600 dark:text-amber-400'
                            : 'text-neutral-600 dark:text-neutral-300'
                        }
                      >
                        {p.stock_count}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ToggleSwitch
                          checked={p.is_available}
                          disabled={isBusy}
                          label={t.admin.availability}
                          onChange={(next) => handleQuickToggle(p, 'is_available', next)}
                        />
                        <span
                          className={`text-[11px] font-semibold ${
                            p.is_available
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {p.is_available ? t.product.available : t.product.soldOut}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <ToggleSwitch
                        checked={p.featured_on_rail}
                        disabled={isBusy}
                        label={t.admin.featuredOnRail}
                        onChange={(next) => handleQuickToggle(p, 'featured_on_rail', next)}
                      />
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label={t.admin.editProduct}
                          className="inline-flex h-8 items-center gap-1 rounded-sm border border-black/15 px-2.5 text-[11px] font-bold text-[#121214] hover:border-[#121214] dark:border-white/15 dark:text-white dark:hover:border-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>{locale === 'ar' ? 'تعديل' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(p)}
                          aria-label={t.admin.deleteProduct}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-red-500/25 text-red-600 hover:bg-red-600 hover:text-white dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-sm border border-black/15 bg-[#f7f7f5] p-6 shadow-2xl dark:border-white/15 dark:bg-[#121215]"
          >
            <div className="flex items-center justify-between border-b border-black/10 pb-4 dark:border-white/10">
              <h3 className="text-base font-black text-[#121214] dark:text-white">
                {editingId
                  ? locale === 'ar'
                    ? `تعديل ${getCategoryLabel(category, 'ar')}`
                    : `Edit ${getCategoryLabel(category, 'en')}`
                  : locale === 'ar'
                    ? `إضافة ${
                        PRODUCT_CATEGORIES.find((c) => c.id === category)?.singular_ar || 'منتج'
                      } جديدة`
                    : `Add New ${
                        PRODUCT_CATEGORIES.find((c) => c.id === category)?.singular_en || 'Product'
                      }`}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label={t.product.close}
                className="flex h-8 w-8 items-center justify-center rounded-sm border border-black/15 dark:border-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-5">
              {/* Image Upload + Automatic Background Removal */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold">
                    {locale === 'ar' ? 'صورة المنتج *' : 'Product Image *'}
                  </label>

                  {/* Auto Background Removal Toggle (Enabled by default) */}
                  <div className="flex items-center gap-2 text-xs">
                    <Eraser className="h-3.5 w-3.5 text-neutral-500" />
                    <span className="font-bold">
                      {locale === 'ar' ? 'إزالة الخلفية تلقائياً' : 'Auto Remove Background'}
                    </span>
                    <ToggleSwitch
                      checked={autoRemoveBg}
                      disabled={removingBg}
                      label={locale === 'ar' ? 'إزالة الخلفية تلقائياً' : 'Auto Remove Background'}
                      onChange={(next) => {
                        setAutoRemoveBg(next);
                        if (next && originalFile && !cutoutFile && !editedPreviewUrl) {
                          runBackgroundRemoval(originalFile, removalMode);
                        } else if (!next) {
                          setUseOriginalImage(true);
                        } else if (next && (cutoutFile || editedPreviewUrl)) {
                          setUseOriginalImage(false);
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Category-Specific Removal Mode Selector */}
                <div className="rounded-sm border border-[#686E4E]/20 bg-[#FBF9F5] p-2.5 dark:border-[#D9A7B0]/20 dark:bg-[#1E211A]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-[#686E4E] dark:text-[#F5F1EB]">
                      {locale === 'ar' ? 'وضع العزل / Removal Mode:' : 'Removal Mode:'}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {REMOVAL_MODE_OPTIONS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={removingBg}
                          onClick={() => {
                            setRemovalMode(m.id);
                            if (autoRemoveBg && originalFile) {
                              runBackgroundRemoval(originalFile, m.id);
                            }
                          }}
                          className={`rounded-sm border px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                            removalMode === m.id
                              ? 'border-[#686E4E] bg-[#686E4E] text-[#F5F1EB] dark:border-[#8D9473] dark:bg-[#8D9473] dark:text-[#161813]'
                              : 'border-[#686E4E]/20 bg-white text-[#686E4E] hover:border-[#D9A7B0] dark:border-[#D9A7B0]/20 dark:bg-[#161813] dark:text-[#F5F1EB]'
                          }`}
                        >
                          {locale === 'ar' ? m.ar : m.en}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#686E4E]/80 dark:text-[#F5F1EB]/75">
                    {locale === 'ar'
                      ? REMOVAL_MODE_OPTIONS.find((m) => m.id === removalMode)?.hintAr
                      : REMOVAL_MODE_OPTIONS.find((m) => m.id === removalMode)?.hintEn}
                  </p>
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleSelectImageFile(e.target.files?.[0])}
                  className="hidden"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  {/* Live Cutout / Original Preview with Transparency Checkerboard + Quick Edit Button */}
                  <div className="flex flex-col gap-2 sm:col-span-4">
                    <div className="checkerboard-bg relative flex aspect-square items-center justify-center overflow-hidden rounded-sm border border-black/15 dark:border-white/15">
                      {activePreviewSrc ? (
                        <>
                          <Image
                            src={activePreviewSrc}
                            alt="Live product preview"
                            fill
                            sizes="200px"
                            className="object-contain p-1.5"
                          />
                          {!removingBg && (
                            <button
                              type="button"
                              onClick={() => {
                                clearImageFiles();
                                setImageUrl('');
                              }}
                              aria-label="Remove image"
                              className="absolute end-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-sm bg-black/75 text-white hover:bg-red-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-col items-center text-neutral-400">
                          <ImagePlus className="h-7 w-7" />
                          <span className="mt-1 text-[10px]">
                            {locale === 'ar' ? 'معاينة الصورة' : 'Image Preview'}
                          </span>
                        </div>
                      )}

                      {/* Processing Overlay */}
                      {removingBg && (
                        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/65 px-2 text-center text-white backdrop-blur-[2px]">
                          <Loader2 className="h-6 w-6 animate-spin" />
                          <span className="mt-2 text-[11px] font-bold">
                            {locale === 'ar' ? 'جاري إزالة الخلفية...' : 'Removing background...'}
                          </span>
                          {bgProgress !== null && (
                            <span className="mt-1 text-[10px] font-semibold tabular-nums text-neutral-200">
                              {bgProgress}%
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Built-in Quick Crop & Erase/Restore Modal Trigger */}
                    {activePreviewSrc && !removingBg && (
                      <button
                        type="button"
                        onClick={() => setEditorOpen(true)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-sm border border-[#121214] bg-white px-3 py-2 text-xs font-bold text-[#121214] transition-colors hover:bg-[#121214] hover:text-white dark:border-white dark:bg-[#18181c] dark:text-white dark:hover:bg-white dark:hover:text-[#121214]"
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        <span>{locale === 'ar' ? 'تعديل / قص الصورة' : 'Edit / Crop Image'}</span>
                      </button>
                    )}
                  </div>

                  {/* Dropzone + Segmented Cutout/Original Switch + Direct URL */}
                  <div className="flex flex-col justify-between gap-3 sm:col-span-8">
                    <div
                      onClick={() => fileRef.current?.click()}
                      onDragEnter={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                        handleSelectImageFile(e.dataTransfer.files?.[0]);
                      }}
                      className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed px-4 py-4 text-center transition-colors ${
                        dragActive
                          ? 'border-[#121214] bg-black/[0.04] dark:border-white dark:bg-white/[0.06]'
                          : 'border-black/25 bg-white hover:border-[#121214] dark:border-white/25 dark:bg-[#18181c] dark:hover:border-white'
                      }`}
                    >
                      <UploadCloud className="h-5 w-5 text-neutral-500" />
                      <p className="mt-1.5 text-xs font-bold text-[#121214] dark:text-white">
                        {locale === 'ar'
                          ? 'اسحب الصورة هنا أو انقر لاختيار ملف'
                          : 'Drag & drop an image or click to browse'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-neutral-500">
                        {locale === 'ar'
                          ? 'إزالة خلفية عالية الدقة (ISNet) مع قص تلقائي للهوامش + أداة قص ومسح مدمجة'
                          : 'High-accuracy (ISNet) background removal, auto-trimmed margins + built-in editor'}
                      </p>
                    </div>

                    {/* Quick Segmented Toggle: Cutout PNG vs Original Image */}
                    {originalFile && (
                      <div className="space-y-2 border border-black/12 bg-white p-2.5 dark:border-white/12 dark:bg-[#18181c]">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            disabled={removingBg}
                            onClick={() => {
                              if (cutoutPreviewUrl || editedPreviewUrl) {
                                setUseOriginalImage(false);
                              } else {
                                runBackgroundRemoval(originalFile);
                              }
                            }}
                            className={`rounded-sm border px-2.5 py-2 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                              !useOriginalImage
                                ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                                : 'border-black/15 text-neutral-700 hover:border-[#121214] dark:border-white/15 dark:text-neutral-200'
                            }`}
                          >
                            {locale === 'ar' ? 'بدون خلفية (تلقائي)' : 'No Background (Auto)'}
                          </button>

                          <button
                            type="button"
                            disabled={removingBg}
                            onClick={() => setUseOriginalImage(true)}
                            className={`rounded-sm border px-2.5 py-2 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                              useOriginalImage
                                ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                                : 'border-black/15 text-neutral-700 hover:border-[#121214] dark:border-white/15 dark:text-neutral-200'
                            }`}
                          >
                            {locale === 'ar' ? 'الصورة الأصلية' : 'Original Photo'}
                          </button>
                        </div>

                        {editedAlreadyUploaded && !useOriginalImage && (
                          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {locale === 'ar'
                              ? '✓ تم رفع النسخة المعدلة الشفافة إلى التخزين وجاهزة للحفظ.'
                              : '✓ Edited transparent PNG uploaded and ready to save.'}
                          </p>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-neutral-500">
                        {locale === 'ar' ? 'أو الصق رابط صورة مباشر:' : 'Or paste direct image URL:'}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={imageUrl}
                        onChange={(e) => {
                          clearImageFiles();
                          setImageUrl(e.target.value);
                        }}
                        placeholder="https://... or /images/products/painting-coffee-cat.jpg"
                        className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#18181c]"
                      />
                    </div>
                  </div>
                </div>

                {bgWarning && (
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    {bgWarning}
                  </p>
                )}

                {uploadError && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {uploadError}
                  </p>
                )}
              </div>

              {/* Titles AR / EN */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">العنوان (عربي) *</label>
                  <input
                    type="text"
                    required
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    placeholder="مثال: لوحة غيوم الصباح"
                    className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-[#18181c]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Title (English) *</label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="e.g. Morning Clouds Canvas"
                    className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-[#18181c]"
                  />
                </div>
              </div>

              {/* Category, Ready Status, Price, Stock, Dimensions */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    {locale === 'ar' ? 'القسم' : 'Category'}
                  </label>
                  {editingId ? (
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ProductCategory)}
                      className="w-full rounded-sm border border-black/15 bg-white px-2.5 py-2 text-xs dark:border-white/15 dark:bg-[#18181c]"
                    >
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {locale === 'ar' ? cat.ar : cat.en}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex h-[34px] items-center rounded-sm border border-black/12 bg-black/[0.04] px-2.5 text-xs font-bold text-[#121214] dark:border-white/15 dark:bg-white/[0.06] dark:text-white">
                      {getCategoryLabel(category, locale)}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">
                    {t.admin.readyStatusLabel}
                  </label>
                  <select
                    value={readyStatus}
                    onChange={(e) => setReadyStatus(e.target.value as ReadyStatus)}
                    className="w-full rounded-sm border border-black/15 bg-white px-2.5 py-2 text-xs dark:border-white/15 dark:bg-[#18181c]"
                  >
                    <option value="ready_now">{t.product.readyNow}</option>
                    <option value="made_to_order">{t.product.madeToOrder}</option>
                    <option value="sold_out">{locale === 'ar' ? 'سولد اوت' : 'Sold Out'}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">
                    {locale === 'ar' ? 'السعر (د.أ)' : 'Price (JOD)'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    required
                    value={priceJod}
                    onChange={(e) => setPriceJod(e.target.value)}
                    className="w-full rounded-sm border border-black/15 bg-white px-2.5 py-2 text-xs tabular-nums dark:border-white/15 dark:bg-[#18181c]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">
                    {locale === 'ar' ? 'المخزون' : 'Stock'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stockCount}
                    onChange={(e) => setStockCount(e.target.value)}
                    className="w-full rounded-sm border border-black/15 bg-white px-2.5 py-2 text-xs tabular-nums dark:border-white/15 dark:bg-[#18181c]"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-xs font-bold">
                    {locale === 'ar' ? 'الأبعاد' : 'Dimensions'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="20 × 20 cm"
                    className="w-full rounded-sm border border-black/15 bg-white px-2.5 py-2 text-xs dark:border-white/15 dark:bg-[#18181c]"
                  />
                </div>
              </div>

              {/* Descriptions */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">وصف / ملاحظات (عربي)</label>
                  <textarea
                    rows={2}
                    value={descAr}
                    onChange={(e) => setDescAr(e.target.value)}
                    className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-[#18181c]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Description / Notes (EN)</label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                    className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-[#18181c]"
                  />
                </div>
              </div>

              {/* Variants */}
              <div className="border border-black/12 bg-white p-3.5 dark:border-white/12 dark:bg-[#18181c]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold">
                    {locale === 'ar' ? 'النسخ / الخيارات (اختياري)' : 'Variants (Optional)'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => [
                        ...prev,
                        { id: `var-${Date.now()}`, label_ar: '', label_en: '', price_delta: 0 },
                      ])
                    }
                    className="text-[11px] font-bold underline"
                  >
                    + {locale === 'ar' ? 'إضافة خيار' : 'Add Variant'}
                  </button>
                </div>
                <div className="space-y-2">
                  {variants.map((v, idx) => (
                    <div key={v.id} className="grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="التسمية بالعربي"
                        value={v.label_ar}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label_ar: e.target.value } : x))
                          )
                        }
                        className="col-span-4 rounded-sm border border-black/12 bg-[#f7f7f5] px-2 py-1.5 text-xs dark:border-white/12 dark:bg-[#0d0d0f]"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="English label"
                        value={v.label_en}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label_en: e.target.value } : x))
                          )
                        }
                        className="col-span-4 rounded-sm border border-black/12 bg-[#f7f7f5] px-2 py-1.5 text-xs dark:border-white/12 dark:bg-[#0d0d0f]"
                      />
                      <input
                        type="number"
                        step="0.5"
                        placeholder="+JOD"
                        value={v.price_delta}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, price_delta: Number(e.target.value) } : x
                            )
                          )
                        }
                        className="col-span-3 rounded-sm border border-black/12 bg-[#f7f7f5] px-2 py-1.5 text-xs tabular-nums dark:border-white/12 dark:bg-[#0d0d0f]"
                      />
                      <button
                        type="button"
                        onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 flex items-center justify-center text-neutral-400 hover:text-red-500"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-3 border border-black/12 bg-white p-4 dark:border-white/12 dark:bg-[#18181c]">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold">{t.admin.featuredOnRail}</div>
                    <div className="text-[11px] text-neutral-500">
                      {locale === 'ar'
                        ? 'عند التفعيل يظهر المنتج معلّقاً على السكة الرئيسية.'
                        : 'When enabled, this piece hangs on the main 3D gallery rail.'}
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={featuredOnRail}
                    onChange={setFeaturedOnRail}
                    label={t.admin.featuredOnRail}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-black/[0.07] pt-3 dark:border-white/[0.07]">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold">{t.admin.availability}</span>
                    <ToggleSwitch
                      checked={isAvailable}
                      onChange={setIsAvailable}
                      label={t.admin.availability}
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-neutral-500">
                      {locale === 'ar' ? 'ترتيب السكة:' : 'Rail Order:'}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={railOrder}
                      onChange={(e) => setRailOrder(e.target.value)}
                      className="w-16 rounded-sm border border-black/15 bg-[#f7f7f5] px-2 py-1 text-xs tabular-nums dark:border-white/15 dark:bg-[#0d0d0f]"
                    />
                  </div>
                </div>
              </div>

              {formError && (
                <p className="border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-sm border border-black/15 px-4 py-2.5 text-xs font-bold dark:border-white/15"
                >
                  {t.product.close}
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading || removingBg}
                  className="inline-flex items-center gap-2 rounded-sm bg-[#121214] px-6 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#121214]"
                >
                  {(saving || uploading || removingBg) && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>
                    {removingBg
                      ? locale === 'ar'
                        ? 'جاري إزالة الخلفية...'
                        : 'Removing background...'
                      : uploading
                        ? locale === 'ar'
                          ? 'جاري رفع الصورة...'
                          : 'Uploading image...'
                        : t.admin.saveProduct}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Built-in Interactive Crop + Erase/Restore Canvas Editor */}
      {editorOpen && editorWorkingSrc && (
        <ProductImageEditorModal
          isOpen={editorOpen}
          workingSrc={editorWorkingSrc}
          originalSrc={editorOriginalSrc}
          fileNameBase={originalFile?.name || titleEn || titleAr || 'product'}
          locale={locale}
          removalMode={removalMode}
          onClose={() => setEditorOpen(false)}
          onSave={handleEditorSave}
        />
      )}
    </div>
  );
}
