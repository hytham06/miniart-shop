'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  GraduationCap,
  KeyRound,
  MapPin,
  MessageCircle,
  Phone,
  Search,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  formatJod,
  getGovernorateLabel,
  normalizeJordanPhone,
  phoneToSyntheticEmail,
} from '@/lib/constants';
import type { CustomerProfile, CustomOrder, Order } from '@/types';

interface CustomersManagerProps {
  customers: CustomerProfile[];
  orders: Order[];
  customOrders: CustomOrder[];
}

export function CustomersManager({ customers, orders, customOrders }: CustomersManagerProps) {
  const { locale } = useApp();
  const [search, setSearch] = useState('');
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  // Combine registered/saved customers with any phones present in orders
  const mergedCustomers = useMemo(() => {
    const map = new Map<string, CustomerProfile>();
    for (const c of customers) {
      const key = normalizeJordanPhone(c.phone);
      if (key) map.set(key, c);
    }
    for (const o of orders) {
      const key = normalizeJordanPhone(o.customer_phone);
      if (key && !map.has(key)) {
        map.set(key, {
          id: `from-order-${o.id}`,
          phone: key,
          full_name: o.customer_name,
          default_delivery_option: o.delivery_option,
          default_governorate: o.governorate,
          default_address: o.address,
          default_pickup_gate: o.pickup_gate,
          created_at: o.created_at,
        });
      }
    }
    for (const c of customOrders) {
      const key = normalizeJordanPhone(c.customer_phone);
      if (key && !map.has(key)) {
        map.set(key, {
          id: `from-custom-${c.id}`,
          phone: key,
          full_name: c.customer_name,
          default_delivery_option: c.delivery_option,
          default_governorate: c.governorate,
          default_address: c.address,
          default_pickup_gate: c.pickup_gate,
          created_at: c.created_at,
        });
      }
    }
    return Array.from(map.values());
  }, [customers, orders, customOrders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return mergedCustomers;
    const normQ = normalizeJordanPhone(q);
    return mergedCustomers.filter((c) => {
      const normPhone = normalizeJordanPhone(c.phone);
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (normQ.length >= 3 && normPhone.includes(normQ))
      );
    });
  }, [mergedCustomers, search]);

  const copyAuthEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      window.setTimeout(() => setCopiedEmail(null), 1800);
    } catch {
      // ignore
    }
  };

  const formatWaPhone = (phone: string) => {
    const digits = normalizeJordanPhone(phone);
    return digits.startsWith('0') ? `962${digits.slice(1)}` : digits;
  };

  return (
    <div className="space-y-5">
      {/* Header + Search */}
      <div className="flex flex-col gap-3 border-b border-black/10 pb-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-extrabold text-[#121214] dark:text-white">
            {locale === 'ar'
              ? `العملاء (${mergedCustomers.length})`
              : `Customers (${mergedCustomers.length})`}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {locale === 'ar'
              ? 'ابحث برقم الهاتف أو الاسم لعرض طلبات العميل أو إعادة تعيين كلمة المرور.'
              : 'Search by phone or name to view customer orders or help reset their password.'}
          </p>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              locale === 'ar' ? 'ابحث برقم الهاتف (079...) أو الاسم' : 'Search phone (079...) or name'
            }
            className="w-full rounded-sm border border-black/15 bg-white py-2 pe-3 ps-9 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#141417] dark:focus:border-white"
          />
        </div>
      </div>

      {/* Password Reset Admin Guide */}
      <div className="flex items-start gap-2.5 border border-black/12 bg-white p-3.5 text-xs text-neutral-600 dark:border-white/12 dark:bg-[#141417] dark:text-neutral-300">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" />
        <div>
          <strong className="text-[#121214] dark:text-white">
            {locale === 'ar'
              ? 'إعادة تعيين كلمة مرور العميل (بدون تكلفة SMS):'
              : 'Resetting a Customer Password (Zero SMS Cost):'}
          </strong>{' '}
          {locale === 'ar'
            ? 'انسخ بريد الحساب البرمجي (96279xxxxxxx@customers.miniartshop.jo) بجانب رقم العميل، ثم افتح Supabase Dashboard → Authentication → Users، ابحث عن البريد وقم بتحديث كلمة المرور وإرسالها للعميل عبر واتساب.'
            : 'Copy the customer’s Auth identifier (96279xxxxxxx@customers.miniartshop.jo) below, open Supabase Dashboard → Authentication → Users, locate the user, set a temporary password, and share it over WhatsApp.'}
        </div>
      </div>

      {/* Customer Cards */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-black/15 py-12 text-center text-xs text-neutral-500 dark:border-white/15">
          {locale === 'ar' ? 'لا يوجد عملاء مطابقون للبحث.' : 'No customers match your search.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((customer) => {
            const normPhone = normalizeJordanPhone(customer.phone);
            const syntheticEmail = phoneToSyntheticEmail(normPhone);
            const custOrders = orders.filter(
              (o) => normalizeJordanPhone(o.customer_phone) === normPhone
            );
            const custCustomOrders = customOrders.filter(
              (c) => normalizeJordanPhone(c.customer_phone) === normPhone
            );
            const totalSpent =
              custOrders
                .filter((o) => o.status !== 'cancelled')
                .reduce((s, o) => s + Number(o.total_jod), 0) +
              custCustomOrders
                .filter((c) => c.status !== 'cancelled')
                .reduce((s, c) => s + Number(c.total_jod), 0);

            return (
              <div
                key={customer.id}
                className="border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/[0.08] pb-4 dark:border-white/[0.08]">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#121214] dark:text-white">
                      {customer.full_name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-neutral-500">
                      <a
                        href={`tel:${normPhone}`}
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span dir="ltr" className="font-mono font-bold text-[#121214] dark:text-neutral-200">
                          {normPhone}
                        </span>
                      </a>
                      <a
                        href={`https://wa.me/${formatWaPhone(normPhone)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </a>
                      {customer.default_delivery_option === 'yarmouk_university' ? (
                        <span className="inline-flex items-center gap-1">
                          <GraduationCap className="h-3.5 w-3.5" />
                          <span>
                            {locale === 'ar' ? 'جامعة اليرموك' : 'Yarmouk Univ.'}
                            {customer.default_pickup_gate ? ` — ${customer.default_pickup_gate}` : ''}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>
                            {getGovernorateLabel(customer.default_governorate, locale)}
                            {customer.default_address ? ` — ${customer.default_address}` : ''}
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Synthetic Auth Email for Supabase Password Reset */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-neutral-500">Supabase Auth ID:</span>
                      <code
                        dir="ltr"
                        className="rounded-sm bg-[#f7f7f5] px-2 py-0.5 font-mono text-[11px] dark:bg-[#0d0d0f]"
                      >
                        {syntheticEmail}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyAuthEmail(syntheticEmail)}
                        className="inline-flex items-center gap-1 rounded-sm border border-black/15 px-2 py-0.5 text-[10px] font-bold hover:border-[#121214] dark:border-white/15"
                      >
                        {copiedEmail === syntheticEmail ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            <span>{locale === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>{locale === 'ar' ? 'نسخ' : 'Copy'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="text-end text-xs">
                    <div className="text-neutral-500">
                      {custOrders.length + custCustomOrders.length}{' '}
                      {locale === 'ar' ? 'طلب' : 'orders'}
                    </div>
                    <div className="mt-0.5 text-base font-black tabular-nums">
                      {formatJod(totalSpent, locale)}
                    </div>
                  </div>
                </div>

                {/* Customer's Orders List */}
                {custOrders.length + custCustomOrders.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {custOrders.map((o) => (
                      <div
                        key={o.id}
                        className="border border-black/10 bg-[#f7f7f5] px-3 py-1.5 text-[11px] dark:border-white/10 dark:bg-[#0d0d0f]"
                      >
                        <span className="font-mono font-bold">{o.order_code}</span>
                        <span className="mx-1.5 text-neutral-400">•</span>
                        <span>{formatJod(o.total_jod, locale)}</span>
                        <span className="mx-1.5 text-neutral-400">•</span>
                        <span className="font-semibold">{o.status}</span>
                      </div>
                    ))}
                    {custCustomOrders.map((c) => (
                      <div
                        key={c.id}
                        className="border border-black/10 bg-[#f7f7f5] px-3 py-1.5 text-[11px] dark:border-white/10 dark:bg-[#0d0d0f]"
                      >
                        <span className="font-mono font-bold">{c.order_code}</span>
                        <span className="mx-1.5 text-neutral-400">•</span>
                        <span>{c.custom_text}</span>
                        <span className="mx-1.5 text-neutral-400">•</span>
                        <span>{formatJod(c.total_jod, locale)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
