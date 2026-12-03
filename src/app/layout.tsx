import type { Metadata } from 'next';
import { Cairo } from 'next/font/google';
import './globals.css';
import Sidebar from '../components/layout/Sidebar';

const cairo = Cairo({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'نظام إدارة المواقع والمرتبات والمخزون',
  description: 'إدارة الحضور، المرتبات، عهد المواقع، الخزينة، ومخزون الكوتش والبلي',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body
        className={`${cairo.className} bg-slate-50 text-slate-900 flex min-h-screen antialiased`}
      >
        <Sidebar />
        <main className="flex-1 pt-16 lg:pt-6 p-4 lg:p-6 overflow-x-hidden">
          {children}
        </main>
      </body>
    </html>
  );
}