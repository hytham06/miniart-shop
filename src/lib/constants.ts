import type {
  CustomSizeOption,
  GovernorateId,
  Locale,
  OrderStatus,
  Product,
  ProductCategory,
  SiteSettings,
} from '@/types';

export const CLIQ_NUMBER_DEFAULT = '0790307251';
export const FLAT_DELIVERY_FEE_JOD = 2.5;

export const PRODUCT_CATEGORIES: Array<{
  id: ProductCategory;
  ar: string;
  en: string;
  singular_ar: string;
  singular_en: string;
}> = [
  { id: 'canvas', ar: 'لوحات كانفس', en: 'Canvas Paintings', singular_ar: 'لوحة كانفس', singular_en: 'Canvas Painting' },
  { id: 'wood', ar: 'خشب', en: 'Wood Art', singular_ar: 'قطعة خشب', singular_en: 'Wood Piece' },
  { id: 'keychain', ar: 'ميداليات', en: 'Keychains', singular_ar: 'ميدالية', singular_en: 'Keychain' },
  { id: 'necklace', ar: 'سناسيل', en: 'Necklaces', singular_ar: 'سنسال', singular_en: 'Necklace' },
  { id: 'sold_out', ar: 'سولد اوت', en: 'Sold Out', singular_ar: 'قطعة سولد اوت', singular_en: 'Sold Out Piece' },
];

export function getCategoryLabel(category: ProductCategory | string, locale: Locale = 'ar'): string {
  const normalized = category === 'ready_painting' || category === 'painting' ? 'canvas' : category;
  const found = PRODUCT_CATEGORIES.find((c) => c.id === normalized);
  if (!found) return normalized;
  return locale === 'ar' ? found.ar : found.en;
}

export function isProductSoldOut(product: Pick<Product, 'is_available' | 'stock_count' | 'ready_status' | 'category'>): boolean {
  return (
    !product.is_available ||
    product.stock_count <= 0 ||
    product.ready_status === 'sold_out' ||
    product.category === 'sold_out'
  );
}

export const JORDAN_GOVERNORATES: Array<{
  id: GovernorateId;
  ar: string;
  en: string;
}> = [
  { id: 'irbid', ar: 'إربد', en: 'Irbid' },
  { id: 'amman', ar: 'عمّان', en: 'Amman' },
  { id: 'zarqa', ar: 'الزرقاء', en: 'Zarqa' },
  { id: 'jerash', ar: 'جرش', en: 'Jerash' },
  { id: 'ajloun', ar: 'عجلون', en: 'Ajloun' },
  { id: 'mafraq', ar: 'المفرق', en: 'Mafraq' },
  { id: 'balqa', ar: 'البلقاء (السلط)', en: 'Balqa (Al-Salt)' },
  { id: 'madaba', ar: 'مأدبا', en: 'Madaba' },
  { id: 'karak', ar: 'الكرك', en: 'Karak' },
  { id: 'tafilah', ar: 'الطفيلة', en: 'Tafilah' },
  { id: 'maan', ar: 'معان', en: "Ma'an" },
  { id: 'aqaba', ar: 'العقبة', en: 'Aqaba' },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'default',
  marquee_ar:
    'تسليم مجاني داخل جامعة اليرموك • تغليف هدية وبطاقة مجاناً • توصيل بـ 2.5 د.أ لكل الأردن • كليك 0790307251 • @miniartshop_',
  marquee_en:
    'Free Yarmouk University Pickup • Free Gift Wrap & Card • 2.5 JOD All-Jordan Delivery • CliQ 0790307251 • @miniartshop_',
  instagram_handle: process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE || 'miniartshop_',
  whatsapp_number: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '962790307251',
  cliq_number: CLIQ_NUMBER_DEFAULT,
  flat_delivery_fee_jod: FLAT_DELIVERY_FEE_JOD,
  gift_wrap_fee_jod: 0,
  custom_turnaround_text: '3 - 5 أيام عمل',
  custom_turnaround_en: '3 - 5 business days',
};

