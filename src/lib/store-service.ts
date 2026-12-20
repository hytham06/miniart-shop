'use client';

import {
  DEFAULT_SITE_SETTINGS,
  generateOrderCode,
  isCustomerSyntheticEmail,
  normalizeJordanPhone,
  phoneToSyntheticEmail,
  syntheticEmailToPhone,
} from '@/lib/constants';
import {
  SEED_CUSTOMERS,
  SEED_CUSTOM_ORDERS,
  SEED_GIFT_BUNDLES,
  SEED_ORDERS,
  SEED_PRODUCTS,
  SEED_PROMO_CODES,
} from '@/lib/seed-data';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type {
  CustomerProfile,
  CustomOrder,
  DeliveryOption,
  FeedbackItem,
  GiftBundle,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  PromoCode,
  ReadyStatus,
  SiteSettings,
  TrackedOrderSummary,
} from '@/types';

const LS_KEYS = {
  products: 'miniart_products_v3',
  customers: 'miniart_customers_v3',
  customerPhoneSession: 'miniart_customer_phone_v1',
  orders: 'miniart_orders_v3',
  customOrders: 'miniart_custom_orders_v3',
  settings: 'miniart_settings_v4',
  promoCodes: 'miniart_promos_v1',
  bundles: 'miniart_bundles_v1',
  feedback: 'miniart_feedback_v1',
};

export type StorageBucketName = 'products' | 'receipts' | 'feedback' | 'custom-references';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeCategory(raw: string): ProductCategory {
  if (raw === 'wood' || raw === 'keychain' || raw === 'necklace' || raw === 'sold_out') {
    return raw;
  }
  return 'canvas';
}

function normalizeReadyStatus(raw?: string): ReadyStatus {
  if (raw === 'made_to_order' || raw === 'sold_out') return raw;
  return 'ready_now';
}

function normalizeProduct(row: Product & { category: string; ready_status?: string }): Product {
  return {
    ...row,
    category: normalizeCategory(row.category),
    ready_status: normalizeReadyStatus(row.ready_status),
    price_jod: Number(row.price_jod),
    stock_count: Number(row.stock_count),
    variants: Array.isArray(row.variants) ? row.variants : [],
  };
}

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error(
      'مساحة التخزين المحلي ممتلئة. اربط Supabase Storage أو استخدم صورة أصغر. / Local storage quota exceeded.'
    );
  }
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${base || 'art'}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function compressImageForLocalPreview(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة / Failed to read image'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const maxSide = 900;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const scale = maxSide / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Preserve alpha transparency for PNG cutouts
        if (file.type === 'image/png') {
          resolve(canvas.toDataURL('image/png'));
        } else {
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function extractStoragePath(publicUrl: string, bucket: StorageBucketName): string | null {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
}

export async function removeImageFromStorage(
  publicUrl: string,
  bucket: StorageBucketName
): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  const path = extractStoragePath(publicUrl, bucket);
  if (!path) return;
  await supabase.storage.from(bucket).remove([path]);
}

export function validateImageFile(file: File): string | null {
  if (!file.type.startsWith('image/') || !ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP / Please choose a JPG, PNG, or WEBP image.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'الحد الأقصى لحجم الصورة 5 ميجابايت / Maximum image size is 5MB.';
  }
  return null;
}

// -----------------------------------------------------------------------------
// Admin Auth Permission Helper (Strictly public.admin_users; blocks customers)
// -----------------------------------------------------------------------------
export async function verifyAdminSession(): Promise<{ authorized: boolean; email: string | null }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    if (process.env.NODE_ENV === 'production') {
      return { authorized: false, email: null };
    }
    const demoSigned =
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem('miniart_demo_admin') === '1';
    return {
      authorized: demoSigned,
      email: demoSigned ? 'admin@miniartshop.jo (local preview)' : null,
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || isCustomerSyntheticEmail(user.email)) {
    return { authorized: false, email: null };
  }

  const { data: adminRow } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (adminRow) {
    return { authorized: true, email: user.email ?? null };
  }

  return { authorized: false, email: null };
}

// -----------------------------------------------------------------------------
// Customer Phone + Password Auth (Supabase Auth Synthetic Email)
// -----------------------------------------------------------------------------
export interface CustomerAuthSession {
  userId: string;
  phone: string;
  email: string;
  fullName: string;
}

const CUSTOMER_DEMO_AUTH_KEY = 'miniart_customer_demo_auth_v1';

