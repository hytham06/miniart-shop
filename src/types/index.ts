export type Locale = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';

export type ProductCategory = 'canvas' | 'wood' | 'keychain' | 'necklace' | 'sold_out';
export type ReadyStatus = 'ready_now' | 'made_to_order' | 'sold_out';
export type ArtworkType = 'cartoon' | 'calligraphy' | 'mixed';
export type DeliveryOption = 'yarmouk_university' | 'jordan_delivery';
export type PaymentMethod = 'cod' | 'cliq';
export type OrderStatus =
  | 'reviewing'
  | 'preparing'
  | 'ready_for_pickup'
  | 'delivered'
  | 'cancelled';

export interface ProductVariant {
  id: string;
  label_ar: string;
  label_en: string;
  price_delta: number;
}

export interface Product {
  id: string;
  slug: string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  category: ProductCategory;
  ready_status: ReadyStatus;
  price_jod: number;
  image_url: string;
  gallery_urls?: string[];
  variants: ProductVariant[];
  dimensions: string;
  stock_count: number;
  is_available: boolean;
  featured_on_rail: boolean;
  rail_order: number;
  created_at: string;
  updated_at?: string;
}

export interface CustomerProfile {
  id: string;
  phone: string;
  full_name: string;
  default_delivery_option: DeliveryOption;
  default_governorate: string;
  default_address: string;
  default_pickup_gate: string;
  created_at?: string;
  updated_at?: string;
}

export interface CartItem {
  key: string;
  productId: string;
  title_ar: string;
  title_en: string;
  category: ProductCategory | 'bundle';
  image_url: string;
  variantId: string;
  variantLabel_ar: string;
  variantLabel_en: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

export interface OrderLineItem {
  product_id: string;
  title_ar: string;
  title_en: string;
  variant_label_ar: string;
  variant_label_en: string;
  unit_price_jod: number;
  quantity: number;
  image_url: string;
}

export interface Order {
  id: string;
  order_code: string;
  customer_id?: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_option: DeliveryOption;
  governorate: string;
  address: string;
  pickup_gate: string;
  pickup_time: string;
  notes: string;
  gift_wrap?: boolean;
  gift_message?: string;
  promo_code?: string;
  discount_jod?: number;
  payment_method: PaymentMethod;
  receipt_image_url: string | null;
  items: OrderLineItem[];
  subtotal_jod: number;
  delivery_fee_jod: number;
  total_jod: number;
  status: OrderStatus;
  created_at: string;
  updated_at?: string;
}

export interface CustomOrder {
  id: string;
  order_code: string;
  customer_id?: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_option: DeliveryOption;
  governorate: string;
  address: string;
  pickup_gate: string;
  pickup_time: string;
  payment_method: PaymentMethod;
  receipt_image_url: string | null;
  custom_text: string;
  artwork_type: ArtworkType;
  size_id: string;
  size_label_ar: string;
  size_label_en: string;
  reference_image_url: string | null;
  gift_wrap: boolean;
  gift_card_message: string;
  notes: string;
  base_price_jod: number;
  gift_wrap_fee_jod: number;
  delivery_fee_jod: number;
  total_jod: number;
  status: OrderStatus;
  created_at: string;
  updated_at?: string;
}

export interface TrackedOrderSummary {
  order_code: string;
  order_kind: 'standard' | 'custom';
  customer_first_name: string;
  delivery_option: DeliveryOption;
  governorate: string;
  pickup_gate: string;
  pickup_time: string;
  payment_method: PaymentMethod;
  status: OrderStatus;
  total_jod: number;
  summary_ar: string;
  summary_en: string;
  created_at: string;
  updated_at: string;
}

export type GovernorateId =
  | 'irbid'
  | 'amman'
  | 'zarqa'
  | 'jerash'
  | 'ajloun'
  | 'mafraq'
  | 'balqa'
  | 'madaba'
  | 'karak'
  | 'tafilah'
  | 'maan'
  | 'aqaba';

export interface SiteSettings {
  id: string;
  marquee_ar: string;
  marquee_en: string;
  instagram_handle: string;
  whatsapp_number: string;
  cliq_number: string;
  flat_delivery_fee_jod: number;
  gift_wrap_fee_jod: number;
  custom_turnaround_text: string;
  custom_turnaround_en: string;
  updated_at?: string;
}

export interface PromoCode {
  id: string;
  code: string;
  discount_percent: number;
  is_active: boolean;
  created_at: string;
}

export interface GiftBundle {
  id: string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  items_summary_ar: string;
  items_summary_en: string;
  image_url: string;
  original_price_jod: number;
  bundle_price_jod: number;
  is_active: boolean;
  created_at: string;
}

export interface FeedbackItem {
  id: string;
  image_url: string;
  caption_ar: string;
  caption_en: string;
  kind: 'feedback' | 'bazaar';
  created_at: string;
}

export interface CustomSizeOption {
  id: string;
  label_ar: string;
  label_en: string;
  dimensions: string;
  basePriceJod: number;
  badge_ar?: string;
  badge_en?: string;
}
