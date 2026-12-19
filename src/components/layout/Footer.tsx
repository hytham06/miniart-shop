'use client';

import React from 'react';
import Link from 'next/link';
import { Instagram, MapPin, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function Footer() {
  const { locale, t, settings } = useApp();

  return (
    <footer className="border-t border-black/10 bg-[#f7f7f5] pb-16 pt-12 dark:border-white/10 dark:bg-[#0d0d0f]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-3 sm:px-6 lg:px-8">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-base font-black text-studio-ink dark:text-white">{t.brand}</span>
            <span className="text-xs text-neutral-500">{t.brandHandle}</span>
          </div>
          <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
            {t.footer.tagline}
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-studio-ink dark:text-neutral-200">
            <MapPin className="h-3.5 w-3.5" />
            <span>{t.footer.location}</span>
          </p>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">
            {t.footer.quickLinks}
          </h3>
          <ul className="mt-3 space-y-2 text-xs font-medium text-neutral-700 dark:text-neutral-300">
            <li>
              <Link href="/catalog?category=ready_painting" className="hover:underline">
                {t.nav.paintings}
              </Link>
            </li>
            <li>
              <Link href="/catalog?category=keychain" className="hover:underline">
                {t.nav.keychains}
              </Link>
            </li>
            <li>
              <Link href="/custom" className="hover:underline">
                {t.nav.custom}
              </Link>
            </li>
            <li>
              <Link href="/track" className="hover:underline">
                {t.nav.track}
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:underline">
                {locale === 'ar' ? 'حسابي' : 'My Account'}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">
            {t.footer.studioContact}
          </h3>
          <div className="mt-3 flex flex-col gap-2 text-xs font-medium">
            <a
              href={`https://instagram.com/${settings.instagram_handle}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-neutral-700 hover:underline dark:text-neutral-300"
            >
              <Instagram className="h-3.5 w-3.5" />
              <span>@{settings.instagram_handle}</span>
            </a>
            <a
              href={`https://wa.me/${settings.whatsapp_number}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-neutral-700 hover:underline dark:text-neutral-300"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
          <p className="mt-6 text-[11px] text-neutral-400">
            © <span suppressHydrationWarning>{new Date().getFullYear()}</span> MiniArt Shop — {t.footer.location}. {t.footer.rights}
          </p>
        </div>
      </div>
    </footer>
  );
}
