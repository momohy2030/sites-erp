import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ErpProvider } from '@/lib/store';
import Sidebar from '@/components/layout/Sidebar';
import MobileBottomNav from '@/components/mobile/MobileBottomNav';

export const metadata: Metadata = {
  title: 'المصرية الهندسية | إدارة المواقع والعمالة والخزنة',
  description:
    'نظام متكامل لإدارة العمالة والحضور والسلف والمواقع والعهد والإعاشات والخزنة',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#2563eb',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="bg-slate-50 text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">
        <ErpProvider>
          <div className="min-h-screen flex flex-col lg:flex-row">
            <Sidebar />
            <main className="flex-1 min-w-0 pt-16 lg:pt-6 pb-24 lg:pb-8 px-3 sm:px-6 max-w-7xl w-full mx-auto">
              {children}
            </main>
            <MobileBottomNav />
          </div>
        </ErpProvider>
      </body>
    </html>
  );
}