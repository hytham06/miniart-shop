'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Instagram,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  PackageCheck,
  Palette,
  Save,
  User,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  formatJod,
  getGovernorateLabel,
  JORDAN_GOVERNORATES,
  normalizeJordanPhone,
  ORDER_STATUS_STEPS,
} from '@/lib/constants';
import {
  getCustomerAuthSession,
  lookupCustomerByPhone,
  signInUnified,
  signOutCustomer,
  signUpCustomerWithPhone,
  trackOrdersByQuery,
  upsertCustomerProfile,
  verifyAdminSession,
  type CustomerAuthSession,
} from '@/lib/store-service';
import { customerLoginSchema, customerSignupSchema } from '@/lib/validators';
import type { DeliveryOption, GovernorateId, TrackedOrderSummary } from '@/types';

type AuthView = 'login' | 'signup' | 'forgot';

const STEP_ICONS = {
  reviewing: ClipboardCheck,
  preparing: Palette,
  ready_for_pickup: PackageCheck,
  delivered: CheckCircle2,
};

export default function CustomerAccountPage() {
  const { locale, t, settings, showToast } = useApp();
  const router = useRouter();

  const [checking, setChecking] = useState(true);
  const [session, setSession] = useState<CustomerAuthSession | null>(null);

  // Auth form state
  const [authView, setAuthView] = useState<AuthView>('login');
  const [fullName, setFullName] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Forgot password state
  const [forgotPhone, setForgotPhone] = useState('');
  const [copiedResetIg, setCopiedResetIg] = useState(false);

  // Logged-in profile + orders state
  const [profileName, setProfileName] = useState('');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>('yarmouk_university');
  const [governorate, setGovernorate] = useState<GovernorateId>('irbid');
  const [address, setAddress] = useState('');
  const [pickupGate, setPickupGate] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [orders, setOrders] = useState<TrackedOrderSummary[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const loadAccountData = useCallback(async (activeSession: CustomerAuthSession) => {
    setLoadingOrders(true);
    try {
      const [profile, foundOrders] = await Promise.all([
        lookupCustomerByPhone(activeSession.phone),
        trackOrdersByQuery(activeSession.phone),
      ]);
      setProfileName(profile?.full_name || activeSession.fullName || '');
      if (profile) {
        setDeliveryOption(profile.default_delivery_option);
        if (profile.default_governorate) {
          setGovernorate(profile.default_governorate as GovernorateId);
        }
        setAddress(profile.default_address || '');
        setPickupGate(profile.default_pickup_gate || '');
      }
      setOrders(foundOrders);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const adminCheck = await verifyAdminSession();
      if (!active) return;
      if (adminCheck.authorized) {
        router.replace('/admin');
        return;
      }

      const sess = await getCustomerAuthSession();
      if (!active) return;
      setSession(sess);
      setChecking(false);
      if (sess) {
        loadAccountData(sess);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadAccountData, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);

    const parsed = customerLoginSchema.safeParse({
      identifier: loginIdentifier,
      password,
    });
    if (!parsed.success) {
      setAuthError(parsed.error.issues[0]?.message || 'Invalid credentials');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInUnified({
        identifier: parsed.data.identifier,
        password: parsed.data.password,
      });

      if (result.kind === 'admin') {
        router.replace('/admin');
        return;
      }

      setSession(result.session);
      await loadAccountData(result.session);
      showToast(locale === 'ar' ? 'أهلاً بك في حسابك' : 'Signed in successfully', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setAuthError(
        msg.toLowerCase().includes('invalid')
          ? locale === 'ar'
            ? 'بيانات الدخول غير صحيحة.'
            : 'Invalid phone/email or password.'
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);

    const parsed = customerSignupSchema.safeParse({
      full_name: fullName,
      phone,
      password,
    });
    if (!parsed.success) {
      setAuthError(parsed.error.issues[0]?.message || 'Please check your details');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpCustomerWithPhone({
        fullName: parsed.data.full_name,
        phone: parsed.data.phone,
        password: parsed.data.password,
      });

      if (result.needsEmailConfirm || !result.session) {
        setAuthInfo(
          locale === 'ar'
            ? 'تم إنشاء الحساب. يرجى تفعيل الدخول المباشر من إعدادات Supabase أو التواصل معنا.'
            : 'Account created. Please disable Email Confirmation in Supabase Auth settings for instant phone sign-in.'
        );
        return;
      }

      setSession(result.session);
      await loadAccountData(result.session);
      showToast(locale === 'ar' ? 'تم إنشاء حسابك بنجاح' : 'Account created!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign up failed';
      setAuthError(
        msg.toLowerCase().includes('already registered')
          ? locale === 'ar'
            ? 'هذا الرقم مسجل مسبقاً. جرّب تسجيل الدخول.'
            : 'This phone number is already registered. Try signing in.'
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSavingProfile(true);
    try {
      await upsertCustomerProfile({
        phone: session.phone,
        full_name: profileName.trim() || session.fullName || session.phone,
        default_delivery_option: deliveryOption,
        default_governorate: deliveryOption === 'yarmouk_university' ? 'irbid' : governorate,
        default_address: address,
        default_pickup_gate: pickupGate,
      });
      showToast(
        locale === 'ar' ? 'تم حفظ بيانات التوصيل' : 'Saved delivery details',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    await signOutCustomer();
    setSession(null);
    setOrders([]);
    setPassword('');
    showToast(locale === 'ar' ? 'تم تسجيل الخروج' : 'Signed out', 'default');
  };

  const normalizedForgotPhone = normalizeJordanPhone(forgotPhone);
  const forgotMessage =
    locale === 'ar'
      ? `مرحباً ميني آرت (@${settings.instagram_handle})، أرجو المساعدة بإعادة تعيين كلمة المرور لحسابي برقم الهاتف: ${
          normalizedForgotPhone || '[اكتب رقمك هنا]'
        }`
      : `Hello MiniArt (@${settings.instagram_handle}), please help reset the password for my account with phone number: ${
          normalizedForgotPhone || '[Your Phone]'
        }`;

  const forgotWhatsappUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
    forgotMessage
  )}`;

  const handleCopyForgotIg = async () => {
    try {
      await navigator.clipboard.writeText(forgotMessage);
      setCopiedResetIg(true);
      showToast(t.custom.copiedForIg, 'success');
      window.setTimeout(() => setCopiedResetIg(false), 2200);
    } catch {
      // ignore
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Unauthenticated View: Phone + Password Login / Sign Up / Forgot Password
  // ---------------------------------------------------------------------------
  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 pb-24 pt-12">
        <div className="border border-black/15 bg-white p-6 dark:border-white/15 dark:bg-[#141417] sm:p-7">
          {authView !== 'forgot' ? (
            <>
              <div className="grid grid-cols-2 border-b border-black/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('login');
                    setAuthError(null);
                    setAuthInfo(null);
                  }}
                  className={`min-h-[44px] pb-2 text-xs font-extrabold transition-colors ${
                    authView === 'login'
                      ? 'border-b-2 border-[#121214] text-[#121214] dark:border-white dark:text-white'
                      : 'text-neutral-500 hover:text-[#121214] dark:hover:text-white'
                  }`}
                >
                  {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('signup');
                    setAuthError(null);
                    setAuthInfo(null);
                  }}
                  className={`min-h-[44px] pb-2 text-xs font-extrabold transition-colors ${
                    authView === 'signup'
                      ? 'border-b-2 border-[#121214] text-[#121214] dark:border-white dark:text-white'
                      : 'text-neutral-500 hover:text-[#121214] dark:hover:text-white'
                  }`}
                >
                  {locale === 'ar' ? 'إنشاء حساب' : 'Create Account'}
                </button>
              </div>

              <div className="mt-5">
                <h1 className="text-lg font-black text-[#121214] dark:text-white">
                  {authView === 'login'
                    ? locale === 'ar'
                      ? 'تسجيل الدخول'
                      : 'Sign In'
                    : locale === 'ar'
                      ? 'حساب جديد برقم الهاتف'
                      : 'Create account with phone'}
                </h1>
                <p className="mt-1 text-xs text-neutral-500">
                  {locale === 'ar'
                    ? 'لحفظ عنوانك ومتابعة جميع طلباتك بسهولة.'
                    : 'Save your delivery details and track all your orders easily.'}
                </p>
              </div>

              <form
                onSubmit={authView === 'login' ? handleLogin : handleSignup}
                className="mt-5 space-y-4"
              >
                {authView === 'signup' ? (
                  <>
                    <div>
                      <label htmlFor="cust-name" className="mb-1 block text-xs font-bold">
                        {t.cart.fullName} *
                      </label>
                      <input
                        id="cust-name"
                        type="text"
                        required
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t.cart.fullNamePlaceholder}
                        className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2.5 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] dark:focus:border-white"
                      />
                    </div>

                    <div>
                      <label htmlFor="cust-phone" className="mb-1 block text-xs font-bold">
                        {t.cart.phone} *
                      </label>
                      <input
                        id="cust-phone"
                        type="tel"
                        dir="ltr"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="079XXXXXXX"
                        className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2.5 font-mono text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] dark:focus:border-white"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label htmlFor="login-identifier" className="mb-1 block text-xs font-bold">
                      {locale === 'ar'
                        ? 'رقم الهاتف (أو البريد الإلكتروني) *'
                        : 'Phone Number (or Email) *'}
                    </label>
                    <input
                      id="login-identifier"
                      name="username"
                      type="text"
                      dir="ltr"
                      required
                      autoComplete="username"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="079XXXXXXX"
                      className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2.5 font-mono text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] dark:focus:border-white"
                    />
                  </div>
                )}

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label htmlFor="cust-password" className="block text-xs font-bold">
                      {locale === 'ar' ? 'كلمة المرور *' : 'Password *'}
                    </label>
                    {authView === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setForgotPhone(loginIdentifier.includes('@') ? '' : loginIdentifier);
                          setAuthView('forgot');
                          setAuthError(null);
                        }}
                        className="inline-flex min-h-[36px] items-center px-1 text-[11px] font-semibold text-neutral-500 underline hover:text-[#121214] dark:hover:text-white"
                      >
                        {locale === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                      </button>
                    )}
                  </div>
                  <input
                    id="cust-password"
                    type="password"
                    dir="ltr"
                    required
                    minLength={6}
                    autoComplete={authView === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2.5 text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] dark:focus:border-white"
                  />
                </div>

                {authError && (
                  <p className="border border-red-500/30 bg-red-500/10 p-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
                    {authError}
                  </p>
                )}

                {authInfo && (
                  <p className="border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    {authInfo}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#121214] py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#121214]"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {authView === 'login'
                      ? locale === 'ar'
                        ? 'دخول'
                        : 'Sign In'
                      : locale === 'ar'
                        ? 'إنشاء الحساب'
                        : 'Create Account'}
                  </span>
                </button>
              </form>

              <div className="mt-5 border-t border-black/10 pt-4 text-center text-[11px] text-neutral-500 dark:border-white/10">
                <p>
                  {locale === 'ar'
                    ? 'لا تحتاج لحساب للطلب — يمكنك دائماً الشراء كضيف أو '
                    : 'No account required to shop — checkout as guest anytime or '}
                  <Link href="/track" className="font-bold text-[#121214] underline dark:text-white">
                    {locale === 'ar' ? 'تتبع طلبك مباشرة' : 'track your order directly'}
                  </Link>
                  .
                </p>
              </div>
            </>
          ) : (
            /* Zero-SMS-Cost Forgot Password Flow */
            <div className="space-y-4">
              <div className="border-b border-black/10 pb-3 dark:border-white/10">
                <h1 className="text-lg font-black text-[#121214] dark:text-white">
                  {locale === 'ar' ? 'استعادة كلمة المرور' : 'Reset Password'}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                  {locale === 'ar'
                    ? 'أدخل رقم هاتفك الأردني وأرسل رسالة سريعة عبر واتساب أو إنستغرام لإعادة تعيين كلمة المرور فوراً.'
                    : 'Enter your Jordan phone number and send a quick WhatsApp or Instagram DM to reset your password.'}
                </p>
              </div>

              <div>
                <label htmlFor="forgot-phone" className="mb-1 block text-xs font-bold">
                  {t.cart.phone}
                </label>
                <input
                  id="forgot-phone"
                  type="tel"
                  dir="ltr"
                  value={forgotPhone}
                  onChange={(e) => setForgotPhone(e.target.value)}
                  placeholder="079XXXXXXX"
                  className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2.5 font-mono text-xs focus:border-[#121214] focus:outline-none dark:border-white/15 dark:bg-[#0d0d0f] dark:focus:border-white"
                />
              </div>

              <div className="space-y-2 pt-1">
                <a
                  href={forgotWhatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-emerald-700 py-3 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {locale === 'ar'
                      ? 'طلب إعادة التعيين عبر واتساب'
                      : 'Request Reset via WhatsApp'}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyForgotIg}
                  className="flex w-full items-center justify-center gap-2 rounded-sm border border-black/15 py-2.5 text-xs font-bold hover:border-[#121214] dark:border-white/15 dark:hover:border-white"
                >
                  {copiedResetIg ? <Check className="h-3.5 w-3.5" /> : <Instagram className="h-3.5 w-3.5" />}
                  <span>
                    {copiedResetIg
                      ? t.cart.copied
                      : locale === 'ar'
                        ? `نسخ الرسالة لإنستغرام (@${settings.instagram_handle})`
                        : `Copy Message for Instagram (@${settings.instagram_handle})`}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAuthView('login')}
                className="w-full pt-2 text-center text-xs font-semibold text-neutral-500 underline hover:text-[#121214] dark:hover:text-white"
              >
                {locale === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Logged-In Customer Dashboard: Saved Profile + Active & Past Orders
  // ---------------------------------------------------------------------------
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 pb-5 dark:border-white/10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-black/15 bg-white dark:border-white/15 dark:bg-[#141417]">
            <User className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[#121214] dark:text-white">
              {profileName || (locale === 'ar' ? 'حسابي' : 'My Account')}
            </h1>
            <p dir="ltr" className="font-mono text-xs text-neutral-500">
              {session.phone}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 rounded-sm border border-black/15 px-3.5 py-2 text-xs font-bold hover:border-red-600 hover:text-red-600 dark:border-white/15"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{locale === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Saved Delivery Preferences */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSaveProfile}
            className="space-y-4 border border-black/12 bg-white p-6 dark:border-white/12 dark:bg-[#141417]"
          >
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              {locale === 'ar' ? 'بيانات التوصيل المحفوظة' : 'Saved Delivery Info'}
            </h2>

            <div>
              <label className="mb-1 block text-xs font-bold">{t.cart.fullName}</label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-bold">{t.cart.deliveryOptionLabel}</span>
              <button
                type="button"
                onClick={() => setDeliveryOption('yarmouk_university')}
                className={`flex w-full items-center justify-between rounded-sm border p-2.5 text-start text-xs ${
                  deliveryOption === 'yarmouk_university'
                    ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                    : 'border-black/15 bg-[#f7f7f5] dark:border-white/15 dark:bg-[#0d0d0f]'
                }`}
              >
                <span className="font-bold">{t.cart.yarmoukPickup}</span>
                <span>{t.cart.free}</span>
              </button>
              <button
                type="button"
                onClick={() => setDeliveryOption('jordan_delivery')}
                className={`flex w-full items-center justify-between rounded-sm border p-2.5 text-start text-xs ${
                  deliveryOption === 'jordan_delivery'
                    ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                    : 'border-black/15 bg-[#f7f7f5] dark:border-white/15 dark:bg-[#0d0d0f]'
                }`}
              >
                <span className="font-bold">{t.cart.jordanDelivery}</span>
                <span>{formatJod(settings.flat_delivery_fee_jod, locale)}</span>
              </button>
            </div>

            {deliveryOption === 'yarmouk_university' ? (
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
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-bold">{t.cart.governorate}</label>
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
                  <label className="mb-1 block text-xs font-bold">{t.cart.address}</label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={t.cart.addressPlaceholder}
                    className="w-full rounded-sm border border-black/15 bg-[#f7f7f5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0d0d0f]"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex w-full items-center justify-center gap-2 rounded-sm bg-[#121214] py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-[#121214]"
            >
              {savingProfile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>{locale === 'ar' ? 'حفظ البيانات' : 'Save Details'}</span>
            </button>
          </form>
        </div>

        {/* Active & Past Orders */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              {locale === 'ar' ? `طلباتي (${orders.length})` : `My Orders (${orders.length})`}
            </h2>
            <Link href="/catalog" className="text-xs font-bold underline">
              {locale === 'ar' ? 'تصفح المعرض' : 'Browse Gallery'}
            </Link>
          </div>

          {loadingOrders ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
            </div>
          ) : orders.length === 0 ? (
            <div className="border border-dashed border-black/15 p-10 text-center text-xs text-neutral-500 dark:border-white/15">
              <p>{locale === 'ar' ? 'لا توجد طلبات مسجلة لهذا الرقم بعد.' : 'No orders found for your phone yet.'}</p>
              <div className="mt-4 flex justify-center gap-2">
                <Link
                  href="/catalog"
                  className="rounded-sm bg-[#121214] px-4 py-2 font-bold text-white dark:bg-white dark:text-[#121214]"
                >
                  {t.nav.catalog}
                </Link>
                <Link
                  href="/custom"
                  className="rounded-sm border border-black/15 px-4 py-2 font-bold dark:border-white/15"
                >
                  {t.nav.custom}
                </Link>
              </div>
            </div>
          ) : (
            orders.map((order) => {
              const activeStepIndex = ORDER_STATUS_STEPS.findIndex((s) => s.id === order.status);
              return (
                <div
                  key={order.order_code}
                  className="border border-black/12 bg-white dark:border-white/12 dark:bg-[#141417]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 bg-[#f7f7f5] px-5 py-3.5 dark:border-white/10 dark:bg-[#0d0d0f]">
                    <div>
                      <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                        <span>
                          {order.order_kind === 'custom'
                            ? t.track.orderTypeCustom
                            : t.track.orderTypeStandard}
                        </span>
                        <span>•</span>
                        <span>{order.payment_method === 'cliq' ? 'CliQ' : t.cart.cod}</span>
                      </div>
                      <div className="font-mono text-sm font-black">{order.order_code}</div>
                      <div className="text-xs text-neutral-500">
                        {locale === 'ar' ? order.summary_ar : order.summary_en}
                      </div>
                    </div>

                    <div className="text-end">
                      <div className="text-base font-black tabular-nums">
                        {formatJod(order.total_jod, locale)}
                      </div>
                      <div className="inline-flex items-center gap-1 text-[11px] text-neutral-500">
                        {order.delivery_option === 'yarmouk_university' ? (
                          <>
                            <GraduationCap className="h-3 w-3" />
                            <span>{locale === 'ar' ? 'جامعة اليرموك' : 'Yarmouk Univ.'}</span>
                          </>
                        ) : (
                          <>
                            <MapPin className="h-3 w-3" />
                            <span>{getGovernorateLabel(order.governorate, locale)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-5">
                    {order.status === 'cancelled' ? (
                      <div className="text-xs font-bold text-red-600 dark:text-red-400">
                        {t.track.cancelled}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {ORDER_STATUS_STEPS.map((step, idx) => {
                          const Icon = STEP_ICONS[step.id];
                          const done = idx <= activeStepIndex;
                          const current = idx === activeStepIndex;
                          return (
                            <div
                              key={step.id}
                              className={`flex items-center gap-2 border px-2.5 py-2 text-[11px] font-bold ${
                                current
                                  ? 'border-[#121214] bg-[#121214] text-white dark:border-white dark:bg-white dark:text-[#121214]'
                                  : done
                                    ? 'border-black/20 text-[#121214] dark:border-white/25 dark:text-white'
                                    : 'border-black/[0.07] text-neutral-400 dark:border-white/[0.08]'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{locale === 'ar' ? step.ar : step.en}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