export async function getCustomerAuthSession(): Promise<CustomerAuthSession | null> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !isCustomerSyntheticEmail(user.email)) {
      return null;
    }

    const phone =
      normalizeJordanPhone(String(user.user_metadata?.phone || '')) ||
      syntheticEmailToPhone(user.email) ||
      '';
    if (phone) saveCustomerPhoneSession(phone);

    return {
      userId: user.id,
      phone,
      email: user.email || phoneToSyntheticEmail(phone),
      fullName: String(user.user_metadata?.full_name || ''),
    };
  }

  return readLocal<CustomerAuthSession | null>(CUSTOMER_DEMO_AUTH_KEY, null);
}

export async function signUpCustomerWithPhone(input: {
  fullName: string;
  phone: string;
  password: string;
}): Promise<{ session: CustomerAuthSession | null; needsEmailConfirm: boolean }> {
  const normalizedPhone = normalizeJordanPhone(input.phone);
  const syntheticEmail = phoneToSyntheticEmail(normalizedPhone);

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: syntheticEmail,
      password: input.password,
      options: {
        data: {
          full_name: input.fullName.trim(),
          phone: normalizedPhone,
          role: 'customer',
        },
      },
    });

    if (error) throw new Error(error.message);

    // Upsert profile into public.customers
    await upsertCustomerProfile({
      phone: normalizedPhone,
      full_name: input.fullName.trim(),
      default_delivery_option: 'yarmouk_university',
      default_governorate: 'irbid',
      default_address: '',
      default_pickup_gate: '',
    });

    if (!data.session || !data.user) {
      return { session: null, needsEmailConfirm: true };
    }

    saveCustomerPhoneSession(normalizedPhone);
    return {
      session: {
        userId: data.user.id,
        phone: normalizedPhone,
        email: syntheticEmail,
        fullName: input.fullName.trim(),
      },
      needsEmailConfirm: false,
    };
  }

  // Local fallback demo auth
  await upsertCustomerProfile({
    phone: normalizedPhone,
    full_name: input.fullName.trim(),
    default_delivery_option: 'yarmouk_university',
    default_governorate: 'irbid',
    default_address: '',
    default_pickup_gate: '',
  });
  const demoSession: CustomerAuthSession = {
    userId: `cust-auth-${Date.now()}`,
    phone: normalizedPhone,
    email: syntheticEmail,
    fullName: input.fullName.trim(),
  };
  writeLocal(CUSTOMER_DEMO_AUTH_KEY, demoSession);
  saveCustomerPhoneSession(normalizedPhone);
  return { session: demoSession, needsEmailConfirm: false };
}

export async function signInCustomerWithPhone(input: {
  phone: string;
  password: string;
}): Promise<CustomerAuthSession> {
  const normalizedPhone = normalizeJordanPhone(input.phone);
  const syntheticEmail = phoneToSyntheticEmail(normalizedPhone);

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: syntheticEmail,
      password: input.password,
    });

    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid phone number or password');
    }

    saveCustomerPhoneSession(normalizedPhone);
    return {
      userId: data.user.id,
      phone: normalizedPhone,
      email: syntheticEmail,
      fullName: String(data.user.user_metadata?.full_name || ''),
    };
  }

  const profile = await lookupCustomerByPhone(normalizedPhone);
  const demoSession: CustomerAuthSession = {
    userId: profile?.id || `cust-auth-${Date.now()}`,
    phone: normalizedPhone,
    email: syntheticEmail,
    fullName: profile?.full_name || '',
  };
  writeLocal(CUSTOMER_DEMO_AUTH_KEY, demoSession);
  saveCustomerPhoneSession(normalizedPhone);
  return demoSession;
}

export async function signInUnified(input: {
  identifier: string;
  password: string;
}): Promise<
  | { kind: 'admin'; email: string }
  | { kind: 'customer'; session: CustomerAuthSession }
