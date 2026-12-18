'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { saveSiteSettings } from '@/lib/store-service';
import type { SiteSettings } from '@/types';

export function SiteSettingsForm() {
  const { locale, t, settings, refreshStoreData, showToast } = useApp();
  const [draft, setDraft] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteSettings(draft);
      await refreshStoreData();
      showToast(t.admin.settingsSaved, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="border border-black/12 bg-white p-6 dark:border-white/12 dark:bg-[#141417]">
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-500">
          {locale === 'ar'
            ? 'الشريط المتحرك، مدة التجهيز، كليك، والتوصيل'
            : 'Marquee, Turnaround Time, CliQ & Delivery'}
        </h3>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">
                {locale === 'ar'
                  ? 'مدة تجهيز الطلب المخصص (عربي)'
                  : 'Custom Order Turnaround (Arabic)'}
              </label>
              <input
                type="text"
                value={draft.custom_turnaround_text}
                onChange={(e) => setDraft({ ...draft, custom_turnaround_text: e.target.value })}
                placeholder="3 - 5 أيام عمل"
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                {locale === 'ar'
                  ? 'مدة تجهيز الطلب المخصص (إنجليزي)'
                  : 'Custom Order Turnaround (English)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={draft.custom_turnaround_en}
                onChange={(e) => setDraft({ ...draft, custom_turnaround_en: e.target.value })}
                placeholder="3 - 5 business days"
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">
              {locale === 'ar' ? 'الشريط المتحرك (عربي)' : 'Marquee Ticker (Arabic)'}
            </label>
            <input
              type="text"
              value={draft.marquee_ar}
              onChange={(e) => setDraft({ ...draft, marquee_ar: e.target.value })}
              className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">
              {locale === 'ar' ? 'الشريط المتحرك (إنجليزي)' : 'Marquee Ticker (English)'}
            </label>
            <input
              type="text"
              dir="ltr"
              value={draft.marquee_en}
              onChange={(e) => setDraft({ ...draft, marquee_en: e.target.value })}
              className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold">Instagram</label>
              <input
                type="text"
                dir="ltr"
                value={draft.instagram_handle}
                onChange={(e) =>
                  setDraft({ ...draft, instagram_handle: e.target.value.replace(/^@/, '') })
                }
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">WhatsApp (962...)</label>
              <input
                type="text"
                dir="ltr"
                value={draft.whatsapp_number}
                onChange={(e) => setDraft({ ...draft, whatsapp_number: e.target.value })}
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                {locale === 'ar' ? 'رقم كليك (CliQ)' : 'CliQ Number'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={draft.cliq_number}
                onChange={(e) => setDraft({ ...draft, cliq_number: e.target.value })}
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 font-mono text-xs font-bold dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                {locale === 'ar' ? 'توصيل المحافظات (د.أ)' : 'Flat Delivery (JOD)'}
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={draft.flat_delivery_fee_jod}
                onChange={(e) =>
                  setDraft({ ...draft, flat_delivery_fee_jod: Number(e.target.value) || 0 })
                }
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs tabular-nums dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-sm bg-[#121214] px-6 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#121214]"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>{t.admin.saveSettings}</span>
        </button>
      </div>
    </form>
  );
}
