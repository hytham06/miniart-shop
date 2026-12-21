'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Moon, ShoppingBag, Sun, User, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PRODUCT_CATEGORIES } from '@/lib/constants';

export function Navbar() {
  const { locale, t, theme, toggleTheme, toggleLocale, cartCount, setCartOpen } = useApp();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    ...PRODUCT_CATEGORIES.map((cat) => ({
      href: `/catalog?category=${cat.id}`,
      label: locale === 'ar' ? cat.ar : cat.en,
      match: cat.id,
    })),
    { href: '/custom', label: t.nav.custom, match: '/custom' },
  ];

  const isAccountActive = pathname === '/account' || pathname === '/login';

  return (
    <header className="sticky top-0 z-40 border-b border-[#686E4E]/20 bg-[#F5F1EB]/95 backdrop-blur-md transition-colors dark:border-[#D9A7B0]/15 dark:bg-[#161813]/95">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Official Circular Brand Logo + Wordmark */}
        <Link
          href="/"
          className="flex items-center gap-2.5 focus:outline-none"
          aria-label="MiniArt Shop Home"
        >
          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#686E4E]/30 bg-[#F5F1EB] shadow-sm dark:border-[#D9A7B0]/40">
            <Image
              src="/images/logo.png"
              alt="MiniArt Shop Logo"
              fill
              priority
              sizes="40px"
              className="object-cover"
            />
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-black tracking-tight text-[#686E4E] dark:text-[#F5F1EB] sm:text-base">
              {t.brand}
            </span>
            <span className="hidden text-[10px] font-semibold text-[#8D9473] dark:text-[#D9A7B0] sm:inline">
              {t.brandHandle}
            </span>
          </div>
        </Link>

        {/* Clean Editorial Navigation Links */}
        <nav aria-label="Main navigation" className="hidden items-center gap-5 lg:flex">
          {navItems.map((item) => {
            const isActive = item.match === '/custom' && pathname === '/custom';
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`border-b-2 py-1 text-xs font-bold tracking-wide transition-colors ${
                  isActive
                    ? 'border-[#686E4E] text-[#686E4E] dark:border-[#D9A7B0] dark:text-[#F5F1EB]'
                    : 'border-transparent text-[#686E4E]/80 hover:border-[#D9A7B0] hover:text-[#686E4E] dark:text-[#F5F1EB]/80 dark:hover:text-[#F5F1EB]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Minimal Utility Controls: Language, Theme, Customer Account, Cart */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label="Switch Language"
            className="inline-flex h-10 min-w-[40px] items-center justify-center rounded-sm border border-[#686E4E]/25 px-2.5 text-[11px] font-bold text-[#686E4E] transition-colors hover:border-[#686E4E] hover:bg-[#D9A7B0]/15 dark:border-[#D9A7B0]/25 dark:text-[#F5F1EB] dark:hover:border-[#D9A7B0] sm:h-8 sm:min-w-0"
          >
            {locale === 'ar' ? 'EN' : 'عربي'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light/Dark Mode"
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#686E4E]/25 text-[#686E4E] transition-colors hover:border-[#686E4E] hover:bg-[#D9A7B0]/15 dark:border-[#D9A7B0]/25 dark:text-[#F5F1EB] dark:hover:border-[#D9A7B0] sm:h-8 sm:w-8"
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
                ? 'border-[#686E4E] bg-[#686E4E] text-[#F5F1EB] dark:border-[#D9A7B0] dark:bg-[#D9A7B0] dark:text-[#161813]'
                : 'border-[#686E4E]/25 text-[#686E4E] hover:border-[#686E4E] hover:bg-[#D9A7B0]/15 dark:border-[#D9A7B0]/25 dark:text-[#F5F1EB] dark:hover:border-[#D9A7B0]'
            }`}
          >
            <User className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={t.cart.title}
            className="inline-flex h-10 items-center gap-2 rounded-sm bg-[#686E4E] px-3 text-xs font-bold text-[#F5F1EB] transition-opacity hover:opacity-90 dark:bg-[#8D9473] dark:text-[#161813] sm:h-8"
          >
            <ShoppingBag className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">{t.cart.title}</span>
            {cartCount > 0 && (
              <span className="border-s border-[#F5F1EB]/30 ps-1.5 text-[11px] tabular-nums dark:border-[#161813]/25">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle Menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#686E4E]/25 text-[#686E4E] dark:border-[#D9A7B0]/25 dark:text-[#F5F1EB] lg:hidden"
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
            className="overflow-hidden border-t border-[#686E4E]/15 bg-[#F5F1EB] dark:border-[#D9A7B0]/15 dark:bg-[#161813] lg:hidden"
          >
            <div className="flex flex-col px-4 py-3">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="border-b border-[#686E4E]/10 py-2.5 text-sm font-bold text-[#686E4E] dark:border-[#D9A7B0]/10 dark:text-[#F5F1EB]"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-3 flex items-center gap-2">
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-sm border border-[#686E4E]/25 py-2.5 text-center text-xs font-bold text-[#686E4E] dark:border-[#D9A7B0]/25 dark:text-[#F5F1EB]"
                >
                  {locale === 'ar' ? 'حسابي / تسجيل الدخول' : 'Account / Sign In'}
                </Link>
                <Link
                  href="/track"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-sm border border-[#686E4E]/25 py-2.5 text-center text-xs font-bold text-[#686E4E] dark:border-[#D9A7B0]/25 dark:text-[#F5F1EB]"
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
