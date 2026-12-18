'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SITE_SETTINGS } from '@/lib/constants';
import { getDictionary, type Translations } from '@/lib/i18n';
import { SEED_PRODUCTS } from '@/lib/seed-data';
import {
  fetchFeedbackItems,
  fetchGiftBundles,
  fetchProducts,
  fetchSiteSettings,
} from '@/lib/store-service';
import type {
  CartItem,
  FeedbackItem,
  GiftBundle,
  Locale,
  Product,
  ProductVariant,
  SiteSettings,
  ThemeMode,
} from '@/types';

interface ToastState {
  id: number;
  message: string;
  tone?: 'default' | 'success' | 'error';
}

interface AppContextValue {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  t: Translations;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;

  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;

  products: Product[];
  bundles: GiftBundle[];
  feedbackItems: FeedbackItem[];
  loadingProducts: boolean;
  settings: SiteSettings;
  refreshStoreData: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product, variant?: ProductVariant) => void;
  addBundleToCart: (bundle: GiftBundle) => void;
  updateCartQty: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;

  toast: ToastState | null;
  showToast: (message: string, tone?: ToastState['tone']) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const CART_STORAGE_KEY = 'miniart_cart_v1';
const THEME_STORAGE_KEY = 'miniart_theme';
const LOCALE_STORAGE_KEY = 'miniart_locale';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('ar');
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [bundles, setBundles] = useState<GiftBundle[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<FeedbackItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'default') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  // Hydrate persisted locale, theme, and cart safely on mount
  useEffect(() => {
    try {
      const savedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (savedLocale === 'en' || savedLocale === 'ar') {
        setLocaleState(savedLocale);
      }

      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setThemeState(savedTheme);
      } else if (document.documentElement.classList.contains('dark')) {
        setThemeState('dark');
      }

      const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setHydrated(true);
    }
  }, []);

  // Sync HTML attributes when locale changes
  useEffect(() => {
    const dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    if (hydrated) {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
      } catch {
        // ignore
      }
    }
  }, [locale, hydrated]);

  // Sync dark class when theme changes
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (hydrated) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // ignore
      }
    }
  }, [theme, hydrated]);

  // Persist cart
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart, hydrated]);

  const refreshStoreData = useCallback(async () => {
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }

    const task = (async () => {
      setLoadingProducts(true);
      try {
        const [prodsRes, settingsRes, bundlesRes, feedbackRes] = await Promise.allSettled([
          fetchProducts(),
          fetchSiteSettings(),
          fetchGiftBundles(),
          fetchFeedbackItems(),
        ]);
        if (prodsRes.status === 'fulfilled') setProducts(prodsRes.value);
        if (settingsRes.status === 'fulfilled') setSettings(settingsRes.value);
        if (bundlesRes.status === 'fulfilled') setBundles(bundlesRes.value);
        if (feedbackRes.status === 'fulfilled') setFeedbackItems(feedbackRes.value);
      } finally {
        setLoadingProducts(false);
        inFlightRefreshRef.current = null;
      }
    })();

    inFlightRefreshRef.current = task;
    return task;
  }, []);

  useEffect(() => {
    refreshStoreData();
  }, [refreshStoreData]);

  const setLocale = useCallback((next: Locale) => setLocaleState(next), []);
  const toggleLocale = useCallback(
    () => setLocaleState((prev) => (prev === 'ar' ? 'en' : 'ar')),
    []
  );

  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
    []
  );

  const addToCart = useCallback(
    (product: Product, variant?: ProductVariant) => {
      if (!product.is_available || product.stock_count <= 0) return;

      const chosenVariant = variant ?? product.variants?.[0];
      const variantId = chosenVariant?.id ?? 'default';
      const variantLabel_ar = chosenVariant?.label_ar ?? product.dimensions ?? 'قياسي';
      const variantLabel_en = chosenVariant?.label_en ?? product.dimensions ?? 'Standard';
      const unitPrice = Number(product.price_jod) + Number(chosenVariant?.price_delta ?? 0);
      const key = `${product.id}::${variantId}`;

      setCart((prev) => {
        const existing = prev.find((item) => item.key === key);
        if (existing) {
          const nextQty = Math.min(existing.quantity + 1, Math.max(1, product.stock_count));
          return prev.map((item) => (item.key === key ? { ...item, quantity: nextQty } : item));
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            title_ar: product.title_ar,
            title_en: product.title_en,
            category: product.category,
            image_url: product.image_url,
            variantId,
            variantLabel_ar,
            variantLabel_en,
            unitPrice,
            quantity: 1,
            maxStock: Math.max(1, product.stock_count),
          },
        ];
      });

      const dict = getDictionary(locale);
      showToast(
        locale === 'ar'
          ? `${dict.product.addedToCart}: ${product.title_ar}`
          : `${dict.product.addedToCart}: ${product.title_en}`,
        'success'
      );
    },
    [locale, showToast]
  );

  const addBundleToCart = useCallback(
    (bundle: GiftBundle) => {
      const key = `bundle::${bundle.id}`;
      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
        }
        return [
          ...prev,
          {
            key,
            productId: bundle.id,
            title_ar: bundle.title_ar,
            title_en: bundle.title_en,
            category: 'bundle',
            image_url: bundle.image_url,
            variantId: 'bundle',
            variantLabel_ar: bundle.items_summary_ar,
            variantLabel_en: bundle.items_summary_en,
            unitPrice: Number(bundle.bundle_price_jod),
            quantity: 1,
            maxStock: 20,
          },
        ];
      });
      const dict = getDictionary(locale);
      showToast(
        locale === 'ar'
          ? `${dict.product.addedToCart}: ${bundle.title_ar}`
          : `${dict.product.addedToCart}: ${bundle.title_en}`,
        'success'
      );
      setCartOpen(true);
    },
    [locale, showToast]
  );

  const updateCartQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const next = item.quantity + delta;
          if (next <= 0) return null;
          return { ...item, quantity: Math.min(next, item.maxStock) };
        })
        .filter((x): x is CartItem => x !== null)
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const t = useMemo(() => getDictionary(locale), [locale]);
  const dir: 'rtl' | 'ltr' = locale === 'ar' ? 'rtl' : 'ltr';

  const value = useMemo<AppContextValue>(
    () => ({
      locale,
      dir,
      t,
      setLocale,
      toggleLocale,
      theme,
      setTheme,
      toggleTheme,
      products,
      bundles,
      feedbackItems,
      loadingProducts,
      settings,
      refreshStoreData,
      cart,
      cartCount,
      cartSubtotal,
      cartOpen,
      setCartOpen,
      addToCart,
      addBundleToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toast,
      showToast,
    }),
    [
      locale,
      dir,
      t,
      setLocale,
      toggleLocale,
      theme,
      setTheme,
      toggleTheme,
      products,
      bundles,
      feedbackItems,
      loadingProducts,
      settings,
      refreshStoreData,
      cart,
      cartCount,
      cartSubtotal,
      cartOpen,
      addToCart,
      addBundleToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toast,
      showToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