> {
  const raw = input.identifier.trim();

  // Email path (checks admin_users strictly; redirects admin to /admin)
  if (raw.includes('@')) {
    const cleanEmail = raw.toLowerCase();
    const supabase = getSupabaseBrowserClient();

    if (!supabase) {
      // Local preview fallback when Supabase is not configured
      if (!isCustomerSyntheticEmail(cleanEmail)) {
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem('miniart_demo_admin', '1');
        }
        return { kind: 'admin', email: cleanEmail };
      }
      const phone = syntheticEmailToPhone(cleanEmail) || cleanEmail;
      const session = await signInCustomerWithPhone({ phone, password: input.password });
      return { kind: 'customer', session };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: input.password,
    });

    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid credentials');
    }

    // If user belongs strictly to public.admin_users, route to /admin
    if (!isCustomerSyntheticEmail(data.user.email)) {
      const { authorized } = await verifyAdminSession();
      if (authorized) {
        return { kind: 'admin', email: data.user.email || cleanEmail };
      }
      // Non-admin email account cannot enter /admin
      await supabase.auth.signOut();
      throw new Error('Invalid credentials');
    }

    // Synthetic customer email path
    const phone =
      normalizeJordanPhone(String(data.user.user_metadata?.phone || '')) ||
      syntheticEmailToPhone(data.user.email) ||
      '';
    if (phone) saveCustomerPhoneSession(phone);

    return {
      kind: 'customer',
      session: {
        userId: data.user.id,
        phone,
        email: data.user.email || cleanEmail,
        fullName: String(data.user.user_metadata?.full_name || ''),
      },
    };
  }

  // Jordan phone path -> customer login
  const jordanPhoneRegex = /^(\+?962|00962|0)?7[789]\d{7}$/;
  if (!jordanPhoneRegex.test(raw)) {
    throw new Error(
      'أدخل رقم هاتف أردني صحيح (079XXXXXXX) أو بريد إلكتروني / Enter a valid Jordan phone number or email'
    );
  }

  const session = await signInCustomerWithPhone({
    phone: raw,
    password: input.password,
  });
  return { kind: 'customer', session };
}

export async function signOutCustomer(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    await supabase.auth.signOut();
  } else if (typeof window !== 'undefined') {
    window.localStorage.removeItem(CUSTOMER_DEMO_AUTH_KEY);
  }
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(LS_KEYS.customerPhoneSession);
  }
}

export async function fetchAllCustomers(): Promise<CustomerProfile[]> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []) as CustomerProfile[];
  }
  return readLocal<CustomerProfile[]>(LS_KEYS.customers, SEED_CUSTOMERS);
}

