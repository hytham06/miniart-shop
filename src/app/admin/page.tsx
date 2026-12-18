'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BarChart3,
  ImagePlus,
  Loader2,
  LogOut,
  Package,
  Palette,
  Settings,
  ShoppingBag,
  Tag,
  Users,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatJod } from '@/lib/constants';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  fetchAllCustomers,
  fetchAllCustomOrders,
  fetchAllOrders,
  fetchFeedbackItems,
  fetchGiftBundles,
  fetchProducts,
  fetchPromoCodes,
  verifyAdminSession,
} from '@/lib/store-service';
import { ProductManager } from '@/components/admin/ProductManager';
import { OrdersManager } from '@/components/admin/OrdersManager';
import { CustomersManager } from '@/components/admin/CustomersManager';
import { ReviewsManager } from '@/components/admin/ReviewsManager';
import { StorefrontToolsManager } from '@/components/admin/StorefrontToolsManager';
import { SiteSettingsForm } from '@/components/admin/SiteSettingsForm';
import type {
  CustomerProfile,
  CustomOrder,
  FeedbackItem,
  GiftBundle,
  Order,
  Product,
  PromoCode,
} from '@/types';

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'custom'
  | 'reviews'
  | 'tools'
  | 'customers'
  | 'settings';

export default function AdminPage() {
  const { locale, t, refreshStoreData, showToast } = useApp();
  const router = useRouter();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customOrders, setCustomOrders] = useState<CustomOrder[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [adminBundles, setAdminBundles] = useState<GiftBundle[]>([]);
  const [adminReviews, setAdminReviews] = useState<FeedbackItem[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoadingAdminData(true);
    try {
      const results = await Promise.allSettled([
        fetchProducts({ fallbackWhenEmpty: false }),
        fetchAllOrders(),
        fetchAllCustomOrders(),
        fetchAllCustomers(),
        fetchPromoCodes(),
        fetchGiftBundles(),
        fetchFeedbackItems(),
      ]);

      const [prodRes, ordRes, custOrdRes, custRes, promoRes, bundleRes, revRes] = results;

      if (prodRes.status === 'fulfilled') setAdminProducts(prodRes.value);
      if (ordRes.status === 'fulfilled') setOrders(ordRes.value);
      if (custOrdRes.status === 'fulfilled') setCustomOrders(custOrdRes.value);
      if (custRes.status === 'fulfilled') setCustomers(custRes.value);
      if (promoRes.status === 'fulfilled') setPromos(promoRes.value);
      if (bundleRes.status === 'fulfilled') setAdminBundles(bundleRes.value);
      if (revRes.status === 'fulfilled') setAdminReviews(revRes.value);

      const firstErr = results.find((r) => r.status === 'rejected') as
        | PromiseRejectedResult
        | undefined;
      if (firstErr) {
        showToast(
          firstErr.reason instanceof Error
            ? firstErr.reason.message
            : 'Some admin data could not be loaded',
          'error'
        );
      }
    } finally {
      setLoadingAdminData(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    verifyAdminSession().then(({ authorized: ok, email }) => {
      if (!active) return;
      if (!ok) {
        router.replace('/admin/login');
        return;
      }
      setAuthorized(true);
      setAdminEmail(email);
      setCheckingAuth(false);
    });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (authorized) {
      loadDashboardData();
    }
  }, [authorized, loadDashboardData]);

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    } else {
      window.sessionStorage.removeItem('miniart_demo_admin');
    }
    router.replace('/admin/login');
  };

  const analytics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const validCustom = customOrders.filter((c) => c.status !== 'cancelled');
    const totalRevenue =
      validOrders.reduce((s, o) => s + Number(o.total_jod), 0) +
      validCustom.reduce((s, c) => s + Number(c.total_jod), 0);
    const pendingCustom = customOrders.filter(
      (c) => c.status === 'reviewing' || c.status === 'preparing'
    ).length;
    const reviewingOrdersCount = orders.filter((o) => o.status === 'reviewing').length;
    const reviewingCustomCount = customOrders.filter((c) => c.status === 'reviewing').length;
    const lowStockItems = adminProducts.filter((p) => p.stock_count <= 3 || !p.is_available);

    return {
      totalOrdersCount: orders.length + customOrders.length,
      totalRevenue,
      pendingCustom,
      reviewingOrdersCount,
      reviewingCustomCount,
      lowStockItems,
    };
  }, [orders, customOrders, adminProducts]);

  if (checkingAuth || !authorized) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
      </div>
    );
  }

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    alertCount?: number;
  }> = [
    { id: 'products', label: t.admin.tabProducts, icon: Package, badge: adminProducts.length },
    {
      id: 'orders',
      label: t.admin.tabOrders,
      icon: ShoppingBag,
      badge: orders.length,
      alertCount: analytics.reviewingOrdersCount,
    },
    {
      id: 'custom',
      label: t.admin.tabCustom,
      icon: Palette,
      badge: customOrders.length,
      alertCount: analytics.reviewingCustomCount,
    },
    {
      id: 'reviews',
      label: locale === 'ar' ? 'آراء العملاء' : 'Reviews',
      icon: ImagePlus,
      badge: adminReviews.length,
    },
    {
      id: 'tools',
      label: locale === 'ar' ? 'الخصومات والباقات' : 'Promos & Bundles',
      icon: Tag,
      badge: promos.length + adminBundles.length,
    },
    { id: 'customers', label: t.admin.tabCustomers, icon: Users, badge: customers.length },
    { id: 'overview', label: t.admin.tabOverview, icon: BarChart3 },
    { id: 'settings', label: t.admin.tabSettings, icon: Settings },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 pb-5 dark:border-white/10">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-[#121214] dark:text-white">
            {t.admin.title}
          </h1>
          <p className="mt-1 text-xs text-neutral-500">{adminEmail || t.admin.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 rounded-sm border border-black/15 px-3.5 py-2 text-xs font-bold text-neutral-700 hover:border-red-600 hover:text-red-600 dark:border-white/15 dark:text-neutral-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t.admin.signOut}</span>
        </button>
      </div>

      {/* Sharp Tab Bar with Reviewing Orders Alert Counter */}
      <div className="no-scrollbar mt-5 flex gap-1 overflow-x-auto border-b border-black/10 dark:border-white/10">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-colors ${
                active
                  ? 'border-[#121214] text-[#121214] dark:border-white dark:text-white'
                  : 'border-transparent text-neutral-500 hover:text-[#121214] dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {typeof tab.alertCount === 'number' && tab.alertCount > 0 ? (
                <span
                  title={locale === 'ar' ? 'طلبات قيد المراجعة' : 'Orders under review'}
                  className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-sm bg-red-600 px-1.5 font-mono text-[10px] font-black text-white"
                >
                  {tab.alertCount}
                </span>
              ) : typeof tab.badge === 'number' ? (
                <span className="font-mono text-[11px] opacity-70">({tab.badge})</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {loadingAdminData && orders.length === 0 ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
          </div>
        ) : activeTab === 'overview' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]">
                <div className="text-[11px] font-bold text-neutral-500">{t.admin.totalOrders}</div>
                <div className="mt-2 text-3xl font-black tabular-nums">
                  {analytics.totalOrdersCount}
                </div>
              </div>

              <div className="border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]">
                <div className="text-[11px] font-bold text-neutral-500">{t.admin.totalRevenue}</div>
                <div className="mt-2 text-3xl font-black tabular-nums">
                  {formatJod(analytics.totalRevenue, locale)}
                </div>
              </div>

              <div className="border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]">
                <div className="text-[11px] font-bold text-neutral-500">
                  {t.admin.pendingCustom}
                </div>
                <div className="mt-2 text-3xl font-black tabular-nums">
                  {analytics.pendingCustom}
                </div>
              </div>

              <div className="border border-black/12 bg-white p-5 dark:border-white/12 dark:bg-[#141417]">
                <div className="text-[11px] font-bold text-neutral-500">{t.admin.lowStock}</div>
                <div className="mt-2 text-3xl font-black tabular-nums text-amber-600 dark:text-amber-400">
                  {analytics.lowStockItems.length}
                </div>
              </div>
            </div>

            {analytics.lowStockItems.length > 0 && (
              <div className="border border-amber-500/35 bg-amber-500/5 p-5">
                <h3 className="flex items-center gap-2 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  {t.admin.lowStock}
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {analytics.lowStockItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab('products')}
                      className="rounded-sm border border-black/15 bg-white px-3 py-1 text-xs font-bold hover:border-[#121214] dark:border-white/15 dark:bg-[#141417]"
                    >
                      {locale === 'ar' ? item.title_ar : item.title_en} ({item.stock_count})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : activeTab === 'products' ? (
          <ProductManager products={adminProducts} onRefresh={loadDashboardData} />
        ) : activeTab === 'orders' ? (
          <OrdersManager
            mode="standard"
            orders={orders}
            customOrders={customOrders}
            onRefresh={loadDashboardData}
          />
        ) : activeTab === 'custom' ? (
          <OrdersManager
            mode="custom"
            orders={orders}
            customOrders={customOrders}
            onRefresh={loadDashboardData}
          />
        ) : activeTab === 'reviews' ? (
          <ReviewsManager
            items={adminReviews}
            onItemsChange={setAdminReviews}
            onSyncStore={refreshStoreData}
          />
        ) : activeTab === 'tools' ? (
          <StorefrontToolsManager
            promos={promos}
            bundles={adminBundles}
            onPromosChange={setPromos}
            onBundlesChange={setAdminBundles}
            onSyncStore={refreshStoreData}
          />
        ) : activeTab === 'customers' ? (
          <CustomersManager
            customers={customers}
            orders={orders}
            customOrders={customOrders}
          />
        ) : (
          <SiteSettingsForm />
        )}
      </div>
    </div>
  );
}