export const CUSTOM_SIZE_OPTIONS: CustomSizeOption[] = [
  {
    id: 'mini-15x15',
    label_ar: '15×15 سم',
    label_en: '15×15 cm',
    dimensions: '15 × 15 cm',
    basePriceJod: 10,
  },
  {
    id: 'studio-20x20',
    label_ar: '20×20 سم',
    label_en: '20×20 cm',
    dimensions: '20 × 20 cm',
    basePriceJod: 15,
    badge_ar: 'الأكثر طلباً',
    badge_en: 'Popular',
  },
  {
    id: 'gallery-25x30',
    label_ar: '25×30 سم',
    label_en: '25×30 cm',
    dimensions: '25 × 30 cm',
    basePriceJod: 22,
  },
  {
    id: 'statement-30x40',
    label_ar: '30×40 سم',
    label_en: '30×40 cm',
    dimensions: '30 × 40 cm',
    basePriceJod: 30,
  },
];

export const ARTWORK_TYPE_PRICES: Record<'cartoon' | 'calligraphy' | 'mixed', number> = {
  cartoon: 12,
  calligraphy: 10,
  mixed: 15,
};

export const ARTWORK_TYPE_SURCHARGE: Record<'cartoon' | 'calligraphy' | 'mixed', number> = {
  cartoon: 0,
  calligraphy: 0,
  mixed: 3,
};

export const ORDER_STATUS_STEPS: Array<{
  id: Exclude<OrderStatus, 'cancelled'>;
  ar: string;
  en: string;
  desc_ar: string;
  desc_en: string;
}> = [
  {
    id: 'reviewing',
    ar: 'قيد المراجعة',
    en: 'Under Review',
    desc_ar: 'وصلنا طلبك وبنراجع التفاصيل.',
    desc_en: 'We received your order and are reviewing details.',
  },
  {
    id: 'preparing',
    ar: 'جاري التجهيز',
    en: 'Preparing',
    desc_ar: 'جاري تجهيز أو رسم قطعتك يدوياً.',
    desc_en: 'Your artwork is being hand-painted or prepared.',
  },
  {
    id: 'ready_for_pickup',
    ar: 'جاهز للتسليم',
    en: 'Ready for Delivery / Pickup',
    desc_ar: 'الطلب جاهز للتسليم في جامعة اليرموك أو مع شركة التوصيل.',
    desc_en: 'Ready for Yarmouk University pickup or out with our courier.',
  },
  {
    id: 'delivered',
    ar: 'تم التسليم',
    en: 'Delivered',
    desc_ar: 'تم تسليم الطلب بنجاح.',
    desc_en: 'Order delivered.',
  },
];

export function formatJod(amount: number, locale: 'ar' | 'en' = 'ar'): string {
  const fixed = Number.isFinite(amount) ? amount.toFixed(2).replace(/\.00$/, '') : '0';
  return locale === 'ar' ? `${fixed} د.أ` : `${fixed} JOD`;
}

export function getGovernorateLabel(id: string, locale: 'ar' | 'en'): string {
  const found = JORDAN_GOVERNORATES.find((g) => g.id === id);
  if (!found) return id;
  return locale === 'ar' ? found.ar : found.en;
}

export const CUSTOMER_AUTH_DOMAIN = 'customers.miniartshop.jo';

export function normalizeJordanPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00962')) return `0${digits.slice(5)}`;
  if (digits.startsWith('962')) return `0${digits.slice(3)}`;
  if (digits.length === 9 && digits.startsWith('7')) return `0${digits}`;
  return digits;
}

export function phoneToSyntheticEmail(rawPhone: string): string {
  const normalized = normalizeJordanPhone(rawPhone);
  const intl = normalized.startsWith('0') ? `962${normalized.slice(1)}` : normalized;
  return `${intl}@${CUSTOMER_AUTH_DOMAIN}`;
}

export function isCustomerSyntheticEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${CUSTOMER_AUTH_DOMAIN}`);
}

export function syntheticEmailToPhone(email?: string | null): string | null {
  if (!email || !isCustomerSyntheticEmail(email)) return null;
  const local = email.split('@')[0] || '';
  return normalizeJordanPhone(local);
}

export function generateOrderCode(prefix: 'MA' | 'MAC'): string {
  const year = new Date().getFullYear();
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = new Uint8Array(8);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let token = '';
  for (let i = 0; i < bytes.length; i += 1) {
    token += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}-${year}-${token}`;
}
