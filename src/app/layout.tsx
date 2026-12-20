import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Cairo, IBM_Plex_Sans_Arabic, Inter } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/context/AppContext';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { MarqueeTicker } from '@/components/layout/MarqueeTicker';
import { BotanicalEdgeLeaves } from '@/components/layout/BotanicalEdgeLeaves';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { ToastBanner } from '@/components/ui/Toast';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-cairo',
  display: 'swap',
});

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-arabic',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-inter',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://miniartshop.jo';
const seoTitle = 'ميني آرت شوب | لوحات وميداليات مرسومة باليد — إربد';
const seoDescription =
  'لوحات كانفس وخشب وميداليات وسناسيل مرسومة باليد حسب الطلب أو جاهزة للاستلام من إربد، الأردن. توصيل مجاني داخل جامعة اليرموك و2.5 د.أ لباقي المحافظات.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: seoTitle,
    template: '%s | ميني آرت شوب (@miniartshop_)',
  },
  description: seoDescription,
  keywords: [
    'ميني آرت شوب',
    'MiniArt Shop',
    '@miniartshop_',
    'لوحات مرسومة باليد إربد',
    'ميداليات يدوية جامعة اليرموك',
    'رسم حسب الطلب الأردن',
    'handmade cartoon paintings Irbid Jordan',
  ],
  openGraph: {
    type: 'website',
    locale: 'ar_JO',
    alternateLocale: ['en_US'],
    url: siteUrl,
    siteName: 'ميني آرت شوب (@miniartshop_)',
    title: seoTitle,
    description: seoDescription,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'ميني آرت شوب (@miniartshop_) — لوحات وميداليات مرسومة باليد من إربد، الأردن',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: seoTitle,
    description: seoDescription,
    images: ['/og-image.png'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F5F1EB' },
    { media: '(prefers-color-scheme: dark)', color: '#161813' },
  ],
};

const foucScript = `
(function() {
  try {
    var theme = localStorage.getItem('miniart_theme');
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (theme === 'light') {
      document.documentElement.classList.remove('dark');
    }
    var locale = localStorage.getItem('miniart_locale');
    if (locale === 'en') {
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
    } else {
      document.documentElement.lang = 'ar';
      document.documentElement.dir = 'rtl';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${cairo.variable} ${ibmArabic.variable} ${inter.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen overflow-x-hidden bg-[#F5F1EB] text-[#3B402B] antialiased selection:bg-[#686E4E] selection:text-[#F5F1EB] dark:bg-[#161813] dark:text-[#F5F1EB] dark:selection:bg-[#D9A7B0] dark:selection:text-[#161813]"
      >
        <Script id="miniart-fouc-init" strategy="beforeInteractive">
          {foucScript}
        </Script>
        <AppProvider>
          <ErrorBoundary>
            <BotanicalEdgeLeaves />
            <div className="relative z-20 flex min-h-screen flex-col overflow-x-hidden">
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
            </div>
            <MarqueeTicker />
            <CartDrawer />
            <ToastBanner />
          </ErrorBoundary>
        </AppProvider>
      </body>
    </html>
  );
}
