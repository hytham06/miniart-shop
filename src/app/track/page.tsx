'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Loader2,
  MapPin,
  PackageCheck,
  Palette,
  Search,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatJod, getGovernorateLabel, ORDER_STATUS_STEPS } from '@/lib/constants';
import {
  getSavedCustomerPhone,
  isSupabaseConfigured,
  trackOrdersByQuery,
} from '@/lib/store-service';
import { orderTrackingSchema } from '@/lib/validators';
import type { TrackedOrderSummary } from '@/types';

const STEP_ICONS = {
  reviewing: ClipboardCheck,
  preparing: Palette,
  ready_for_pickup: PackageCheck,
  delivered: CheckCircle2,
};

function TrackOrderContent() {
  const { locale, t } = useApp();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || searchParams.get('code') || '';

  const [query, setQuery] = useState(initialQuery);
  const [savedPhone, setSavedPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<TrackedOrderSummary[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const performSearch = useCallback(
    async (raw: string) => {
      setError(null);
      const parsed = orderTrackingSchema.safeParse({ query: raw });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || 'Invalid query');
        return;
      }

      setLoading(true);
      setHasSearched(true);
      try {
        const found = await trackOrdersByQuery(parsed.data.query);
        setResults(found);
      } catch {
        setResults([]);
        setError(t.track.notFound);
      } finally {
        setLoading(false);
      }
    },
    [t.track.notFound]
  );

  // Auto-load orders from URL param or frictionless saved phone session
  useEffect(() => {
    const phone = getSavedCustomerPhone();
    setSavedPhone(phone);

    if (initialQuery) {
      setQuery(initialQuery);
      performSearch(initialQuery);
    } else if (phone) {
      setQuery(phone);
      performSearch(phone);
    }
  }, [initialQuery, performSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(query);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-12 sm:px-6">
      <div className="border-b border-black/10 pb-6 dark:border-white/10">
        <h1 className="text-3xl font-black tracking-tight text-[#121214] dark:text-white">
          {t.track.title}
        </h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{t.track.subtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            dir="ltr"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.track.placeholder}
            className="w-full rounded-sm border border-black/15 bg-white py-2.5 pe-3 ps-9 font-mono text-sm font-bold tracking-wide focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#141417] dark:focus:border-white"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-sm bg-[#121214] px-6 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#121214]"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{t.track.searching}</span>
            </>
          ) : (
            <span>{t.track.searchBtn}</span>
          )}
        </button>
      </form>

      {savedPhone && (
        <div className="mt-2.5 flex items-center gap-2 text-xs text-neutral-500">
          <span>{t.track.savedPhoneLabel}</span>
          <button
            type="button"
            dir="ltr"
            onClick={() => {
              setQuery(savedPhone);
              performSearch(savedPhone);
            }}
            className="font-mono font-bold text-[#121214] underline dark:text-white"
          >
            {savedPhone}
          </button>
        </div>
      )}

      {!isSupabaseConfigured() && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <span>{t.track.demoHint}</span>
          {['0795123456', 'MA-2026-4821', 'MA-2026-5104', 'MAC-2026-7319'].map((sample) => (
            <button
              key={sample}
              type="button"
              dir="ltr"
              onClick={() => {
                setQuery(sample);
                performSearch(sample);
              }}
              className="rounded-sm border border-black/12 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#121214] hover:border-[#121214] dark:border-white/15 dark:bg-[#141417] dark:text-white"
            >
              {sample}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-6 flex items-center gap-2 border border-red-500/30 bg-red-500/10 p-3.5 text-xs font-semibold text-red-600 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {hasSearched && !loading && results.length === 0 && !error && (
        <div className="mt-8 border border-dashed border-black/15 p-10 text-center text-xs text-neutral-500 dark:border-white/15">
          {t.track.notFound}
        </div>
      )}

      {results.length > 0 && (
        <div className="mt-8 space-y-6">
          {results.map((result) => {
            const activeStepIndex = ORDER_STATUS_STEPS.findIndex((s) => s.id === result.status);

            return (
              <div
                key={result.order_code}
                className="border border-black/15 bg-white dark:border-white/15 dark:bg-[#141417]"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 bg-[#f7f7f5] px-6 py-4 dark:border-white/10 dark:bg-[#0d0d0f]">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-neutral-500">
                      <span>
                        {result.order_kind === 'custom'
                          ? t.track.orderTypeCustom
                          : t.track.orderTypeStandard}
                      </span>
                      <span>•</span>
                      <span>{result.payment_method === 'cliq' ? 'CliQ' : t.cart.cod}</span>
                    </div>
                    <h2 className="mt-0.5 font-mono text-lg font-black tracking-wider">
                      {result.order_code}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      {locale === 'ar' ? result.summary_ar : result.summary_en}
                    </p>
                  </div>

                  <div className="text-end">
                    <div className="text-[11px] text-neutral-500">{t.track.totalAmount}</div>
                    <div className="text-lg font-black tabular-nums">
                      {formatJod(result.total_jod, locale)}
                    </div>
                    <div className="mt-0.5 inline-flex items-center gap-1 text-xs text-neutral-600 dark:text-neutral-400">
                      {result.delivery_option === 'yarmouk_university' ? (
                        <>
                          <GraduationCap className="h-3.5 w-3.5" />
                          <span>{locale === 'ar' ? 'جامعة اليرموك' : 'Yarmouk Univ.'}</span>
                        </>
                      ) : (
                        <>
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{getGovernorateLabel(result.governorate, locale)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-6">
                  {result.status === 'cancelled' ? (
                    <div className="border border-red-500/30 bg-red-500/10 p-3 text-center text-xs font-bold text-red-600 dark:text-red-300">
                      {t.track.cancelled}
                    </div>
                  ) : (
                    <ol className="space-y-5">
                      {ORDER_STATUS_STEPS.map((step, idx) => {
                        const Icon = STEP_ICONS[step.id];
                        const isCompleted = idx <= activeStepIndex;
                        const isCurrent = idx === activeStepIndex;

                        return (
                          <li key={step.id} className="relative flex items-start gap-4">
                            {idx < ORDER_STATUS_STEPS.length - 1 && (
                              <span
                                className={`absolute start-4 top-9 h-8 w-px ${
                                  idx < activeStepIndex
                                    ? 'bg-[#121214] dark:bg-white'
                                    : 'bg-black/15 dark:bg-white/15'
                                }`}
                              />
                            )}

                            <div
                              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border ${
                                isCurrent
                                  ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                                  : isCompleted
                                    ? 'border-[#121214] bg-white text-[#121214] dark:border-white dark:bg-[#141417] dark:text-white'
                                    : 'border-black/15 bg-[#f7f7f5] text-neutral-400 dark:border-white/15 dark:bg-[#0d0d0f]'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>

                            <div className="pt-0.5">
                              <h3
                                className={`text-sm font-bold ${
                                  isCompleted
                                    ? 'text-[#121214] dark:text-white'
                                    : 'text-neutral-400'
                                }`}
                              >
                                {locale === 'ar' ? step.ar : step.en}
                              </h3>
                              <p className="mt-0.5 text-xs text-neutral-500">
                                {locale === 'ar' ? step.desc_ar : step.desc_en}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}

                  <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-black/10 pt-4 text-[11px] text-neutral-500 dark:border-white/10">
                    <span>
                      {t.track.placedOn}:{' '}
                      {new Date(result.created_at).toLocaleDateString(
                        locale === 'ar' ? 'ar-JO' : 'en-GB'
                      )}
                    </span>
                    <span>
                      {t.track.lastUpdated}:{' '}
                      {new Date(result.updated_at).toLocaleDateString(
                        locale === 'ar' ? 'ar-JO' : 'en-GB'
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-16">
          <div className="h-8 w-48 animate-pulse bg-black/10 dark:bg-white/10" />
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
