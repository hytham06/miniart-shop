'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  Clock,
  ExternalLink,
  Gift,
  GraduationCap,
  MapPin,
  MessageCircle,
  Phone,
  Receipt,
  Tag,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatJod, getGovernorateLabel, ORDER_STATUS_STEPS } from '@/lib/constants';
import { updateCustomOrderStatus, updateOrderStatus } from '@/lib/store-service';
import type { CustomOrder, Order, OrderStatus } from '@/types';

const STATUS_OPTIONS: Array<{ id: OrderStatus; ar: string; en: string }> = [
  ...ORDER_STATUS_STEPS.map((s) => ({ id: s.id as OrderStatus, ar: s.ar, en: s.en })),
  { id: 'cancelled', ar: 'ملغي', en: 'Cancelled' },
];

export function OrdersManager({
  mode,
  orders,
  customOrders,
  onRefresh,
}: {
  mode: 'standard' | 'custom';
  orders: Order[];
  customOrders: CustomOrder[];
  onRefresh: () => Promise<void>;
}) {
  const { locale, showToast } = useApp();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const handleStatusChange = async (
    kind: 'standard' | 'custom',
    id: string,
    status: OrderStatus
  ) => {
    setBusyId(id);
    try {
      if (kind === 'standard') {
        await updateOrderStatus(id, status);
      } else {
        await updateCustomOrderStatus(id, status);
      }
      await onRefresh();
      showToast(locale === 'ar' ? 'تم تحديث حالة الطلب' : 'Order status updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const formatWaPhone = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('0')) return `962${digits.slice(1)}`;
    if (digits.startsWith('962')) return digits;
    return `962${digits}`;
  };

  const renderDeliveryInfo = (
    deliveryOption: 'yarmouk_university' | 'jordan_delivery',
    governorate: string,
    address: string,
    pickupGate: string,
    pickupTime: string
  ) => {
    if (deliveryOption === 'yarmouk_university') {
      return (
        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-neutral-600 dark:text-neutral-300">
          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
            <GraduationCap className="h-3.5 w-3.5" />
            {locale === 'ar' ? 'جامعة اليرموك (تسليم مجاني)' : 'Yarmouk University (Free)'}
          </span>
          {pickupGate && <span>{pickupGate}</span>}
          {pickupTime && (
            <span className="inline-flex items-center gap-1 text-neutral-500">
              <Clock className="h-3 w-3" />
              {pickupTime}
            </span>
          )}
        </div>
      );
    }

    return (
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
        <span className="inline-flex items-center gap-1 font-semibold">
          <MapPin className="h-3.5 w-3.5" />
          {getGovernorateLabel(governorate, locale)}
        </span>
        {address && <span>— {address}</span>}
      </div>
    );
  };

  if (mode === 'standard') {
    if (orders.length === 0) {
      return (
        <div className="border border-dashed border-black/15 py-12 text-center text-xs text-neutral-500 dark:border-white/15">
          {locale === 'ar' ? 'لا توجد طلبات بعد.' : 'No store orders yet.'}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {orders.map((order) => (
          <div
            key={order.id}
            className="border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/[0.08] pb-4 dark:border-white/[0.08]">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-black">{order.order_code}</span>
                  <span className="text-neutral-400">•</span>
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                    {order.payment_method === 'cod'
                      ? locale === 'ar'
                        ? 'الدفع عند الاستلام'
                        : 'Cash on Delivery'
                      : locale === 'ar'
                        ? 'كليك (CliQ)'
                        : 'CliQ Transfer'}
                  </span>
                  {order.receipt_image_url && (
                    <button
                      type="button"
                      onClick={() => setPreviewImage(order.receipt_image_url)}
                      className="inline-flex items-center gap-1 rounded-sm border border-black/15 px-2 py-0.5 text-[11px] font-bold hover:border-[#121214] dark:border-white/20"
                    >
                      <Receipt className="h-3 w-3" />
                      <span>{locale === 'ar' ? 'عرض إيصال كليك' : 'View CliQ Receipt'}</span>
                    </button>
                  )}
                </div>

                <h3 className="mt-1.5 text-sm font-extrabold text-[#121214] dark:text-white">
                  {order.customer_name}
                </h3>

                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-neutral-500">
                  <a
                    href={`tel:${order.customer_phone}`}
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span dir="ltr">{order.customer_phone}</span>
                  </a>
                  <a
                    href={`https://wa.me/${formatWaPhone(order.customer_phone)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>

                {renderDeliveryInfo(
                  order.delivery_option,
                  order.governorate,
                  order.address,
                  order.pickup_gate,
                  order.pickup_time
                )}
              </div>

              <div className="flex flex-col items-end gap-2">
                <div className="text-end">
                  <span className="text-base font-black tabular-nums">
                    {formatJod(order.total_jod, locale)}
                  </span>
                  <div className="text-[10px] text-neutral-500">
                    {order.delivery_fee_jod === 0
                      ? locale === 'ar'
                        ? 'التوصيل: مجاني'
                        : 'Delivery: Free'
                      : `${locale === 'ar' ? 'التوصيل:' : 'Delivery:'} ${formatJod(order.delivery_fee_jod, locale)}`}
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-1">
                  {STATUS_OPTIONS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleStatusChange('standard', order.id, st.id)}
                      className={`rounded-sm border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        order.status === st.id
                          ? st.id === 'cancelled'
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                          : 'border-black/12 text-neutral-600 hover:border-[#121214] dark:border-white/15 dark:text-neutral-300'
                      }`}
                    >
                      {locale === 'ar' ? st.ar : st.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Order Items & Receipt Thumbnail */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {order.items.map((item, idx) => (
                <div
                  key={`${order.id}-${idx}`}
                  className="flex items-center gap-2.5 border border-black/10 bg-[#f7f7f5] px-2.5 py-2 text-xs dark:border-white/10 dark:bg-[#0d0d0f]"
                >
                  <div className="relative h-10 w-10 overflow-hidden bg-white">
                    <Image
                      src={item.image_url}
                      alt={item.title_en}
                      fill
                      sizes="40px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <div className="font-bold">
                      {locale === 'ar' ? item.title_ar : item.title_en} × {item.quantity}
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      {locale === 'ar' ? item.variant_label_ar : item.variant_label_en}
                    </div>
                  </div>
                </div>
              ))}

              {order.receipt_image_url && (
                <button
                  type="button"
                  onClick={() => setPreviewImage(order.receipt_image_url)}
                  className="group relative flex items-center gap-2 border border-black/15 bg-[#f7f7f5] px-2.5 py-2 text-xs hover:border-[#121214] dark:border-white/15 dark:bg-[#0d0d0f]"
                >
                  <div className="relative h-10 w-10 overflow-hidden bg-white">
                    <Image
                      src={order.receipt_image_url}
                      alt="CliQ Receipt"
                      fill
                      sizes="40px"
                      className="object-cover"
                    />
                  </div>
                  <div className="text-start">
                    <div className="font-bold">{locale === 'ar' ? 'إيصال كليك' : 'CliQ Receipt'}</div>
                    <div className="inline-flex items-center gap-1 text-[10px] text-neutral-500">
                      <ExternalLink className="h-2.5 w-2.5" />
                      {locale === 'ar' ? 'تكبير' : 'Enlarge'}
                    </div>
                  </div>
                </button>
              )}
            </div>

            {order.gift_wrap && (
              <div className="mt-3 flex items-start gap-2 border border-black/10 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/10 dark:bg-[#0d0d0f]">
                <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <span className="font-bold">
                    {locale === 'ar' ? 'تغليف هدية وبطاقة (مجاناً)' : 'Free Gift Wrap & Card'}
                  </span>
                  {order.gift_message && (
                    <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">
                      &ldquo;{order.gift_message}&rdquo;
                    </p>
                  )}
                </div>
              </div>
            )}

            {order.promo_code && (
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Tag className="h-3.5 w-3.5" />
                <span>
                  {order.promo_code} (-{formatJod(order.discount_jod || 0, locale)})
                </span>
              </div>
            )}

            {order.notes && (
              <p className="mt-3 text-xs text-neutral-500">
                <strong>{locale === 'ar' ? 'ملاحظات:' : 'Notes:'}</strong> {order.notes}
              </p>
            )}
          </div>
        ))}

        {previewImage && (
          <div
            onClick={() => setPreviewImage(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div className="relative aspect-square w-full max-w-lg overflow-hidden bg-white">
              <Image
                src={previewImage}
                alt="Receipt / Attachment Preview"
                fill
                sizes="512px"
                className="object-contain"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // Custom Commissions View
  if (customOrders.length === 0) {
    return (
      <div className="border border-dashed border-black/15 py-12 text-center text-xs text-neutral-500 dark:border-white/15">
        {locale === 'ar' ? 'لا توجد طلبات لوحات مخصصة بعد.' : 'No custom orders yet.'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {customOrders.map((c) => (
        <div
          key={c.id}
          className="border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex gap-4">
              {c.reference_image_url && (
                <button
                  type="button"
                  onClick={() => setPreviewImage(c.reference_image_url)}
                  className="group relative h-24 w-24 shrink-0 overflow-hidden border border-black/12 dark:border-white/12"
                >
                  <Image
                    src={c.reference_image_url}
                    alt="Reference"
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                  <span className="absolute bottom-1 end-1 bg-black/75 p-1 text-white">
                    <ExternalLink className="h-3 w-3" />
                  </span>
                </button>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-black">{c.order_code}</span>
                  <span className="text-neutral-400">•</span>
                  <span className="text-neutral-600 dark:text-neutral-400">
                    {c.artwork_type} / {locale === 'ar' ? c.size_label_ar : c.size_label_en}
                  </span>
                  <span className="text-neutral-400">•</span>
                  <span>{c.payment_method === 'cliq' ? 'CliQ' : locale === 'ar' ? 'عند الاستلام' : 'COD'}</span>
                  {c.receipt_image_url && (
                    <button
                      type="button"
                      onClick={() => setPreviewImage(c.receipt_image_url)}
                      className="inline-flex items-center gap-1 rounded-sm border border-black/15 px-2 py-0.5 text-[11px] font-bold dark:border-white/20"
                    >
                      <Receipt className="h-3 w-3" />
                      {locale === 'ar' ? 'إيصال كليك' : 'CliQ Receipt'}
                    </button>
                  )}
                  {c.gift_wrap && (
                    <span className="border border-black/15 px-1.5 py-0.5 text-[10px] font-bold dark:border-white/15">
                      {locale === 'ar' ? 'تغليف هدية' : 'Gift Wrap'}
                    </span>
                  )}
                </div>

                <h3 className="mt-1 text-sm font-extrabold">&ldquo;{c.custom_text}&rdquo;</h3>

                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-neutral-500">
                  <span className="font-semibold text-[#121214] dark:text-neutral-200">
                    {c.customer_name}
                  </span>
                  <a
                    href={`tel:${c.customer_phone}`}
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span dir="ltr">{c.customer_phone}</span>
                  </a>
                  <a
                    href={`https://wa.me/${formatWaPhone(c.customer_phone)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>

                {renderDeliveryInfo(
                  c.delivery_option,
                  c.governorate,
                  c.address,
                  c.pickup_gate,
                  c.pickup_time
                )}

                {c.gift_card_message && (
                  <p className="mt-2 border-s-2 border-black/20 ps-2.5 text-xs text-neutral-600 dark:border-white/20 dark:text-neutral-300">
                    {c.gift_card_message}
                  </p>
                )}
                {c.notes && <p className="mt-1.5 text-xs text-neutral-500">{c.notes}</p>}
              </div>
            </div>

            <div className="flex flex-col items-end gap-2">
              <span className="text-base font-black tabular-nums">
                {formatJod(c.total_jod, locale)}
              </span>
              <div className="flex flex-wrap justify-end gap-1">
                {STATUS_OPTIONS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleStatusChange('custom', c.id, st.id)}
                    className={`rounded-sm border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      c.status === st.id
                        ? st.id === 'cancelled'
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                        : 'border-black/12 text-neutral-600 hover:border-[#121214] dark:border-white/15 dark:text-neutral-300'
                    }`}
                  >
                    {locale === 'ar' ? st.ar : st.en}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}

      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="relative aspect-square w-full max-w-lg overflow-hidden bg-white">
            <Image
              src={previewImage}
              alt="Customer Attachment Full Preview"
              fill
              sizes="512px"
              className="object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