// -----------------------------------------------------------------------------
// Image Uploads (`products`, `receipts`, `custom-references`)
// -----------------------------------------------------------------------------
export async function uploadImageToStorage(
  file: File,
  bucket: StorageBucketName
): Promise<{ url: string; mode: 'supabase' | 'local' }> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const ext = file.name.split('.').pop()?.toLowerCase()?.replace(/[^a-z0-9]/g, '') || 'jpg';
    const randomId =
      typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const filePath = `${randomId}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });
    if (error) {
      throw new Error(`Supabase Storage (${bucket}): ${error.message}`);
    }
    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    return { url: data.publicUrl, mode: 'supabase' };
  }

  const dataUrl = await compressImageForLocalPreview(file);
  return { url: dataUrl, mode: 'local' };
}

// -----------------------------------------------------------------------------
// Frictionless Customer Phone Auto-Login (No Password)
// -----------------------------------------------------------------------------
export function getSavedCustomerPhone(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LS_KEYS.customerPhoneSession);
  } catch {
    return null;
  }
}

export function saveCustomerPhoneSession(phone: string): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = normalizeJordanPhone(phone);
    if (normalized.length >= 9) {
      window.localStorage.setItem(LS_KEYS.customerPhoneSession, normalized);
    }
  } catch {
    // ignore
  }
}

export async function lookupCustomerByPhone(rawPhone: string): Promise<CustomerProfile | null> {
  const phone = normalizeJordanPhone(rawPhone);
  if (phone.length < 9) return null;

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase.rpc('get_customer_by_phone', { p_phone: phone });
    if (!error && Array.isArray(data) && data.length > 0) {
      return data[0] as CustomerProfile;
    }
    return null;
  }

  const localCustomers = readLocal<CustomerProfile[]>(LS_KEYS.customers, SEED_CUSTOMERS);
  return localCustomers.find((c) => normalizeJordanPhone(c.phone) === phone) ?? null;
}

export async function upsertCustomerProfile(input: {
  phone: string;
  full_name: string;
  default_delivery_option: DeliveryOption;
  default_governorate: string;
  default_address: string;
  default_pickup_gate: string;
}): Promise<CustomerProfile> {
  const phone = normalizeJordanPhone(input.phone);
  saveCustomerPhoneSession(phone);

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase.rpc('upsert_customer_by_phone', {
      p_phone: phone,
      p_full_name: input.full_name,
      p_delivery_option: input.default_delivery_option,
      p_governorate: input.default_governorate,
      p_address: input.default_address,
      p_pickup_gate: input.default_pickup_gate,
    });
    if (!error && data) {
      return data as CustomerProfile;
    }
  }

  const now = new Date().toISOString();
  const existing = readLocal<CustomerProfile[]>(LS_KEYS.customers, SEED_CUSTOMERS);
  const found = existing.find((c) => normalizeJordanPhone(c.phone) === phone);
  const profile: CustomerProfile = {
    id: found?.id ?? `cust-prof-${Date.now()}`,
    phone,
    full_name: input.full_name.trim(),
    default_delivery_option: input.default_delivery_option,
    default_governorate: input.default_governorate || 'irbid',
    default_address: input.default_address.trim() || found?.default_address || '',
    default_pickup_gate: input.default_pickup_gate.trim() || found?.default_pickup_gate || '',
    created_at: found?.created_at ?? now,
    updated_at: now,
  };

  const next = found
    ? existing.map((c) => (c.id === found.id ? profile : c))
    : [profile, ...existing];
  writeLocal(LS_KEYS.customers, next);
  return profile;
}

// -----------------------------------------------------------------------------
// Products CRUD
// -----------------------------------------------------------------------------
export async function fetchProducts(options?: { fallbackWhenEmpty?: boolean }): Promise<Product[]> {
  const fallbackWhenEmpty = options?.fallbackWhenEmpty ?? true;
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('rail_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (!error && data) {
      if (data.length === 0 && fallbackWhenEmpty) {
        return SEED_PRODUCTS;
      }
      return data.map((row) =>
        normalizeProduct(row as Product & { category: string; ready_status?: string })
      );
    }
  }
  const local = readLocal<Array<Product & { category: string; ready_status?: string }>>(
    LS_KEYS.products,
    SEED_PRODUCTS
  );
  return local.map(normalizeProduct);
}

export async function upsertProduct(
  input: Omit<Product, 'id' | 'slug' | 'created_at'> & {
    id?: string;
    slug?: string;
    previous_image_url?: string;
  }
): Promise<Product> {
  const supabase = getSupabaseBrowserClient();
  const payload = {
    slug: input.slug || slugify(input.title_en),
    title_ar: input.title_ar,
    title_en: input.title_en,
    description_ar: input.description_ar,
    description_en: input.description_en,
    category: normalizeCategory(input.category),
    ready_status: normalizeReadyStatus(input.ready_status),
    price_jod: Number(input.price_jod),
    image_url: input.image_url,
    variants: input.variants ?? [],
    dimensions: input.dimensions,
    stock_count: Number(input.stock_count),
    is_available: input.is_available,
    featured_on_rail: input.featured_on_rail,
    rail_order: Number(input.rail_order ?? 0),
  };

  if (supabase) {
    if (input.id) {
      const { data, error } = await supabase
        .from('products')
        .update(payload)
        .eq('id', input.id)
        .select()
        .single();
      if (error) throw new Error(error.message);

      if (input.previous_image_url && input.previous_image_url !== payload.image_url) {
        await removeImageFromStorage(input.previous_image_url, 'products').catch(() => {});
      }

      return normalizeProduct(data as Product & { category: string; ready_status?: string });
    } else {
      const { data, error } = await supabase
        .from('products')
        .insert(payload)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return normalizeProduct(data as Product & { category: string; ready_status?: string });
    }
  }

  const existing = readLocal<Product[]>(LS_KEYS.products, SEED_PRODUCTS);
  const now = new Date().toISOString();
  if (input.id) {
    const updated = existing.map((p) =>
      p.id === input.id ? { ...p, ...payload, updated_at: now } : p
    );
    writeLocal(LS_KEYS.products, updated);
    return normalizeProduct(updated.find((p) => p.id === input.id)!);
  }
  const created: Product = {
    ...payload,
    id: `prod-${Date.now()}`,
    created_at: now,
    updated_at: now,
  };
  writeLocal(LS_KEYS.products, [created, ...existing]);
  return created;
}

export async function deleteProduct(product: Product): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { error } = await supabase.from('products').delete().eq('id', product.id);
    if (error) throw new Error(error.message);
    if (product.image_url) {
      await removeImageFromStorage(product.image_url, 'products').catch(() => {});
    }
    return;
  }
  const existing = readLocal<Product[]>(LS_KEYS.products, SEED_PRODUCTS);
  writeLocal(
    LS_KEYS.products,
    existing.filter((p) => p.id !== product.id)
  );
}

// -----------------------------------------------------------------------------
// Standard Orders
// -----------------------------------------------------------------------------
export async function createStandardOrder(
  payload: Omit<Order, 'id' | 'order_code' | 'status' | 'created_at' | 'updated_at'>
): Promise<Order> {
  const order_code = generateOrderCode('MA');
  const normalizedPhone = normalizeJordanPhone(payload.customer_phone);

  // Auto-login / upsert customer profile seamlessly
  const customer = await upsertCustomerProfile({
    phone: normalizedPhone,
    full_name: payload.customer_name,
    default_delivery_option: payload.delivery_option,
    default_governorate: payload.governorate,
    default_address: payload.address,
    default_pickup_gate: payload.pickup_gate,
  });

  const supabase = getSupabaseBrowserClient();
  const record = {
    ...payload,
    customer_id: supabase ? customer.id : customer.id,
    customer_phone: normalizedPhone,
    order_code,
    status: 'reviewing' as const,
  };

  if (supabase) {
    const { error } = await supabase.from('orders').insert(record);
    if (error) throw new Error(error.message);
    return {
      ...record,
      id: order_code,
      created_at: new Date().toISOString(),
    };
  }

  const now = new Date().toISOString();
  const created: Order = {
    ...record,
    id: `ord-${Date.now()}`,
    created_at: now,
    updated_at: now,
  };
  const existing = readLocal<Order[]>(LS_KEYS.orders, SEED_ORDERS);
  writeLocal(LS_KEYS.orders, [created, ...existing]);
  return created;
}

export async function fetchAllOrders(): Promise<Order[]> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map((row) => ({
      ...row,
      subtotal_jod: Number(row.subtotal_jod),
      delivery_fee_jod: Number(row.delivery_fee_jod),
      total_jod: Number(row.total_jod),
    })) as Order[];
  }
  return readLocal<Order[]>(LS_KEYS.orders, SEED_ORDERS);
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { error } = await supabase.from('orders').update({ status }).eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const existing = readLocal<Order[]>(LS_KEYS.orders, SEED_ORDERS);
  writeLocal(
    LS_KEYS.orders,
    existing.map((o) =>
      o.id === id ? { ...o, status, updated_at: new Date().toISOString() } : o
    )
  );
}

// -----------------------------------------------------------------------------
// Custom Orders (Commissions)
// -----------------------------------------------------------------------------
export async function createCustomOrder(
  payload: Omit<CustomOrder, 'id' | 'order_code' | 'status' | 'created_at' | 'updated_at'>
): Promise<CustomOrder> {
  const order_code = generateOrderCode('MAC');
  const normalizedPhone = normalizeJordanPhone(payload.customer_phone);

  const customer = await upsertCustomerProfile({
    phone: normalizedPhone,
    full_name: payload.customer_name,
    default_delivery_option: payload.delivery_option,
    default_governorate: payload.governorate,
    default_address: payload.address,
    default_pickup_gate: payload.pickup_gate,
  });

  const supabase = getSupabaseBrowserClient();
  const record = {
    ...payload,
    customer_id: customer.id,
    customer_phone: normalizedPhone,
    order_code,
    status: 'reviewing' as const,
  };

  if (supabase) {
    const { error } = await supabase.from('custom_orders').insert(record);
    if (error) throw new Error(error.message);
    return {
      ...record,
      id: order_code,
      created_at: new Date().toISOString(),
    };
  }

  const now = new Date().toISOString();
  const created: CustomOrder = {
    ...record,
    id: `cust-${Date.now()}`,
    created_at: now,
    updated_at: now,
  };
  const existing = readLocal<CustomOrder[]>(LS_KEYS.customOrders, SEED_CUSTOM_ORDERS);
  writeLocal(LS_KEYS.customOrders, [created, ...existing]);
  return created;
}

export async function fetchAllCustomOrders(): Promise<CustomOrder[]> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('custom_orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map((row) => ({
      ...row,
      base_price_jod: Number(row.base_price_jod),
      gift_wrap_fee_jod: Number(row.gift_wrap_fee_jod),
      delivery_fee_jod: Number(row.delivery_fee_jod),
      total_jod: Number(row.total_jod),
    })) as CustomOrder[];
  }
  return readLocal<CustomOrder[]>(LS_KEYS.customOrders, SEED_CUSTOM_ORDERS);
}

export async function updateCustomOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { error } = await supabase.from('custom_orders').update({ status }).eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const existing = readLocal<CustomOrder[]>(LS_KEYS.customOrders, SEED_CUSTOM_ORDERS);
  writeLocal(
    LS_KEYS.customOrders,
    existing.map((o) =>
      o.id === id ? { ...o, status, updated_at: new Date().toISOString() } : o
    )
  );
}

// -----------------------------------------------------------------------------
// Unified Order Tracking Lookup (Order ID OR Customer Phone Number)
// -----------------------------------------------------------------------------
export async function trackOrdersByQuery(rawQuery: string): Promise<TrackedOrderSummary[]> {
  const cleanCode = rawQuery.trim().toUpperCase();
  const normalizedPhone = normalizeJordanPhone(rawQuery);
  if (!cleanCode) return [];

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase.rpc('track_orders_by_query', {
      p_query: rawQuery.trim(),
    });
    if (!error && Array.isArray(data)) {
      return data.map((row) => ({
        ...row,
        total_jod: Number(row.total_jod),
      })) as TrackedOrderSummary[];
    }
    return [];
  }

  const orders = readLocal<Order[]>(LS_KEYS.orders, SEED_ORDERS);
  const customOrders = readLocal<CustomOrder[]>(LS_KEYS.customOrders, SEED_CUSTOM_ORDERS);

  const matchesOrder = (code: string, phone: string) =>
    code.toUpperCase() === cleanCode ||
    (normalizedPhone.length >= 9 && normalizeJordanPhone(phone) === normalizedPhone);

  const standardMatches: TrackedOrderSummary[] = orders
    .filter((o) => matchesOrder(o.order_code, o.customer_phone))
    .map((o) => ({
      order_code: o.order_code,
      order_kind: 'standard',
      customer_first_name: o.customer_name.split(' ')[0] || o.customer_name,
      delivery_option: o.delivery_option,
      governorate: o.governorate,
      pickup_gate: o.pickup_gate,
      pickup_time: o.pickup_time,
      payment_method: o.payment_method,
      status: o.status,
      total_jod: o.total_jod,
      summary_ar: `طلب متجر (${o.items.length} قطعة)`,
      summary_en: `Store Order (${o.items.length} items)`,
      created_at: o.created_at,
      updated_at: o.updated_at || o.created_at,
    }));

  const customMatches: TrackedOrderSummary[] = customOrders
    .filter((c) => matchesOrder(c.order_code, c.customer_phone))
    .map((c) => ({
      order_code: c.order_code,
      order_kind: 'custom',
      customer_first_name: c.customer_name.split(' ')[0] || c.customer_name,
      delivery_option: c.delivery_option,
      governorate: c.governorate,
      pickup_gate: c.pickup_gate,
      pickup_time: c.pickup_time,
      payment_method: c.payment_method,
      status: c.status,
      total_jod: c.total_jod,
      summary_ar: `لوحة مخصصة: ${c.custom_text} (${c.size_label_ar})`,
      summary_en: `Custom Painting: ${c.custom_text} (${c.size_label_en})`,
      created_at: c.created_at,
      updated_at: c.updated_at || c.created_at,
    }));

  return [...standardMatches, ...customMatches].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

// -----------------------------------------------------------------------------
// Site Settings
// -----------------------------------------------------------------------------
export async function fetchSiteSettings(): Promise<SiteSettings> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('site_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();

    if (!error && data) {
      const rawFee = Number(data.flat_delivery_fee_jod ?? DEFAULT_SITE_SETTINGS.flat_delivery_fee_jod);
      const effectiveFee = rawFee === 2 ? DEFAULT_SITE_SETTINGS.flat_delivery_fee_jod : rawFee;
      const rawMarqueeAr = String(data.marquee_ar || DEFAULT_SITE_SETTINGS.marquee_ar);
      const rawMarqueeEn = String(data.marquee_en || DEFAULT_SITE_SETTINGS.marquee_en);
      return {
        ...DEFAULT_SITE_SETTINGS,
        ...data,
        marquee_ar: rawMarqueeAr.replace(/2 د\.أ/g, '2.5 د.أ'),
        marquee_en: rawMarqueeEn.replace(/\b2 JOD\b/g, '2.5 JOD'),
        flat_delivery_fee_jod: effectiveFee,
        gift_wrap_fee_jod: 0,
      };
    }
  }

  const local = readLocal<SiteSettings>(LS_KEYS.settings, DEFAULT_SITE_SETTINGS);
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...local,
  };
}

export async function saveSiteSettings(settings: SiteSettings): Promise<SiteSettings> {
  const supabase = getSupabaseBrowserClient();
  const payload = {
    id: 'default',
    marquee_ar: settings.marquee_ar,
    marquee_en: settings.marquee_en,
    instagram_handle: settings.instagram_handle,
    whatsapp_number: settings.whatsapp_number,
    cliq_number: settings.cliq_number,
    flat_delivery_fee_jod: Number(settings.flat_delivery_fee_jod),
    gift_wrap_fee_jod: 0,
    custom_turnaround_text: settings.custom_turnaround_text || DEFAULT_SITE_SETTINGS.custom_turnaround_text,
    custom_turnaround_en: settings.custom_turnaround_en || DEFAULT_SITE_SETTINGS.custom_turnaround_en,
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('site_settings')
      .upsert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...data,
      flat_delivery_fee_jod: Number(data.flat_delivery_fee_jod),
      gift_wrap_fee_jod: 0,
    };
  }

  const saved = { ...payload, updated_at: new Date().toISOString() };
  writeLocal(LS_KEYS.settings, saved);
  return saved;
}

// -----------------------------------------------------------------------------
// Promo Codes (أكواد الخصم)
// -----------------------------------------------------------------------------
export async function fetchPromoCodes(): Promise<PromoCode[]> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('promo_codes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      throw new Error(`Promo codes: ${error.message}`);
    }
    return (data || []).map((r) => ({ ...r, discount_percent: Number(r.discount_percent) })) as PromoCode[];
  }
  return readLocal<PromoCode[]>(LS_KEYS.promoCodes, SEED_PROMO_CODES);
}

export async function validatePromoCode(rawCode: string): Promise<PromoCode | null> {
  const clean = rawCode.trim().toUpperCase();
  if (!clean) return null;

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('promo_codes')
      .select('*')
      .eq('code', clean)
      .eq('is_active', true)
      .maybeSingle();
    if (!error && data) {
      return { ...data, discount_percent: Number(data.discount_percent) } as PromoCode;
    }
    if (!error) return null;
  }

  const local = readLocal<PromoCode[]>(LS_KEYS.promoCodes, SEED_PROMO_CODES);
  return local.find((p) => p.code.toUpperCase() === clean && p.is_active) ?? null;
}

export async function createPromoCode(input: {
  code: string;
  discount_percent: number;
}): Promise<PromoCode> {
  const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 2) {
    throw new Error('كود الخصم قصير جداً / Promo code is too short');
  }
  const pct = Math.max(1, Math.min(90, Math.round(Number(input.discount_percent))));

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('promo_codes')
      .insert({ code: cleanCode, discount_percent: pct, is_active: true })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { ...data, discount_percent: Number(data.discount_percent) } as PromoCode;
  }

  const existing = readLocal<PromoCode[]>(LS_KEYS.promoCodes, SEED_PROMO_CODES);
  if (existing.some((p) => p.code.toUpperCase() === cleanCode)) {
    throw new Error('هذا الكود موجود مسبقاً / Promo code already exists');
  }
  const created: PromoCode = {
    id: `promo-${Date.now()}`,
    code: cleanCode,
    discount_percent: pct,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  writeLocal(LS_KEYS.promoCodes, [created, ...existing]);
  return created;
}

export async function togglePromoCode(id: string, is_active: boolean): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    if (!UUID_REGEX.test(id)) {
      throw new Error('هذا الكود تجريبي محلي وليس محفوظاً في قاعدة البيانات.');
    }
    const { data, error } = await supabase
      .from('promo_codes')
      .update({ is_active })
      .eq('id', id)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      throw new Error('لم يتم تحديث الكود — تحقق من صلاحيات الإدارة (RLS) في Supabase.');
    }
    return;
  }
  const existing = readLocal<PromoCode[]>(LS_KEYS.promoCodes, SEED_PROMO_CODES);
  writeLocal(
    LS_KEYS.promoCodes,
    existing.map((p) => (p.id === id ? { ...p, is_active } : p))
  );
}

export async function deletePromoCode(id: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    if (!UUID_REGEX.test(id)) {
      return;
    }
    const { data, error } = await supabase
      .from('promo_codes')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      throw new Error('لم يتم حذف كود الخصم — تحقق من صلاحيات الحذف (RLS / GRANT DELETE) في Supabase.');
    }
    return;
  }
  const existing = readLocal<PromoCode[]>(LS_KEYS.promoCodes, SEED_PROMO_CODES);
  writeLocal(
    LS_KEYS.promoCodes,
    existing.filter((p) => p.id !== id)
  );
}

// -----------------------------------------------------------------------------
// Ready-Made Gift Bundles (باقات الهدايا)
// -----------------------------------------------------------------------------
export async function fetchGiftBundles(): Promise<GiftBundle[]> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('gift_bundles')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      throw new Error(`Gift bundles: ${error.message}`);
    }
    return (data || []).map((b) => ({
      ...b,
      original_price_jod: Number(b.original_price_jod),
      bundle_price_jod: Number(b.bundle_price_jod),
    })) as GiftBundle[];
  }
  return readLocal<GiftBundle[]>(LS_KEYS.bundles, SEED_GIFT_BUNDLES);
}

export async function upsertGiftBundle(
  input: Omit<GiftBundle, 'id' | 'created_at'> & { id?: string }
): Promise<GiftBundle> {
  const payload = {
    title_ar: input.title_ar.trim(),
    title_en: input.title_en.trim() || input.title_ar.trim(),
    description_ar: input.description_ar.trim(),
    description_en: input.description_en.trim(),
    items_summary_ar: input.items_summary_ar.trim(),
    items_summary_en: input.items_summary_en.trim() || input.items_summary_ar.trim(),
    image_url: input.image_url.trim(),
    original_price_jod: Number(input.original_price_jod),
    bundle_price_jod: Number(input.bundle_price_jod),
    is_active: input.is_active,
  };

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    if (input.id && UUID_REGEX.test(input.id)) {
      const { data, error } = await supabase
        .from('gift_bundles')
        .update(payload)
        .eq('id', input.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        ...data,
        original_price_jod: Number(data.original_price_jod),
        bundle_price_jod: Number(data.bundle_price_jod),
      } as GiftBundle;
    }
    const { data, error } = await supabase
      .from('gift_bundles')
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      ...data,
      original_price_jod: Number(data.original_price_jod),
      bundle_price_jod: Number(data.bundle_price_jod),
    } as GiftBundle;
  }

  const existing = readLocal<GiftBundle[]>(LS_KEYS.bundles, SEED_GIFT_BUNDLES);
  if (input.id) {
    const next = existing.map((b) => (b.id === input.id ? { ...b, ...payload } : b));
    writeLocal(LS_KEYS.bundles, next);
    return next.find((b) => b.id === input.id)!;
  }
  const created: GiftBundle = {
    ...payload,
    id: `bundle-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  writeLocal(LS_KEYS.bundles, [created, ...existing]);
  return created;
}

