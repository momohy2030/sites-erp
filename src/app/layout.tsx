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
  title: 'نظام إدارة المواقع والمرتبات والمخزون',
  description: 'إدارة الحضور، المرتبات، عهد المواقع، الخزينة، ومخزون الكوتش والبلي',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'إدارة المواقع',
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
    <html lang="ar" dir="rtl">
      <body
        className={`${cairo.className} bg-slate-50 text-slate-900 antialiased`}
      >
        <ErpProvider>
          <div className="min-h-screen flex">
            <Sidebar />
            <main className="flex-1 pt-16 lg:pt-6 pb-24 lg:pb-6 p-4 lg:p-6 overflow-x-hidden">
              <div className="max-w-7xl mx-auto">{children}</div>
            </main>
          </div>
          <MobileBottomNav />
          <PwaRegistrar />
        </ErpProvider>
      </body>
    </html>
  );
}