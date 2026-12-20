import { z } from 'zod';

const jordanPhoneRegex = /^(\+?962|00962|0)?7[789]\d{7}$/;

export const checkoutSchema = z
  .object({
    customer_name: z
      .string()
      .trim()
      .min(2, 'يرجى إدخال الاسم / Please enter your name')
      .max(80),
    customer_phone: z
      .string()
      .trim()
      .regex(
        jordanPhoneRegex,
        'أدخل رقم هاتف أردني صحيح (079XXXXXXX) / Enter a valid Jordan mobile number'
      ),
    delivery_option: z.enum(['yarmouk_university', 'jordan_delivery']),
    governorate: z.string().default('irbid'),
    address: z.string().trim().max(240).optional().default(''),
    pickup_gate: z.string().trim().max(160).optional().default(''),
    pickup_time: z.string().trim().max(120).optional().default(''),
    notes: z.string().trim().max(400).optional().default(''),
    payment_method: z.enum(['cod', 'cliq']),
  })
  .superRefine((data, ctx) => {
    if (data.delivery_option === 'jordan_delivery' && data.address.trim().length < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['address'],
        message: 'يرجى كتابة عنوان التوصيل / Please provide your delivery address',
      });
    }
  });

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const customOrderSchema = z
  .object({
    customer_name: z
      .string()
      .trim()
      .min(2, 'يرجى إدخال اسمك / Please enter your name')
      .max(80),
    customer_phone: z
      .string()
      .trim()
      .regex(
        jordanPhoneRegex,
        'أدخل رقم هاتف أردني صحيح (079XXXXXXX) / Enter a valid Jordan mobile number'
      ),
    delivery_option: z.enum(['yarmouk_university', 'jordan_delivery']),
    governorate: z.string().default('irbid'),
    address: z.string().trim().max(240).optional().default(''),
    pickup_gate: z.string().trim().max(160).optional().default(''),
    pickup_time: z.string().trim().max(120).optional().default(''),
    payment_method: z.enum(['cod', 'cliq']).default('cod'),
    custom_text: z
      .string()
      .trim()
      .min(1, 'أدخل الاسم أو الفكرة المطلوبة / Enter the name or artwork text')
      .max(120),
    artwork_type: z.enum(['cartoon', 'calligraphy', 'mixed']),
    size_id: z.string().optional().default('standard'),
    gift_wrap: z.boolean().default(false),
    gift_card_message: z.string().trim().max(200).optional().default(''),
    notes: z.string().trim().max(500).optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.delivery_option === 'jordan_delivery' && data.address.trim().length < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['address'],
        message: 'يرجى كتابة عنوان التوصيل / Please provide your delivery address',
      });
    }
  });

export type CustomOrderFormValues = z.infer<typeof customOrderSchema>;

export const productFormSchema = z.object({
  title_ar: z.string().trim().min(2, 'العنوان بالعربي مطلوب / Arabic title required').max(120),
  title_en: z.string().trim().min(2, 'العنوان بالإنجليزي مطلوب / English title required').max(120),
  description_ar: z.string().trim().max(600).default(''),
  description_en: z.string().trim().max(600).default(''),
  category: z.enum(['canvas', 'wood', 'keychain', 'necklace', 'sold_out']),
  ready_status: z.enum(['ready_now', 'made_to_order', 'sold_out']).default('ready_now'),
  price_jod: z.coerce.number().min(0.5, 'السعر يجب أن يكون 0.5 د.أ على الأقل').max(5000),
  dimensions: z.string().trim().max(120).default(''),
  stock_count: z.coerce.number().int().min(0).max(9999),
  is_available: z.boolean().default(true),
  featured_on_rail: z.boolean().default(false),
  rail_order: z.coerce.number().int().min(0).max(999).default(0),
  image_url: z.string().trim().min(1, 'صورة المنتج مطلوبة / Product image is required'),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export const orderTrackingSchema = z.object({
  query: z
    .string()
    .trim()
    .min(4, 'أدخل رقم الطلب أو رقم الهاتف / Enter Order ID or phone number')
    .max(32),
});

export const customerLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(5, 'أدخل رقم الهاتف أو البريد الإلكتروني / Enter your phone number or email')
    .max(120),
  password: z
    .string()
    .min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل / Password must be at least 6 characters')
    .max(72),
});

export const customerSignupSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'يرجى إدخال اسمك الكامل / Please enter your full name')
    .max(80),
  phone: z
    .string()
    .trim()
    .regex(
      jordanPhoneRegex,
      'أدخل رقم هاتف أردني صحيح (079XXXXXXX) / Enter a valid Jordan mobile number'
    ),
  password: z
    .string()
    .min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل / Password must be at least 6 characters')
    .max(72),
});
