'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Building2,
  Landmark,
  Boxes,
  Menu,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'لوحة التحكم', icon: LayoutDashboard },
  { href: '/workers', label: 'العمالة', icon: Users },
  { href: '/sites', label: 'المواقع', icon: Building2 },
  { href: '/treasury', label: 'الخزنة', icon: Landmark },
  { href: '/inventory', label: 'المخزون', icon: Boxes },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between p-4 bg-white">
      <div>
        <div className="flex items-center gap-3 pb-5 mb-5 border-b border-slate-200">
          <img
            src="/icons/icon-192.png"
            alt="المصرية الهندسية"
            className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 truncate">
              المصرية الهندسية
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              rig102 • rig103 • rig104 • office
            </p>
          </div>
        </div>

        <nav aria-label="القائمة الرئيسية" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    active ? 'text-white' : 'text-slate-500'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 text-[11px] text-slate-500 text-center">
        المصرية الهندسية — نظام إدارة المواقع
      </div>
    </div>
  );

  return (
    <>
      {/* شريط علوي للموبايل */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icons/icon-192.png"
            alt="المصرية الهندسية"
            className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
          />
          <span className="font-bold text-sm text-slate-900 truncate">
            المصرية الهندسية
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="p-2 rounded-xl text-slate-700 hover:bg-slate-100"
          aria-label="فتح القائمة"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* قائمة منسدلة للموبايل عند الضغط على زر القائمة */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-white h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* القائمة الجانبية الثابتة لسطح المكتب */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-l border-slate-200">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>
    </>
  );
}