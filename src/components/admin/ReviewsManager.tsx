'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import { ImagePlus, Loader2, Plus, Trash2, UploadCloud, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  createFeedbackItem,
  deleteFeedbackItem,
  uploadImageToStorage,
  validateImageFile,
} from '@/lib/store-service';
import type { FeedbackItem } from '@/types';

interface ReviewsManagerProps {
  items: FeedbackItem[];
  onItemsChange: React.Dispatch<React.SetStateAction<FeedbackItem[]>>;
  onSyncStore: () => Promise<void>;
}

export function ReviewsManager({
  items,
  onItemsChange,
  onSyncStore,
}: ReviewsManagerProps) {
  const { locale, showToast } = useApp();

  const [captionAr, setCaptionAr] = useState('');
  const [captionEn, setCaptionEn] = useState('');
  const [kind, setKind] = useState<'feedback' | 'bazaar'>('feedback');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      showToast(err, 'error');
      return;
    }
    setUploadingImg(true);
    try {
      const { url } = await uploadImageToStorage(file, 'feedback');
      setImageUrl(url);
      showToast(locale === 'ar' ? 'تم رفع الصورة بنجاح' : 'Image uploaded', 'success');
    } catch (uploadErr) {
      showToast(
        uploadErr instanceof Error ? uploadErr.message : 'Image upload failed',
        'error'
      );
    } finally {
      setUploadingImg(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim()) {
      showToast(
        locale === 'ar' ? 'يرجى رفع صورة أولاً' : 'Please upload an image first',
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      const created = await createFeedbackItem({
        image_url: imageUrl,
        caption_ar: captionAr,
        caption_en: captionEn || captionAr,
        kind,
      });
      onItemsChange((prev) => [created, ...prev]);
      setImageUrl('');
      setCaptionAr('');
      setCaptionEn('');
      setKind('feedback');
      showToast(
        locale === 'ar' ? 'تمت إضافة التقييم إلى المتجر' : 'Review published to storefront',
        'success'
      );
      void onSyncStore();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish review', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: FeedbackItem) => {
    if (deletingId) return;
    setDeletingId(item.id);
    try {
      await deleteFeedbackItem(item);
      onItemsChange((prev) => prev.filter((x) => x.id !== item.id));
      showToast(locale === 'ar' ? 'تم حذف التقييم بنجاح' : 'Review deleted', 'success');
      void onSyncStore();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete review', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-black/10 pb-4 dark:border-white/10">
        <h2 className="text-base font-extrabold text-[#121214] dark:text-white">
          {locale === 'ar' ? `آراء العملاء والبازارات (${items.length})` : `Customer Reviews & Bazaars (${items.length})`}
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500">
          {locale === 'ar'
            ? 'لا يظهر هذا القسم في الصفحة الرئيسية إلا بعد إضافة صور حقيقية هنا.'
            : 'This section stays hidden on the storefront until you publish real items here.'}
        </p>
      </div>

      {/* Add New Review / Bazaar Highlight */}
      <form
        onSubmit={handleCreate}
        className="space-y-4 border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]"
      >
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
          {locale === 'ar' ? 'إضافة رأي عميل أو لقطة بازار جديدة' : 'Add Review or Bazaar Highlight'}
        </h3>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold">
              {locale === 'ar' ? 'التصنيف' : 'Tag'}
            </label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as 'feedback' | 'bazaar')}
              className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
            >
              <option value="feedback">{locale === 'ar' ? 'رأي عميل' : 'Customer Review'}</option>
              <option value="bazaar">{locale === 'ar' ? 'بازار' : 'Bazaar'}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold">
              {locale === 'ar' ? 'تعليق قصير (اختياري)' : 'Short Caption (Optional)'}
            </label>
            <input
              type="text"
              value={captionAr}
              onChange={(e) => setCaptionAr(e.target.value)}
              placeholder={locale === 'ar' ? 'مثال: طلبية لوحة تخرج من جامعة اليرموك' : 'Short Arabic caption'}
              className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold">
              {locale === 'ar' ? 'تعليق بالإنجليزية (اختياري)' : 'English Caption (Optional)'}
            </label>
            <input
              type="text"
              dir="ltr"
              value={captionEn}
              onChange={(e) => setCaptionEn(e.target.value)}
              placeholder="Optional English caption"
              className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleUploadImage(e.target.files?.[0])}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploadingImg || saving}
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm border border-black/20 px-4 py-2 text-xs font-bold hover:border-[#121214] disabled:opacity-50 dark:border-white/20 dark:hover:border-white"
          >
            {uploadingImg ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UploadCloud className="h-3.5 w-3.5" />
            )}
            <span>
              {uploadingImg
                ? locale === 'ar'
                  ? 'جاري رفع الصورة...'
                  : 'Uploading...'
                : locale === 'ar'
                  ? 'رفع صورة التقييم'
                  : 'Upload Image'}
            </span>
          </button>

          {imageUrl && (
            <div className="relative h-12 w-12 overflow-hidden rounded-sm border border-black/15 dark:border-white/15">
              <Image src={imageUrl} alt="Preview" fill sizes="48px" className="object-cover" />
              <button
                type="button"
                onClick={() => setImageUrl('')}
                aria-label="Clear image"
                className="absolute end-0.5 top-0.5 flex h-4 w-4 items-center justify-center bg-black/75 text-white hover:bg-red-600"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={saving || uploadingImg || !imageUrl}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm bg-[#121214] px-5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#121214]"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{locale === 'ar' ? 'إضافة التقييم' : 'Publish Review'}</span>
          </button>
        </div>
      </form>

      {/* Existing Reviews Grid */}
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-black/15 bg-white/60 px-6 py-12 text-center dark:border-white/15 dark:bg-[#141417]/60">
          <ImagePlus className="h-7 w-7 text-neutral-400" />
          <p className="mt-2 text-xs font-bold text-[#121214] dark:text-white">
            {locale === 'ar'
              ? 'لا توجد آراء عملاء أو صور بازارات بعد'
              : 'No customer reviews or bazaar photos yet'}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {locale === 'ar'
              ? 'القسم مخفي تلقائياً من الصفحة الرئيسية حتى تقوم بإضافة أول صورة.'
              : 'The section is automatically hidden on the homepage until you add your first photo.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => {
            const isDeleting = deletingId === item.id;
            const caption = locale === 'ar' ? item.caption_ar : item.caption_en;
            return (
              <div
                key={item.id}
                className="relative border border-black/12 bg-white dark:border-white/12 dark:bg-[#141417]"
              >
                <div className="relative aspect-square overflow-hidden bg-neutral-100 dark:bg-neutral-900">
                  <Image
                    src={item.image_url}
                    alt={caption || 'Customer review'}
                    fill
                    loading="lazy"
                    decoding="async"
                    sizes="(max-width: 640px) 50vw, 25vw"
                    className="object-cover"
                  />
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => handleDelete(item)}
                    aria-label={locale === 'ar' ? 'حذف التقييم' : 'Delete review'}
                    className="absolute end-2 top-2 flex h-8 w-8 items-center justify-center rounded-sm bg-black/75 text-white transition-colors hover:bg-red-600 disabled:opacity-60"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <div className="p-3 text-[11px]">
                  <span className="inline-block border border-black/12 px-2 py-0.5 font-bold text-neutral-600 dark:border-white/15 dark:text-neutral-300">
                    {item.kind === 'bazaar'
                      ? locale === 'ar'
                        ? 'بازار'
                        : 'Bazaar'
                      : locale === 'ar'
                        ? 'رأي عميل'
                        : 'Review'}
                  </span>
                  {caption && (
                    <p className="mt-1.5 line-clamp-2 text-neutral-700 dark:text-neutral-200">
                      {caption}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
