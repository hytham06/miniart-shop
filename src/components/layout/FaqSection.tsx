'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { CLIQ_NUMBER_DEFAULT } from '@/lib/constants';

export function FaqSection() {
  const { locale, settings } = useApp();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const cliq = settings.cliq_number || CLIQ_NUMBER_DEFAULT;
  const turnaround =
    locale === 'ar' ? settings.custom_turnaround_text : settings.custom_turnaround_en;

  const items =
    locale === 'ar'
      ? [
          {
            q: 'كيف أطلب لوحة مخصصة؟',
            a: `ادخل على صفحة «لوحة مخصصة»، اكتب الاسم أو وصف الشخصية، اختر نوع العمل (للوحات والميداليات)، وأرفق صورة مرجعية إذا وجدت. تتراوح الأسعار التقديرية بين 2 - 5 د.أ ومدة التجهيز عادةً ${turnaround}، ويتم تأكيد السعر النهائي وتفاصيل التوصيل أو الاستلام معك عبر رسالة واتساب.`,
          },
          {
            q: 'هل يمكنني رؤية اللوحة أو طلب تعديل قبل التسليم؟',
            a: 'نعم، قبل تغليف اللوحة المخصصة نرسل لك صورة للعمل النهائي للتأكد من رضاك، ويمكن عمل تعديلات بسيطة على الألوان أو التفاصيل قبل الشحن.',
          },
          {
            q: 'كيف يعمل التسليم المجاني داخل جامعة اليرموك؟',
            a: 'اختر «جامعة اليرموك (تسليم داخل الجامعة)» عند إتمام الطلب بسعر 0 د.أ، وسيتم تحديد مكان ووقت الاستلام معك عبر رسالة واتساب للتسليم داخل الحرم الجامعي.',
          },
          {
            q: 'كم تكلفة التوصيل لإربد وباقي المحافظات؟',
            a: `التوصيل بسعر موحّد ${settings.flat_delivery_fee_jod} د.أ لإربد ولجميع محافظات الأردن، مع تغليف هدية وبطاقة إهداء مجانية عند الطلب.`,
          },
          {
            q: `ما هي طرق الدفع المتاحة (كليك ${cliq} والدفع عند الاستلام)؟`,
            a: `يمكنك الدفع كاش عند الاستلام، أو التحويل عبر كليك (CliQ) على الرقم ${cliq} مع إمكانية إرفاق صورة إيصال التحويل مباشرة من صفحة الطلب.`,
          },
        ]
      : [
          {
            q: 'How does ordering a custom painting or keychain work?',
            a: `Open the Custom Order page, enter your name or cartoon idea, choose the artwork style (for paintings and keychains), and attach an optional reference photo. Estimated prices range from 2 - 5 JOD with a typical turnaround of ${turnaround}, and the final cost along with pickup or delivery details are confirmed via WhatsApp.`,
          },
          {
            q: 'Can I preview the painting or request tweaks before delivery?',
            a: 'Yes. Before packing a custom piece, we send you a photo of the finished painting so you can confirm or request minor color/detail adjustments.',
          },
          {
            q: 'How does free pickup at Yarmouk University work?',
            a: 'Choose "Yarmouk University (On-Campus Pickup)" at checkout for 0 JOD, and we will coordinate the pickup location and time with you via WhatsApp right on campus.',
          },
          {
            q: 'How much is delivery to Irbid and other Jordan governorates?',
            a: `Flat rate ${settings.flat_delivery_fee_jod} JOD across Irbid and all Jordan governorates. Gift wrap and a handwritten card are always free.`,
          },
          {
            q: `What payment methods are accepted (CliQ ${cliq} & COD)?`,
            a: `Pay Cash on Delivery, or transfer via CliQ to ${cliq} and optionally upload your transfer screenshot right at checkout.`,
          },
        ];

  return (
    <section id="faq" className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      <div className="border-t border-black/10 pt-10 dark:border-white/10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-xl font-black tracking-tight text-[#121214] dark:text-white sm:text-2xl">
              {locale === 'ar' ? 'الأسئلة الشائعة' : 'FAQ'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {locale === 'ar'
                ? 'إجابات سريعة حول الطلب المخصص، الاستلام، والتوصيل.'
                : 'Quick answers on custom orders, pickup, delivery, and CliQ.'}
            </p>
          </div>

          <div className="divide-y divide-black/10 border-y border-black/10 dark:divide-white/10 dark:border-white/10 lg:col-span-8">
            {items.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-start text-sm font-bold text-[#121214] transition-opacity hover:opacity-75 dark:text-white"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <Minus className="h-4 w-4 shrink-0 text-neutral-500" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-neutral-500" />
                    )}
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden"
                      >
                        <p className="pb-4 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
