'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  Instagram,
  Loader2,
  MessageCircle,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  ARTWORK_TYPE_PRICES,
  CLIQ_NUMBER_DEFAULT,
  formatJod,
  getGovernorateLabel,
  JORDAN_GOVERNORATES,
  normalizeJordanPhone,
} from '@/lib/constants';
import {
  createCustomOrder,
  getSavedCustomerPhone,
  lookupCustomerByPhone,
  uploadImageToStorage,
  validateImageFile,
} from '@/lib/store-service';
import { customOrderSchema } from '@/lib/validators';
import type {
  ArtworkType,
  CustomOrder,
  DeliveryOption,
  GovernorateId,
  PaymentMethod,
} from '@/types';

function CustomOrderContent() {
  const { locale, t, settings, showToast } = useApp();
  const searchParams = useSearchParams();
  const refTitle = searchParams.get('ref') || '';

  const [customText, setCustomText] = useState(refTitle);
  const [artworkType, setArtworkType] = useState<ArtworkType>('cartoon');
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftCardMessage, setGiftCardMessage] = useState('');
  const [notes, setNotes] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>('yarmouk_university');
  const [governorate, setGovernorate] = useState<GovernorateId>('irbid');
  const [address, setAddress] = useState('');
  const [pickupGate, setPickupGate] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [returningBanner, setReturningBanner] = useState(false);

  const [referenceUrl, setReferenceUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedOrder, setSubmittedOrder] = useState<CustomOrder | null>(null);
  const [copiedIg, setCopiedIg] = useState(false);
  const [copiedCliq, setCopiedCliq] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  const cliqNumber = settings.cliq_number || CLIQ_NUMBER_DEFAULT;
  const flatFee = Number(settings.flat_delivery_fee_jod ?? 2);

  useEffect(() => {
    const savedPhone = getSavedCustomerPhone();
    if (!savedPhone) return;
    lookupCustomerByPhone(savedPhone).then((profile) => {
      if (profile) {
        setCustomerPhone(profile.phone);
        setCustomerName((prev) => prev || profile.full_name);
        setDeliveryOption(profile.default_delivery_option);
        if (profile.default_governorate) {
          setGovernorate(profile.default_governorate as GovernorateId);
        }
        if (profile.default_address) setAddress((prev) => prev || profile.default_address);
        if (profile.default_pickup_gate) setPickupGate((prev) => prev || profile.default_pickup_gate);
        setReturningBanner(true);
      }
    });
  }, []);

  const handlePhoneChange = (val: string) => {
    setCustomerPhone(val);
    const normalized = normalizeJordanPhone(val);
    if (normalized.length === 10) {
      lookupCustomerByPhone(normalized).then((profile) => {
        if (profile) {
          setCustomerName((prev) => prev || profile.full_name);
          setDeliveryOption(profile.default_delivery_option);
          if (profile.default_governorate) {
            setGovernorate(profile.default_governorate as GovernorateId);
          }
          if (profile.default_address) setAddress((prev) => prev || profile.default_address);
          if (profile.default_pickup_gate) {
            setPickupGate((prev) => prev || profile.default_pickup_gate);
          }
          setReturningBanner(true);
        }
      });
    }
  };

  const artworkBasePrice = ARTWORK_TYPE_PRICES[artworkType];
  const deliveryFee = deliveryOption === 'yarmouk_university' ? 0 : flatFee;
  const totalJod = artworkBasePrice + deliveryFee;

  const selectedTypeLabel =
    artworkType === 'cartoon'
      ? t.custom.typeCartoon
      : artworkType === 'calligraphy'
        ? t.custom.typeCalligraphy
        : t.custom.typeMixed;

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadImageToStorage(file, 'custom-references');
      setReferenceUrl(url);
      showToast(
        locale === 'ar' ? 'تم إرفاق الصورة المرجعية' : 'Reference image uploaded',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSelectReceipt = (file: File | undefined) => {
    if (!file) return;
    setReceiptError(null);
    const err = validateImageFile(file);
    if (err) {
      setReceiptError(err);
      return;
    }
    if (receiptPreview && receiptPreview.startsWith('blob:')) {
      URL.revokeObjectURL(receiptPreview);
    }
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const buildOrderSummaryText = (code?: string) => {
    const deliveryLine =
      deliveryOption === 'yarmouk_university'
        ? `${locale === 'ar' ? 'الاستلام' : 'Pickup'}: ${t.cart.yarmoukPickup}${
            pickupGate ? ` — ${pickupGate}` : ''
          }${pickupTime ? ` (${pickupTime})` : ''}`
        : `${locale === 'ar' ? 'التوصيل' : 'Delivery'}: ${getGovernorateLabel(governorate, locale)}${
            address ? ` — ${address}` : ''
          }`;

    const lines = [
      `MiniArt Shop — ${locale === 'ar' ? 'طلب لوحة مخصصة' : 'Custom Painting Request'}`,
      code ? `Order ID: ${code}` : null,
      `${locale === 'ar' ? 'الاسم / الفكرة' : 'Name / Idea'}: ${customText || '—'}`,
      `${locale === 'ar' ? 'النوع' : 'Style'}: ${selectedTypeLabel}`,
      `${locale === 'ar' ? 'تغليف هدية' : 'Gift Wrap'}: ${
        giftWrap ? (locale === 'ar' ? 'نعم (مجاناً)' : 'Yes (Free)') : locale === 'ar' ? 'لا' : 'No'
      }`,
      giftWrap && giftCardMessage
        ? `${locale === 'ar' ? 'البطاقة' : 'Card'}: "${giftCardMessage}"`
        : null,
      notes ? `${locale === 'ar' ? 'ملاحظات' : 'Notes'}: ${notes}` : null,
      customerName ? `${locale === 'ar' ? 'العميل' : 'Customer'}: ${customerName}` : null,
      customerPhone ? `${locale === 'ar' ? 'الهاتف' : 'Phone'}: ${customerPhone}` : null,
      deliveryLine,
      `${locale === 'ar' ? 'الدفع' : 'Payment'}: ${
        paymentMethod === 'cod' ? t.cart.cod : `CliQ (${cliqNumber})`
      }`,
      `${locale === 'ar' ? 'الإجمالي' : 'Total'}: ${formatJod(totalJod, locale)}`,
    ].filter(Boolean);

    return lines.join('\n');
  };

  const handleCopyForInstagram = async () => {
    const text = buildOrderSummaryText(submittedOrder?.order_code);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIg(true);
      showToast(t.custom.copiedForIg, 'success');
      window.setTimeout(() => setCopiedIg(false), 2400);
    } catch {
      showToast('Copy failed', 'error');
    }
  };

  const handleCopyCliq = async () => {
    try {
      await navigator.clipboard.writeText(cliqNumber);
      setCopiedCliq(true);
      window.setTimeout(() => setCopiedCliq(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setReceiptError(null);

    const parsed = customOrderSchema.safeParse({
      customer_name: customerName,
      customer_phone: customerPhone,
      delivery_option: deliveryOption,
      governorate,
      address,
      pickup_gate: pickupGate,
      pickup_time: pickupTime,
      payment_method: paymentMethod,
      custom_text: customText,
      artwork_type: artworkType,
      gift_wrap: giftWrap,
      gift_card_message: giftCardMessage,
      notes,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        nextErrors[String(issue.path[0] || 'form')] = issue.message;
      }
      setErrors(nextErrors);
      showToast(
        locale === 'ar' ? 'يرجى استكمال الحقول المطلوبة' : 'Please fill required fields',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      let receiptUrl: string | null = null;
      if (parsed.data.payment_method === 'cliq' && receiptFile) {
        const uploaded = await uploadImageToStorage(receiptFile, 'receipts');
        receiptUrl = uploaded.url;
      }

      const created = await createCustomOrder({
        customer_name: parsed.data.customer_name,
        customer_phone: parsed.data.customer_phone,
        delivery_option: parsed.data.delivery_option,
        governorate:
          parsed.data.delivery_option === 'yarmouk_university'
            ? 'irbid'
            : parsed.data.governorate,
        address: parsed.data.address || '',
        pickup_gate: parsed.data.pickup_gate || '',
        pickup_time: parsed.data.pickup_time || '',
        payment_method: parsed.data.payment_method,
        receipt_image_url: receiptUrl,
        custom_text: parsed.data.custom_text,
        artwork_type: parsed.data.artwork_type,
        size_id: 'standard',
        size_label_ar: 'قياسي',
        size_label_en: 'Standard',
        reference_image_url: referenceUrl,
        gift_wrap: parsed.data.gift_wrap,
        gift_card_message: parsed.data.gift_card_message || '',
        notes: parsed.data.notes || '',
        base_price_jod: artworkBasePrice,
        gift_wrap_fee_jod: 0,
        delivery_fee_jod: deliveryFee,
        total_jod: Number(totalJod.toFixed(2)),
      });
      setSubmittedOrder(created);
      showToast(t.custom.successTitle, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
    buildOrderSummaryText(submittedOrder?.order_code)
  )}`;

  const artworkOptions = [
    {
      id: 'cartoon' as const,
      title: t.custom.typeCartoon,
      desc: t.custom.typeCartoonDesc,
      price: ARTWORK_TYPE_PRICES.cartoon,
    },
    {
      id: 'calligraphy' as const,
      title: t.custom.typeCalligraphy,
      desc: t.custom.typeCalligraphyDesc,
      price: ARTWORK_TYPE_PRICES.calligraphy,
    },
    {
      id: 'mixed' as const,
      title: t.custom.typeMixed,
      desc: locale === 'ar' ? 'رسم شخصية كرتونية مع كتابة الاسم' : 'Cartoon character + custom name',
      price: ARTWORK_TYPE_PRICES.mixed,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 lg:px-8">
      <div className="border-b border-black/10 pb-6 dark:border-white/10">
        <h1 className="text-3xl font-black tracking-tight text-[#121214] dark:text-white">
          {t.custom.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
          {locale === 'ar'
            ? 'اكتب الاسم أو الفكرة، اختر النوع، وأرفق صورة مرجعية إذا وجدت. تسليم مجاني داخل جامعة اليرموك أو توصيل بـ 2 د.أ لكل الأردن.'
            : 'Enter your name or idea, choose the style, and attach an optional reference photo. Free Yarmouk University pickup or 2 JOD delivery across Jordan.'}
        </p>
      </div>

      {submittedOrder ? (
        <div className="mx-auto mt-10 max-w-lg border border-black/15 bg-white p-8 text-center dark:border-white/15 dark:bg-[#141417]">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-3 text-xl font-black text-[#121214] dark:text-white">
            {t.custom.successTitle}
          </h2>
          <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
            {t.custom.successDesc}
          </p>

          <div className="mt-6 border border-black/10 bg-[#f7f7f5] p-4 dark:border-white/10 dark:bg-[#0d0d0f]">
            <span className="text-[11px] text-neutral-500">{t.cart.orderCodeLabel}</span>
            <div className="mt-1 font-mono text-xl font-black tracking-wider">
              {submittedOrder.order_code}
            </div>
            <div className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {submittedOrder.custom_text} — {formatJod(submittedOrder.total_jod, locale)}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-sm bg-emerald-700 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <MessageCircle className="h-4 w-4" />
              {t.custom.whatsappSummary}
            </a>
            <button
              type="button"
              onClick={handleCopyForInstagram}
              className="flex items-center justify-center gap-2 rounded-sm border border-black/15 px-4 py-2.5 text-xs font-bold dark:border-white/15"
            >
              <Instagram className="h-4 w-4" />
              {copiedIg ? t.cart.copied : t.cart.copyInstagramDm}
            </button>
            <Link
              href={`/track?q=${encodeURIComponent(submittedOrder.order_code)}`}
              className="flex items-center justify-center rounded-sm bg-[#121214] px-4 py-3 text-xs font-bold text-white dark:bg-white dark:text-[#121214]"
            >
              {t.cart.trackNow}
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Form */}
          <div className="space-y-6 lg:col-span-7">
            <div className="border border-black/12 bg-white p-6 dark:border-white/12 dark:bg-[#141417]">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-neutral-500">
                {t.custom.stepArtwork}
              </h2>

              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-bold">{t.custom.customTextLabel} *</label>
                <input
                  type="text"
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder={t.custom.customTextPlaceholder}
                  className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3.5 py-2.5 text-sm focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] dark:focus:border-white"
                />
                {errors.custom_text && (
                  <p className="mt-1 text-xs text-red-500">{errors.custom_text}</p>
                )}
              </div>

              {/* Artwork Type Selector (Direct Transparent Pricing, No Size Selector) */}
              <div className="mt-5">
                <label className="mb-2 block text-xs font-bold">{t.custom.artworkTypeLabel}</label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {artworkOptions.map((opt) => {
                    const active = artworkType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setArtworkType(opt.id)}
                        className={`flex flex-col justify-between rounded-sm border p-3.5 text-start transition-colors ${
                          active
                            ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                            : 'border-black/12 bg-[#f7f7f5] hover:border-[#121214] dark:border-white/15 dark:bg-[#0d0d0f] dark:hover:border-white'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold">{opt.title}</div>
                          <div className="mt-1 text-[11px] opacity-75">{opt.desc}</div>
                        </div>
                        <div className="mt-3 text-sm font-black tabular-nums">
                          {formatJod(opt.price, locale)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Estimated Turnaround Time */}
                <div className="mt-3 flex items-center gap-2 border border-black/10 bg-[#f7f7f5] px-3 py-2 text-xs text-neutral-700 dark:border-white/10 dark:bg-[#0d0d0f] dark:text-neutral-300">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                  <span>
                    <strong>
                      {locale === 'ar' ? 'مدة التجهيز المتوقعة:' : 'Estimated turnaround:'}
                    </strong>{' '}
                    {locale === 'ar'
                      ? settings.custom_turnaround_text
                      : settings.custom_turnaround_en}
                  </span>
                </div>
              </div>

              {/* Reference Image */}
              <div className="mt-5">
                <label className="mb-2 block text-xs font-bold">{t.custom.referenceLabel}</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  className="hidden"
                />

                {referenceUrl ? (
                  <div className="flex items-center gap-4 border border-black/12 bg-[#f7f7f5] p-3 dark:border-white/12 dark:bg-[#0d0d0f]">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden bg-white">
                      <Image
                        src={referenceUrl}
                        alt="Reference preview"
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 text-xs">
                      <p className="font-semibold">
                        {locale === 'ar' ? 'الصورة المرجعية جاهزة' : 'Reference attached'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setReferenceUrl(null)}
                        className="mt-1.5 inline-flex items-center gap-1 text-red-600 hover:underline dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t.custom.removeImage}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileUpload(e.dataTransfer.files?.[0]);
                    }}
                    disabled={uploading}
                    className="flex w-full flex-col items-center justify-center rounded-sm border border-dashed border-black/25 bg-[#f7f7f5] px-4 py-6 text-center transition-colors hover:border-[#121214] dark:border-white/25 dark:bg-[#0d0d0f] dark:hover:border-white"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span className="mt-2 text-xs text-neutral-500">{t.custom.uploading}</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-5 w-5 text-neutral-500" />
                        <span className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                          {t.custom.referenceHint}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Free Gift Wrap & Card (0 JOD) */}
              <div className="mt-5 border border-black/15 bg-[#f7f7f5] p-4 dark:border-white/15 dark:bg-[#0d0d0f]">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs font-bold text-[#121214] dark:text-white">
                    <Gift className="h-4 w-4 shrink-0" />
                    <span>{t.custom.giftWrapLabel}</span>
                    <span className="border border-emerald-700/40 bg-emerald-600/10 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-300">
                      {locale === 'ar' ? 'مجاناً' : 'FREE'}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={giftWrap}
                    onChange={(e) => setGiftWrap(e.target.checked)}
                    className="h-4 w-4 accent-[#121214] dark:accent-white"
                  />
                </label>
                <AnimatePresence initial={false}>
                  {giftWrap && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-3">
                        <label className="mb-1 block text-[11px] font-semibold text-neutral-500">
                          {locale === 'ar' ? 'رسالة البطاقة' : 'Card Message'}
                        </label>
                        <textarea
                          rows={2}
                          value={giftCardMessage}
                          onChange={(e) => setGiftCardMessage(e.target.value)}
                          placeholder={t.custom.giftCardPlaceholder}
                          className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#141417]"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="mt-5">
                <label className="mb-1.5 block text-xs font-bold">{t.custom.notesLabel}</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.custom.notesPlaceholder}
                  className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3.5 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f]"
                />
              </div>
            </div>

            {/* Customer, Delivery & Payment Details */}
            <div className="space-y-4 border border-black/12 bg-white p-6 dark:border-white/12 dark:bg-[#141417]">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-neutral-500">
                {t.custom.customerInfo}
              </h2>

              {returningBanner && (
                <div className="border border-emerald-600/30 bg-emerald-600/10 px-3 py-2 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  {t.cart.welcomeBack}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">{t.cart.phone} *</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    placeholder={t.cart.phonePlaceholder}
                    className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
                  />
                  {errors.customer_phone && (
                    <p className="mt-1 text-[11px] text-red-500">{errors.customer_phone}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">{t.cart.fullName} *</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t.cart.fullNamePlaceholder}
                    className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
                  />
                  {errors.customer_name && (
                    <p className="mt-1 text-[11px] text-red-500">{errors.customer_name}</p>
                  )}
                </div>
              </div>

              {/* Delivery Option */}
              <div className="space-y-2">
                <span className="block text-xs font-bold">{t.cart.deliveryOptionLabel}</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryOption('yarmouk_university')}
                    className={`flex items-center justify-between rounded-sm border p-3 text-start text-xs transition-colors ${
                      deliveryOption === 'yarmouk_university'
                        ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                        : 'border-black/15 bg-[#f7f7f5] dark:border-white/15 dark:bg-[#0d0d0f]'
                    }`}
                  >
                    <span className="font-bold">{t.cart.yarmoukPickup}</span>
                    <span className="shrink-0 font-bold">{t.cart.free}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryOption('jordan_delivery')}
                    className={`flex items-center justify-between rounded-sm border p-3 text-start text-xs transition-colors ${
                      deliveryOption === 'jordan_delivery'
                        ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                        : 'border-black/15 bg-[#f7f7f5] dark:border-white/15 dark:bg-[#0d0d0f]'
                    }`}
                  >
                    <span className="font-bold">{t.cart.jordanDelivery}</span>
                    <span className="shrink-0 font-bold">{formatJod(flatFee, locale)}</span>
                  </button>
                </div>
              </div>

              {deliveryOption === 'yarmouk_university' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold">{t.cart.pickupGateLabel}</label>
                    <input
                      type="text"
                      value={pickupGate}
                      onChange={(e) => setPickupGate(e.target.value)}
                      placeholder={t.cart.pickupGatePlaceholder}
                      className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">{t.cart.pickupTimeLabel}</label>
                    <input
                      type="text"
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                      placeholder={t.cart.pickupTimePlaceholder}
                      className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold">{t.cart.governorate} *</label>
                    <select
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value as GovernorateId)}
                      className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
                    >
                      {JORDAN_GOVERNORATES.map((gov) => (
                        <option key={gov.id} value={gov.id}>
                          {locale === 'ar' ? gov.ar : gov.en}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">{t.cart.address} *</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={t.cart.addressPlaceholder}
                      className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
                    />
                    {errors.address && (
                      <p className="mt-1 text-[11px] text-red-500">{errors.address}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Payment Method */}
              <div className="space-y-2 pt-1">
                <span className="block text-xs font-bold">{t.cart.paymentMethod}</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`rounded-sm border p-3 text-start text-xs transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                        : 'border-black/15 bg-[#f7f7f5] dark:border-white/15 dark:bg-[#0d0d0f]'
                    }`}
                  >
                    <div className="font-bold">{t.cart.cod}</div>
                    <div className="mt-0.5 text-[11px] opacity-75">{t.cart.codDesc}</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cliq')}
                    className={`rounded-sm border p-3 text-start text-xs transition-colors ${
                      paymentMethod === 'cliq'
                        ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                        : 'border-black/15 bg-[#f7f7f5] dark:border-white/15 dark:bg-[#0d0d0f]'
                    }`}
                  >
                    <div className="font-bold">{t.cart.cliq}</div>
                    <div className="mt-0.5 text-[11px] opacity-75">
                      {t.cart.cliqDesc}: <span dir="ltr" className="font-mono font-bold">{cliqNumber}</span>
                    </div>
                  </button>
                </div>

                {paymentMethod === 'cliq' && (
                  <div className="space-y-3 border border-black/12 bg-[#f7f7f5] p-3.5 dark:border-white/12 dark:bg-[#0d0d0f]">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-neutral-500">{t.cart.cliqDesc}</div>
                        <div dir="ltr" className="font-mono text-base font-black">
                          {cliqNumber}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyCliq}
                        className="inline-flex items-center gap-1 rounded-sm border border-black/15 bg-white px-3 py-1.5 text-[11px] font-bold dark:border-white/15 dark:bg-[#141417]"
                      >
                        {copiedCliq ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedCliq ? t.cart.copied : t.cart.cliqCopy}</span>
                      </button>
                    </div>

                    <input
                      ref={receiptInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSelectReceipt(e.target.files?.[0])}
                      className="hidden"
                    />
                    {receiptPreview ? (
                      <div className="flex items-center gap-3 border border-black/12 bg-white p-2 dark:border-white/12 dark:bg-[#141417]">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden">
                          <Image
                            src={receiptPreview}
                            alt="CliQ Receipt"
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptFile(null);
                            setReceiptPreview(null);
                          }}
                          className="text-xs text-red-600 hover:underline dark:text-red-400"
                        >
                          {t.custom.removeImage}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => receiptInputRef.current?.click()}
                        className="flex w-full items-center justify-center gap-2 rounded-sm border border-dashed border-black/25 bg-white py-2.5 text-[11px] font-semibold dark:border-white/25 dark:bg-[#141417]"
                      >
                        <UploadCloud className="h-4 w-4" />
                        <span>{t.cart.cliqReceiptHint}</span>
                      </button>
                    )}
                    {receiptError && <p className="text-[11px] text-red-500">{receiptError}</p>}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-20 space-y-5 border border-black/12 bg-white p-6 dark:border-white/12 dark:bg-[#141417]">
              <div className="flex flex-col items-center justify-center border border-black/10 bg-[#f7f7f5] p-6 dark:border-white/10 dark:bg-[#0d0d0f]">
                <div className="relative flex aspect-square w-44 flex-col items-center justify-center overflow-hidden border border-black/15 bg-white p-4 text-center shadow-sm dark:border-white/15 dark:bg-[#18181c]">
                  {referenceUrl && (
                    <Image
                      src={referenceUrl}
                      alt="Preview"
                      fill
                      sizes="176px"
                      className="object-cover opacity-25"
                    />
                  )}
                  <p className="relative z-10 break-words text-base font-black text-[#121214] dark:text-white">
                    {customText || (locale === 'ar' ? 'اسمك هنا' : 'Your Name')}
                  </p>
                  <span className="relative z-10 mt-1 text-[10px] font-semibold text-neutral-500">
                    {selectedTypeLabel}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  {t.custom.liveSummary}
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-neutral-600 dark:text-neutral-400">
                      {selectedTypeLabel}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatJod(artworkBasePrice, locale)}
                    </span>
                  </div>
                  {giftWrap && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>{t.custom.giftWrapFee}</span>
                      <span className="font-bold">{locale === 'ar' ? 'مجاناً' : 'FREE'}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-neutral-600 dark:text-neutral-400">{t.custom.delivery}</span>
                    <span className="font-bold tabular-nums">
                      {deliveryFee === 0 ? t.cart.free : formatJod(deliveryFee, locale)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-black/10 pt-3 text-base font-black dark:border-white/10">
                    <span>{t.custom.estimatedTotal}</span>
                    <span className="tabular-nums">{formatJod(totalJod, locale)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#121214] py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#121214]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{t.custom.submitting}</span>
                    </>
                  ) : (
                    <span>
                      {t.custom.submitCommission} — {formatJod(totalJod, locale)}
                    </span>
                  )}
                </button>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-sm border border-black/15 px-3 py-2.5 text-xs font-bold hover:border-[#121214] dark:border-white/15 dark:hover:border-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{t.custom.whatsappSummary}</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyForInstagram}
                    className="flex items-center justify-center gap-1.5 rounded-sm border border-black/15 px-3 py-2.5 text-xs font-bold hover:border-[#121214] dark:border-white/15 dark:hover:border-white"
                  >
                    {copiedIg ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>{t.cart.copied}</span>
                      </>
                    ) : (
                      <>
                        <Instagram className="h-3.5 w-3.5" />
                        <span>{t.custom.instagramDm}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export default function CustomOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16">
          <div className="h-8 w-56 animate-pulse bg-black/10 dark:bg-white/10" />
        </div>
      }
    >
      <CustomOrderContent />
    </Suspense>
  );
}
