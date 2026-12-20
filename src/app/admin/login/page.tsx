'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Lock } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { isCustomerSyntheticEmail } from '@/lib/constants';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { verifyAdminSession } from '@/lib/store-service';

export default function AdminLoginPage() {
  const { locale, t } = useApp();
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    verifyAdminSession().then(({ authorized }) => {
      if (!active) return;
      if (authorized) {
        router.replace('/admin');
      } else {
        setChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, [router]);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const cleanEmail = email.trim().toLowerCase();
    if (isCustomerSyntheticEmail(cleanEmail)) {
      setError(locale === 'ar' ? 'بيانات الدخول غير مصرح بها.' : 'Access denied.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInError || !data.user) {
        setError(
          locale === 'ar' ? 'بيانات الدخول غير صحيحة.' : 'Invalid email or password.'
        );
        return;
      }

      const { authorized } = await verifyAdminSession();
      if (!authorized) {
        await supabase.auth.signOut();
        setError(locale === 'ar' ? 'هذا الحساب غير مصرح له بالدخول.' : 'Access denied.');
        return;
      }

      router.replace('/admin');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLocalPreviewLogin = () => {
    if (supabaseReady || process.env.NODE_ENV === 'production') return;
    window.sessionStorage.setItem('miniart_demo_admin', '1');
    router.replace('/admin');
  };

  if (checking) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <div className="border border-black/15 bg-white p-7 dark:border-white/15 dark:bg-[#141417]">
        <Lock className="h-4 w-4 text-neutral-500" />
        <h1 className="mt-3 text-lg font-black text-[#121214] dark:text-white">
          {t.admin.signInTitle}
        </h1>
        <p className="mt-1 text-xs text-neutral-500">{t.admin.signInDesc}</p>

        {!supabaseReady ? (
          <div className="mt-6 space-y-3">
            <p className="border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              {t.admin.demoModeBadge}
            </p>
            <button
              type="button"
              onClick={handleLocalPreviewLogin}
              className="w-full rounded-sm bg-[#121214] py-2.5 text-xs font-bold text-white hover:opacity-90 dark:bg-white dark:text-[#121214]"
            >
              {t.admin.demoLoginBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSupabaseLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1 block text-xs font-bold">
                {t.admin.email}
              </label>
              <input
                id="admin-email"
                type="email"
                dir="ltr"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2.5 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] dark:focus:border-white"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1 block text-xs font-bold">
                {t.admin.password}
              </label>
              <input
                id="admin-password"
                type="password"
                dir="ltr"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2.5 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] dark:focus:border-white"
              />
            </div>

            {error && (
              <p className="border border-red-500/30 bg-red-500/10 p-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#121214] py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#121214]"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{t.admin.signIn}</span>
            </button>
          </form>
        )}

        <div className="mt-5 border-t border-black/10 pt-3 text-center dark:border-white/10">
          <Link href="/" className="text-[11px] font-semibold text-neutral-500 hover:underline">
            {locale === 'ar' ? 'العودة للمتجر' : 'Back to Store'}
          </Link>
        </div>
      </div>
    </div>
  );
}
