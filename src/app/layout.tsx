import type { Metadata, Viewport } from 'next';
import { Cairo } from 'next/font/google';
import './globals.css';
import Sidebar from '../components/layout/Sidebar';
import MobileBottomNav from '../components/mobile/MobileBottomNav';
import PwaRegistrar from '../components/mobile/PwaRegistrar';
import { ErpProvider } from '@/lib/store';

const cairo = Cairo({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'المصرية الهندسية | نظام إدارة المواقع والمرتبات والمخزون',
  description:
    'المصرية الهندسية — نظام متكامل لإدارة الحضور، المرتبات، عهد المواقع، الخزينة، ومخزون الكوتش والبلي',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'المصرية الهندسية',
  },
};

export const viewport: Viewport = {
  themeColor: '#1d4ed8',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="bg-slate-50">
      <body
        className={`${cairo.className} min-h-screen w-full bg-slate-50 text-slate-900 antialiased overflow-x-hidden`}
      >
        <ErpProvider>
          <div className="min-h-screen w-full bg-slate-50 flex">
            <Sidebar />
            <main className="flex-1 min-w-0 pt-16 lg:pt-6 pb-24 lg:pb-6 px-3 sm:px-4 lg:px-6 overflow-x-hidden">
              <div className="max-w-7xl w-full mx-auto">{children}</div>
            </main>
          </div>
          <MobileBottomNav />
          <PwaRegistrar />
        </ErpProvider>
      </body>
    </html>
  );
}