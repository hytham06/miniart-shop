'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Moon, ShoppingBag, Sun, User, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function Navbar() {
  const { locale, t, theme, toggleTheme, toggleLocale, cartCount, setCartOpen } = useApp();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: '/catalog?category=ready_painting', label: t.nav.paintings, match: 'ready_painting' },
    { href: '/catalog?category=keychain', label: t.nav.keychains, match: 'keychain' },
    { href: '/custom', label: t.nav.custom, match: '/custom' },
    { href: '/catalog', label: t.nav.catalog, match: '/catalog' },
  ];

  const isAccountActive = pathname === '/account' || pathname === '/login';

  return (
    <header className="sticky top-0 z-40 border-b border-black/10 bg-[#f7f7f5]/92 backdrop-blur-md transition-colors dark:border-white/10 dark:bg-[#0d0d0f]/92">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Minimal Wordmark Logo */}
        <Link
          href="/"
          className="flex items-baseline gap-2 focus:outline-none"
          aria-label="MiniArt Shop Home"
        >
          <span className="text-base font-black tracking-tight text-studio-ink dark:text-white">
            {t.brand}
          </span>
          <span className="hidden text-[11px] font-medium text-neutral-500 dark:text-neutral-400 sm:inline">
            {t.brandHandle}
          </span>
        </Link>

        {/* Clean Editorial Navigation Links */}
        <nav aria-label="Main navigation" className="hidden items-center gap-6 md:flex">
          {navItems.map((item) => {
            const isActive =
              (item.match === '/custom' && pathname === '/custom') ||
              (item.match === '/catalog' && pathname === '/catalog');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`border-b-2 py-1 text-xs font-semibold tracking-wide transition-colors ${
                  isActive
                    ? 'border-studio-ink text-studio-ink dark:border-white dark:text-white'
                    : 'border-transparent text-neutral-600 hover:text-studio-ink dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Minimal Utility Controls: Language, Theme, Customer Account, Cart (thumb-friendly on mobile) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label="Switch Language"
            className="inline-flex h-10 min-w-[40px] items-center justify-center rounded-sm border border-black/12 px-2.5 text-[11px] font-bold text-studio-ink transition-colors hover:border-studio-ink dark:border-white/15 dark:text-white dark:hover:border-white sm:h-8 sm:min-w-0"
          >
            {locale === 'ar' ? 'EN' : 'عربي'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light/Dark Mode"
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-black/12 text-studio-ink transition-colors hover:border-studio-ink dark:border-white/15 dark:text-white dark:hover:border-white sm:h-8 sm:w-8"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> : <Moon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}
          </button>

          {/* Customer Account / Sign In Icon */}
          <Link
            href="/account"
            title={locale === 'ar' ? 'حسابي / تسجيل الدخول' : 'My Account / Sign In'}
            aria-label={locale === 'ar' ? 'حسابي / تسجيل الدخول' : 'My Account / Sign In'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-sm border transition-colors sm:h-8 sm:w-8 ${
              isAccountActive
                ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                : 'border-black/12 text-studio-ink hover:border-studio-ink dark:border-white/15 dark:text-white dark:hover:border-white'
            }`}
          >
            <User className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={t.cart.title}
            className="inline-flex h-10 items-center gap-2 rounded-sm bg-studio-ink px-3 text-xs font-bold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-studio-ink sm:h-8"
          >
            <ShoppingBag className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">{t.cart.title}</span>
            {cartCount > 0 && (
              <span className="border-s border-white/25 ps-1.5 text-[11px] tabular-nums dark:border-black/20">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle Menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-black/12 text-studio-ink dark:border-white/15 dark:text-white md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown (Customer links only) */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-black/10 bg-[#f7f7f5] dark:border-white/10 dark:bg-[#0d0d0f] md:hidden"
          >
            <div className="flex flex-col px-4 py-3">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="border-b border-black/[0.06] py-2.5 text-sm font-semibold text-studio-ink dark:border-white/[0.06] dark:text-white"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-3 flex items-center gap-2">
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-sm border border-black/15 py-2 text-center text-xs font-semibold text-studio-ink dark:border-white/15 dark:text-white"
                >
                  {locale === 'ar' ? 'حسابي / تسجيل الدخول' : 'Account / Sign In'}
                </Link>
                <Link
                  href="/track"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-sm border border-black/15 py-2 text-center text-xs font-semibold text-studio-ink dark:border-white/15 dark:text-white"
                >
                  {t.nav.track}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
