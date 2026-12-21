'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Instagram, MapPin, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PRODUCT_CATEGORIES } from '@/lib/constants';

export function Footer() {
  const { locale, t, settings } = useApp();

  return (
    <footer className="border-t border-[#686E4E]/20 bg-[#686E4E] pb-16 pt-12 text-[#F5F1EB] dark:border-[#D9A7B0]/15 dark:bg-[#1E211A]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-3 sm:px-6 lg:px-8">
        <div>
          <div className="flex items-center gap-3">
            <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[#D9A7B0]/60 bg-[#F5F1EB] shadow-sm">
              <Image
                src="/images/logo.png"
                alt="MiniArt Shop Logo"
                fill
                loading="lazy"
                decoding="async"
                sizes="48px"
                className="object-cover"
              />
            </span>
            <div>
              <div className="text-base font-black text-[#F5F1EB]">{t.brand}</div>
              <div className="text-xs text-[#D9A7B0]">{t.brandHandle}</div>
            </div>
          </div>
          <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-[#F5F1EB]/80">
            {t.footer.tagline}
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5F1EB]">
            <MapPin className="h-3.5 w-3.5 text-[#D9A7B0]" />
            <span>{t.footer.location}</span>
          </p>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#D9A7B0]">
            {t.footer.quickLinks}
          </h3>
          <ul className="mt-3 space-y-2 text-xs font-medium text-[#F5F1EB]/90">
            {PRODUCT_CATEGORIES.map((cat) => (
              <li key={cat.id}>
                <Link href={`/catalog?category=${cat.id}`} className="hover:text-[#D9A7B0] hover:underline">
                  {locale === 'ar' ? cat.ar : cat.en}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/custom" className="hover:text-[#D9A7B0] hover:underline">
                {t.nav.custom}
              </Link>
            </li>
            <li>
              <Link href="/track" className="hover:text-[#D9A7B0] hover:underline">
                {t.nav.track}
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-[#D9A7B0] hover:underline">
                {locale === 'ar' ? 'حسابي' : 'My Account'}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#D9A7B0]">
            {t.footer.studioContact}
          </h3>
          <div className="mt-3 flex flex-col gap-2 text-xs font-medium">
            <a
              href={`https://instagram.com/${settings.instagram_handle}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-[#F5F1EB]/90 hover:text-[#D9A7B0] hover:underline"
            >
              <Instagram className="h-3.5 w-3.5 text-[#D9A7B0]" />
              <span>@{settings.instagram_handle}</span>
            </a>
            <a
              href={`https://wa.me/${settings.whatsapp_number}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-[#F5F1EB]/90 hover:text-[#D9A7B0] hover:underline"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#D9A7B0]" />
              <span>WhatsApp</span>
            </a>
          </div>
          <p className="mt-6 text-[11px] text-[#F5F1EB]/70">
            © <span suppressHydrationWarning>{new Date().getFullYear()}</span> MiniArt Shop — {t.footer.location}. {t.footer.rights}
          </p>
        </div>
      </div>
    </footer>
  );
}
