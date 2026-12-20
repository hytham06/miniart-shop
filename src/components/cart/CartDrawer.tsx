'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Instagram,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  CLIQ_NUMBER_DEFAULT,
  formatJod,
  getGovernorateLabel,
  JORDAN_GOVERNORATES,
  normalizeJordanPhone,
} from '@/lib/constants';
import {
  createStandardOrder,
  getSavedCustomerPhone,
  lookupCustomerByPhone,
  uploadImageToStorage,
  validateImageFile,
  validatePromoCode,
} from '@/lib/store-service';
import { checkoutSchema } from '@/lib/validators';
import type { DeliveryOption, GovernorateId, Order, PaymentMethod, PromoCode } from '@/types';

type DrawerView = 'bag' | 'checkout' | 'confirmed';

export const CartDrawer = React.memo(function CartDrawer() {
  const { cartOpen } = useApp();
  return <AnimatePresence>{cartOpen ? <CartDrawerContent key="cart-drawer" /> : null}</AnimatePresence>;
});

function CartDrawerContent() {
  const {
    locale,
    t,
    cart,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    clearCart,
    settings,
    showToast,
  } = useApp();

  const [view, setView] = useState<DrawerView>('bag');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>('yarmouk_university');
  const [governorate, setGovernorate] = useState<GovernorateId>('irbid');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [pickupGate, setPickupGate] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');

  // Free Gift Wrap & Card
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');

  // Promo Code state
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [applyingPromo, setApplyingPromo] = useState(false);

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  const [returningBanner, setReturningBanner] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedCliq, setCopiedCliq] = useState(false);
  const [copiedIg, setCopiedIg] = useState(false);

  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const cliqNumber = settings.cliq_number || CLIQ_NUMBER_DEFAULT;
  const flatFee = Number(settings.flat_delivery_fee_jod ?? 2.5);

  useEffect(() => {
    if (!cartOpen) return;
    const savedPhone = getSavedCustomerPhone();
    if (!savedPhone || customerPhone) return;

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
  }, [cartOpen, customerPhone]);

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

  const deliveryFee = useMemo(() => {
    if (cart.length === 0) return 0;
    return deliveryOption === 'yarmouk_university' ? 0 : flatFee;
  }, [cart.length, deliveryOption, flatFee]);

  const discountJod = useMemo(() => {
    if (!appliedPromo || cartSubtotal <= 0) return 0;
    return Number(((cartSubtotal * appliedPromo.discount_percent) / 100).toFixed(2));
  }, [appliedPromo, cartSubtotal]);

  const totalJod = Math.max(0, cartSubtotal - discountJod + deliveryFee);

  const handleApplyPromo = async () => {
    setPromoError(null);
    if (!promoInput.trim()) return;
    setApplyingPromo(true);
    try {
      const found = await validatePromoCode(promoInput);
      if (!found) {
        setPromoError(
          locale === 'ar' ? 'كود الخصم غير صالح أو منتهي.' : 'Invalid or inactive promo code.'
        );
        return;
      }
      setAppliedPromo(found);
      setPromoInput('');
      showToast(
        locale === 'ar'
          ? `تم تطبيق كود الخصم ${found.code} (-${found.discount_percent}%)`
          : `Promo ${found.code} applied (-${found.discount_percent}%)`,
        'success'
      );
    } finally {
      setApplyingPromo(false);
    }
  };

  const clearReceipt = () => {
    if (receiptPreview && receiptPreview.startsWith('blob:')) {
      URL.revokeObjectURL(receiptPreview);
    }
    setReceiptPreview(null);
    setReceiptFile(null);
    setReceiptError(null);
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

  const closeDrawer = () => {
    setCartOpen(false);
    if (view === 'confirmed') {
      window.setTimeout(() => {
        setView('bag');
        setConfirmedOrder(null);
      }, 240);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setReceiptError(null);

    const parsed = checkoutSchema.safeParse({
      customer_name: customerName,
      customer_phone: customerPhone,
      delivery_option: deliveryOption,
      governorate,
      address,
      pickup_gate: pickupGate,
      pickup_time: pickupTime,
      notes,
      payment_method: paymentMethod,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      let receiptUrl: string | null = null;
      if (parsed.data.payment_method === 'cliq' && receiptFile) {
        const uploaded = await uploadImageToStorage(receiptFile, 'receipts');
        receiptUrl = uploaded.url;
      }

      const created = await createStandardOrder({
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
        notes: parsed.data.notes || '',
        gift_wrap: giftWrap,
        gift_message: giftWrap ? giftMessage.trim() : '',
        promo_code: appliedPromo?.code || '',
        discount_jod: discountJod,
        payment_method: parsed.data.payment_method,
        receipt_image_url: receiptUrl,
        items: cart.map((item) => ({
          product_id: item.productId,
          title_ar: item.title_ar,
          title_en: item.title_en,
          variant_label_ar: item.variantLabel_ar,
          variant_label_en: item.variantLabel_en,
          unit_price_jod: item.unitPrice,
          quantity: item.quantity,
          image_url: item.image_url,
        })),
        subtotal_jod: Number(cartSubtotal.toFixed(2)),
        delivery_fee_jod: Number(deliveryFee.toFixed(2)),
        total_jod: Number(totalJod.toFixed(2)),
      });

      setConfirmedOrder(created);
      clearCart();
      clearReceipt();
      setGiftWrap(false);
      setGiftMessage('');
      setAppliedPromo(null);
      setNotes('');
      setView('confirmed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to place order', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const buildOrderSummaryText = (order: Order) => {
    const deliveryLine =
      order.delivery_option === 'yarmouk_university'
        ? `${locale === 'ar' ? 'الاستلام' : 'Pickup'}: ${t.cart.yarmoukPickup}${
            order.pickup_gate ? ` — ${order.pickup_gate}` : ''
          }${order.pickup_time ? ` (${order.pickup_time})` : ''}`
        : `${locale === 'ar' ? 'التوصيل' : 'Delivery'}: ${getGovernorateLabel(
            order.governorate,
            locale
          )} — ${order.address}`;

    const lines = [
      `MiniArt Shop (@${settings.instagram_handle})`,
      `${locale === 'ar' ? 'رقم الطلب' : 'Order ID'}: ${order.order_code}`,
      `${locale === 'ar' ? 'الاسم' : 'Name'}: ${order.customer_name}`,
      `${locale === 'ar' ? 'الهاتف' : 'Phone'}: ${order.customer_phone}`,
      deliveryLine,
      `${locale === 'ar' ? 'الدفع' : 'Payment'}: ${
        order.payment_method === 'cod' ? t.cart.cod : `CliQ (${cliqNumber})`
      }`,
      order.gift_wrap
        ? `${locale === 'ar' ? 'تغليف هدية' : 'Gift Wrap'}: ${locale === 'ar' ? 'نعم (مجاناً)' : 'Yes (Free)'}${
            order.gift_message ? ` — "${order.gift_message}"` : ''
          }`
        : null,
      order.promo_code
        ? `${locale === 'ar' ? 'كود الخصم' : 'Promo'}: ${order.promo_code} (-${formatJod(
            order.discount_jod || 0,
            locale
          )})`
        : null,
      ``,
      ...order.items.map(
        (i) =>
          `- ${locale === 'ar' ? i.title_ar : i.title_en} (${
            locale === 'ar' ? i.variant_label_ar : i.variant_label_en
          }) x ${i.quantity} = ${formatJod(i.unit_price_jod * i.quantity, locale)}`
      ),
      ``,
      `${locale === 'ar' ? 'الإجمالي' : 'Total'}: ${formatJod(order.total_jod, locale)}`,
    ].filter(Boolean);
    return lines.join('\n');
  };

  const copyText = async (text: string, setter: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      window.setTimeout(() => setter(false), 1800);
    } catch {
      // ignore
    }
  };

  const slideOffset = locale === 'ar' ? '-100%' : '100%';

  return (
    <motion.div
      key="cart-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={closeDrawer}
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t.cart.title}
    >
      <motion.aside
        initial={{ x: slideOffset }}
        animate={{ x: 0 }}
        exit={{ x: slideOffset }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        style={{ willChange: 'transform' }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-s border-[#686E4E]/20 bg-[#F5F1EB] shadow-2xl dark:border-[#D9A7B0]/20 dark:bg-[#161813]"
      >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-black/10 px-5 py-4 dark:border-white/10">
              <div className="flex items-center gap-2">
                {view === 'checkout' && (
                  <button
                    type="button"
                    onClick={() => setView('bag')}
                    className="flex h-7 w-7 items-center justify-center rounded-sm border border-black/12 dark:border-white/15"
                    aria-label={t.cart.backToCart}
                  >
                    {locale === 'ar' ? (
                      <ArrowRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowLeft className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <h2 className="text-sm font-extrabold text-[#121214] dark:text-white">
                  {view === 'checkout'
                    ? t.cart.checkoutTitle
                    : view === 'confirmed'
                      ? t.cart.orderConfirmed
                      : t.cart.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label={t.product.close}
                className="flex h-8 w-8 items-center justify-center rounded-sm border border-black/12 text-neutral-600 hover:text-[#121214] dark:border-white/15 dark:text-neutral-300 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {view === 'confirmed' && confirmedOrder ? (
                <div className="flex flex-col items-center py-4 text-center">
                  <CheckCircle2 className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="mt-3 text-lg font-black text-[#121214] dark:text-white">
                    {t.cart.orderConfirmed}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">{t.cart.orderCodeLabel}</p>

                  <div className="mt-2 flex items-center gap-2 rounded-sm border border-black/15 bg-white px-4 py-2 dark:border-white/15 dark:bg-[#16161a]">
                    <span className="font-mono text-base font-black tracking-wider text-[#121214] dark:text-white">
                      {confirmedOrder.order_code}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(confirmedOrder.order_code, setCopiedCode)}
                      className="inline-flex items-center gap-1 rounded-sm border border-black/12 px-2 py-0.5 text-[11px] font-bold dark:border-white/15"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          {t.cart.copied}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          {t.cart.copyCode}
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-4 w-full space-y-1.5 border border-black/12 bg-white p-4 text-start text-xs dark:border-white/12 dark:bg-[#16161a]">
                    <div className="flex justify-between">
                      <span className="text-neutral-500">{t.cart.deliveryOptionLabel}</span>
                      <span className="font-bold">
                        {confirmedOrder.delivery_option === 'yarmouk_university'
                          ? t.cart.yarmoukPickup
                          : getGovernorateLabel(confirmedOrder.governorate, locale)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">{t.cart.paymentMethod}</span>
                      <span className="font-bold">
                        {confirmedOrder.payment_method === 'cod'
                          ? t.cart.cod
                          : `CliQ (${cliqNumber})`}
                      </span>
                    </div>
                    {confirmedOrder.gift_wrap && (
                      <div className="flex justify-between">
                        <span className="text-neutral-500">
                          {locale === 'ar' ? 'تغليف هدية' : 'Gift Wrap'}
                        </span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {locale === 'ar' ? 'مجاناً' : 'Free'}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-black/10 pt-2 font-black dark:border-white/10">
                      <span>{t.cart.total}</span>
                      <span className="tabular-nums">
                        {formatJod(confirmedOrder.total_jod, locale)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex w-full flex-col gap-2">
                    <a
                      href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
                        buildOrderSummaryText(confirmedOrder)
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-2 rounded-sm bg-emerald-700 px-5 py-3 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{t.cart.sendWhatsapp}</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        copyText(buildOrderSummaryText(confirmedOrder), setCopiedIg);
                        showToast(t.custom.copiedForIg, 'success');
                      }}
                      className="flex items-center justify-center gap-2 rounded-sm border border-black/15 bg-white px-5 py-2.5 text-xs font-bold text-[#121214] dark:border-white/15 dark:bg-[#16161a] dark:text-white"
                    >
                      {copiedIg ? <Check className="h-3.5 w-3.5" /> : <Instagram className="h-3.5 w-3.5" />}
                      <span>{copiedIg ? t.cart.copied : t.cart.copyInstagramDm}</span>
                    </button>

                    <Link
                      href={`/track?q=${encodeURIComponent(confirmedOrder.order_code)}`}
                      onClick={closeDrawer}
                      className="flex items-center justify-center rounded-sm bg-[#121214] px-5 py-2.5 text-xs font-bold text-white dark:bg-white dark:text-[#121214]"
                    >
                      {t.cart.trackNow}
                    </Link>
                  </div>
                </div>
              ) : cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <ShoppingBag className="h-8 w-8 text-neutral-400" />
                  <h3 className="mt-3 text-sm font-bold text-[#121214] dark:text-white">
                    {t.cart.emptyTitle}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">{t.cart.emptyDesc}</p>
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="mt-5 rounded-sm bg-[#121214] px-5 py-2.5 text-xs font-bold text-white dark:bg-white dark:text-[#121214]"
                  >
                    {t.cart.browseGallery}
                  </button>
                </div>
              ) : view === 'bag' ? (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div
                      key={item.key}
                      className="flex gap-3 border-b border-black/10 pb-3 dark:border-white/10"
                    >
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-sm bg-white dark:bg-[#16161a]">
                        <Image
                          src={item.image_url}
                          alt={locale === 'ar' ? item.title_ar : item.title_en}
                          fill
                          loading="lazy"
                          decoding="async"
                          sizes="80px"
                          className="object-cover"
                        />
                      </div>

                      <div className="flex flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold text-[#121214] dark:text-white">
                              {locale === 'ar' ? item.title_ar : item.title_en}
                            </h4>
                            <p className="text-[11px] text-neutral-500">
                              {locale === 'ar' ? item.variantLabel_ar : item.variantLabel_en}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            aria-label="Remove item"
                            className="text-neutral-400 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center border border-black/15 bg-white dark:border-white/15 dark:bg-[#16161a]">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, -1)}
                              aria-label="Decrease quantity"
                              className="flex h-9 w-9 items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 sm:h-7 sm:w-7"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[28px] text-center text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, 1)}
                              aria-label="Increase quantity"
                              className="flex h-9 w-9 items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 sm:h-7 sm:w-7"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="text-xs font-extrabold tabular-nums">
                            {formatJod(item.unitPrice * item.quantity, locale)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Promo Code Input */}
                  <div className="border border-black/12 bg-white p-3.5 dark:border-white/12 dark:bg-[#16161a]">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold">
                      <Tag className="h-3.5 w-3.5 text-neutral-500" />
                      <span>{locale === 'ar' ? 'كود الخصم' : 'Promo Code'}</span>
                    </div>
                    {appliedPromo ? (
                      <div className="flex items-center justify-between border border-emerald-600/35 bg-emerald-600/10 px-3 py-2 text-xs">
                        <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
                          {appliedPromo.code} (-{appliedPromo.discount_percent}%)
                        </span>
                        <button
                          type="button"
                          onClick={() => setAppliedPromo(null)}
                          className="text-[11px] font-bold text-red-600 hover:underline dark:text-red-400"
                        >
                          {locale === 'ar' ? 'إزالة' : 'Remove'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value.toUpperCase());
                            setPromoError(null);
                          }}
                          placeholder="YU10"
                          className="min-h-[44px] flex-1 rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 font-mono text-base uppercase focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] sm:min-h-[38px] sm:text-xs"
                        />
                        <button
                          type="button"
                          disabled={applyingPromo || !promoInput.trim()}
                          onClick={handleApplyPromo}
                          className="min-h-[44px] rounded-sm bg-[#121214] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-[#121214] sm:min-h-[38px]"
                        >
                          {applyingPromo
                            ? '...'
                            : locale === 'ar'
                              ? 'تطبيق'
                              : 'Apply'}
                        </button>
                      </div>
                    )}
                    {promoError && <p className="mt-1.5 text-[11px] text-red-500">{promoError}</p>}
                  </div>

                  {/* Delivery Selector in Bag */}
                  <div className="space-y-2 pt-1">
                    <span className="block text-xs font-bold text-[#121214] dark:text-white">
                      {t.cart.deliveryOptionLabel}
                    </span>

                    <button
                      type="button"
                      onClick={() => setDeliveryOption('yarmouk_university')}
                      className={`flex w-full items-center justify-between rounded-sm border p-3 text-start text-xs transition-colors ${
                        deliveryOption === 'yarmouk_university'
                          ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                          : 'border-black/15 bg-white dark:border-white/15 dark:bg-[#16161a]'
                      }`}
                    >
                      <span className="font-bold">{t.cart.yarmoukPickup}</span>
                      <span className="shrink-0 font-bold">{t.cart.yarmoukPickupFee}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeliveryOption('jordan_delivery')}
                      className={`flex w-full items-center justify-between rounded-sm border p-3 text-start text-xs transition-colors ${
                        deliveryOption === 'jordan_delivery'
                          ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                          : 'border-black/15 bg-white dark:border-white/15 dark:bg-[#16161a]'
                      }`}
                    >
                      <span className="font-bold">{t.cart.jordanDelivery}</span>
                      <span className="shrink-0 font-bold">{formatJod(flatFee, locale)}</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Checkout Form */
                <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
                  {returningBanner && (
                    <div className="border border-emerald-600/30 bg-emerald-600/10 px-3 py-2 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                      {t.cart.welcomeBack}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-bold">{t.cart.phone} *</label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={customerPhone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder={t.cart.phonePlaceholder}
                      className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#16161a]"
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
                      className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#16161a]"
                    />
                    {errors.customer_name && (
                      <p className="mt-1 text-[11px] text-red-500">{errors.customer_name}</p>
                    )}
                  </div>

                  {/* Delivery Options */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold">{t.cart.deliveryOptionLabel}</span>
                    <div className="grid grid-cols-1 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryOption('yarmouk_university')}
                        className={`flex items-center justify-between rounded-sm border p-3 text-start text-xs transition-colors ${
                          deliveryOption === 'yarmouk_university'
                            ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                            : 'border-black/15 bg-white dark:border-white/15 dark:bg-[#16161a]'
                        }`}
                      >
                        <span className="font-bold">{t.cart.yarmoukPickup}</span>
                        <span className="shrink-0 font-bold">{t.cart.yarmoukPickupFee}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryOption('jordan_delivery')}
                        className={`flex items-center justify-between rounded-sm border p-3 text-start text-xs transition-colors ${
                          deliveryOption === 'jordan_delivery'
                            ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                            : 'border-black/15 bg-white dark:border-white/15 dark:bg-[#16161a]'
                        }`}
                      >
                        <span className="font-bold">{t.cart.jordanDelivery}</span>
                        <span className="shrink-0 font-bold">{formatJod(flatFee, locale)}</span>
                      </button>
                    </div>
                  </div>

                  {deliveryOption === 'yarmouk_university' ? (
                    <div className="space-y-3 border border-black/10 bg-white p-3.5 dark:border-white/10 dark:bg-[#16161a]">
                      <div>
                        <label className="mb-1 block text-xs font-bold">
                          {t.cart.pickupGateLabel}
                        </label>
                        <input
                          type="text"
                          value={pickupGate}
                          onChange={(e) => setPickupGate(e.target.value)}
                          placeholder={t.cart.pickupGatePlaceholder}
                          className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold">
                          {t.cart.pickupTimeLabel}
                        </label>
                        <input
                          type="text"
                          value={pickupTime}
                          onChange={(e) => setPickupTime(e.target.value)}
                          placeholder={t.cart.pickupTimePlaceholder}
                          className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 border border-black/10 bg-white p-3.5 dark:border-white/10 dark:bg-[#16161a]">
                      <div>
                        <label className="mb-1 block text-xs font-bold">
                          {t.cart.governorate} *
                        </label>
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
                        <textarea
                          rows={2}
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder={t.cart.addressPlaceholder}
                          className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f]"
                        />
                        {errors.address && (
                          <p className="mt-1 text-[11px] text-red-500">{errors.address}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Free Gift Wrap & Card (0 JOD) */}
                  <div className="border border-black/15 bg-white p-3.5 dark:border-white/15 dark:bg-[#16161a]">
                    <label className="flex cursor-pointer items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-xs font-bold text-[#121214] dark:text-white">
                        <Gift className="h-4 w-4 shrink-0" />
                        <span>
                          {locale === 'ar' ? 'تغليف هدية مع بطاقة' : 'Gift Wrap & Card'}
                        </span>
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
                              value={giftMessage}
                              onChange={(e) => setGiftMessage(e.target.value)}
                              placeholder={
                                locale === 'ar'
                                  ? 'اكتب رسالتك لنخطّها على بطاقة الإهداء...'
                                  : 'Write your message for the handwritten gift card...'
                              }
                              className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f]"
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Payment Options */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold">{t.cart.paymentMethod}</span>
                    <div className="grid grid-cols-1 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cod')}
                        className={`rounded-sm border p-3 text-start transition-colors ${
                          paymentMethod === 'cod'
                            ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                            : 'border-black/15 bg-white dark:border-white/15 dark:bg-[#16161a]'
                        }`}
                      >
                        <div className="text-xs font-bold">{t.cart.cod}</div>
                        <div className="mt-0.5 text-[11px] opacity-75">{t.cart.codDesc}</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cliq')}
                        className={`rounded-sm border p-3 text-start transition-colors ${
                          paymentMethod === 'cliq'
                            ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                            : 'border-black/15 bg-white dark:border-white/15 dark:bg-[#16161a]'
                        }`}
                      >
                        <div className="text-xs font-bold">{t.cart.cliq}</div>
                        <div className="mt-0.5 text-[11px] opacity-75">
                          {t.cart.cliqDesc}: <span dir="ltr" className="font-mono font-bold">{cliqNumber}</span>
                        </div>
                      </button>
                    </div>

                    {paymentMethod === 'cliq' && (
                      <div className="space-y-3 border border-black/15 bg-white p-3.5 dark:border-white/15 dark:bg-[#16161a]">
                        <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-2.5 dark:border-white/10">
                          <div>
                            <div className="text-[11px] text-neutral-500">{t.cart.cliqDesc}</div>
                            <div
                              dir="ltr"
                              className="font-mono text-base font-black tracking-wider text-[#121214] dark:text-white"
                            >
                              {cliqNumber}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(cliqNumber, setCopiedCliq)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-sm border border-black/15 px-3.5 py-2 text-xs font-bold hover:border-[#121214] dark:border-white/20"
                          >
                            {copiedCliq ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                <span>{t.cart.copied}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>{t.cart.cliqCopy}</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[11px] font-bold">
                            {t.cart.cliqReceiptLabel}
                          </label>
                          <input
                            ref={receiptInputRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleSelectReceipt(e.target.files?.[0])}
                            className="hidden"
                          />

                          {receiptPreview ? (
                            <div className="flex items-center gap-3 border border-black/12 bg-[#f7f7f5] p-2 dark:border-white/12 dark:bg-[#0d0d0f]">
                              <div className="relative h-14 w-14 shrink-0 overflow-hidden bg-white">
                                <Image
                                  src={receiptPreview}
                                  alt="CliQ receipt preview"
                                  fill
                                  sizes="56px"
                                  className="object-cover"
                                />
                              </div>
                              <div className="flex-1 text-[11px]">
                                <div className="truncate font-semibold">{receiptFile?.name}</div>
                                <button
                                  type="button"
                                  onClick={clearReceipt}
                                  className="mt-1 text-red-600 hover:underline dark:text-red-400"
                                >
                                  {t.custom.removeImage}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => receiptInputRef.current?.click()}
                              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm border border-dashed border-black/25 bg-[#f7f7f5] px-3 py-3 text-xs font-semibold text-neutral-600 hover:border-[#121214] dark:border-white/25 dark:bg-[#0d0d0f] dark:text-neutral-300"
                            >
                              <UploadCloud className="h-4 w-4" />
                              <span>{t.cart.cliqReceiptHint}</span>
                            </button>
                          )}

                          {receiptError && (
                            <p className="mt-1 text-[11px] text-red-500">{receiptError}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold">{t.cart.notes}</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t.cart.notesPlaceholder}
                      className="w-full rounded-sm border border-black/15 bg-white px-3 py-2 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#16161a]"
                    />
                  </div>
                </form>
              )}
            </div>

            {/* Footer Totals */}
            {cart.length > 0 && view !== 'confirmed' && (
              <div className="border-t border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#141417]">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                    <span>{t.cart.subtotal}</span>
                    <span className="font-semibold tabular-nums">
                      {formatJod(cartSubtotal, locale)}
                    </span>
                  </div>
                  {appliedPromo && discountJod > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>
                        {locale === 'ar'
                          ? `الخصم (${appliedPromo.code} -${appliedPromo.discount_percent}%)`
                          : `Discount (${appliedPromo.code} -${appliedPromo.discount_percent}%)`}
                      </span>
                      <span className="font-bold tabular-nums">
                        -{formatJod(discountJod, locale)}
                      </span>
                    </div>
                  )}
                  {giftWrap && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>{locale === 'ar' ? 'تغليف هدية وبطاقة' : 'Gift Wrap & Card'}</span>
                      <span className="font-bold">{locale === 'ar' ? 'مجاناً' : 'FREE'}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                    <span>{t.cart.deliveryFee}</span>
                    <span className="font-semibold tabular-nums">
                      {deliveryFee === 0 ? t.cart.free : formatJod(deliveryFee, locale)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-black/10 pt-2.5 text-sm font-black text-[#121214] dark:border-white/10 dark:text-white">
                    <span>{t.cart.total}</span>
                    <span className="tabular-nums">{formatJod(totalJod, locale)}</span>
                  </div>
                </div>

                {view === 'bag' ? (
                  <button
                    key="btn-proceed-checkout"
                    type="button"
                    onClick={() => setView('checkout')}
                    className="mt-4 min-h-[46px] w-full rounded-sm bg-[#121214] py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-[#121214]"
                  >
                    {t.cart.proceedCheckout}
                  </button>
                ) : (
                  <button
                    key="btn-place-order"
                    type="submit"
                    form="checkout-form"
                    disabled={submitting}
                    className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-sm bg-[#121214] py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#121214]"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>{t.cart.placingOrder}</span>
                      </>
                    ) : (
                      <span>
                        {t.cart.placeOrder} — {formatJod(totalJod, locale)}
                      </span>
                    )}
                  </button>
                )}
              </div>
            )}
          </motion.aside>
        </motion.div>
  );
}