export async function deleteGiftBundle(id: string, imageUrl?: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    if (!UUID_REGEX.test(id)) {
      return;
    }
    const { data, error } = await supabase
      .from('gift_bundles')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      throw new Error('لم يتم حذف الباقة — تحقق من صلاحيات الحذف (RLS / GRANT DELETE) في Supabase.');
    }
    if (imageUrl) {
      await removeImageFromStorage(imageUrl, 'products').catch(() => {});
    }
    return;
  }
  const existing = readLocal<GiftBundle[]>(LS_KEYS.bundles, SEED_GIFT_BUNDLES);
  writeLocal(
    LS_KEYS.bundles,
    existing.filter((b) => b.id !== id)
  );
}

// -----------------------------------------------------------------------------
// Customer Feedback & Bazaars Gallery (Real Supabase Rows Only — No Demo Fallback)
// -----------------------------------------------------------------------------
export async function fetchFeedbackItems(): Promise<FeedbackItem[]> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('feedback_images')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      throw new Error(`Feedback: ${error.message}`);
    }
    return (data || []) as FeedbackItem[];
  }
  return readLocal<FeedbackItem[]>(LS_KEYS.feedback, []);
}

export async function createFeedbackItem(
  input: Omit<FeedbackItem, 'id' | 'created_at'>
): Promise<FeedbackItem> {
  const payload = {
    image_url: input.image_url.trim(),
    caption_ar: input.caption_ar.trim(),
    caption_en: input.caption_en.trim() || input.caption_ar.trim(),
    kind: input.kind,
  };

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('feedback_images')
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as FeedbackItem;
  }

  const existing = readLocal<FeedbackItem[]>(LS_KEYS.feedback, []);
  const created: FeedbackItem = {
    ...payload,
    id: `fb-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  writeLocal(LS_KEYS.feedback, [created, ...existing]);
  return created;
}

export async function deleteFeedbackItem(item: FeedbackItem): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    if (!UUID_REGEX.test(item.id)) {
      return;
    }
    const { data, error } = await supabase
      .from('feedback_images')
      .delete()
      .eq('id', item.id)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      throw new Error('لم يتم حذف العنصر — تحقق من صلاحيات الحذف (RLS / GRANT DELETE) في Supabase.');
    }
    if (item.image_url) {
      await removeImageFromStorage(item.image_url, 'feedback').catch(() => {});
    }
    return;
  }
  const existing = readLocal<FeedbackItem[]>(LS_KEYS.feedback, []);
  writeLocal(
    LS_KEYS.feedback,
    existing.filter((f) => f.id !== item.id)
  );
}

export { isSupabaseConfigured };
