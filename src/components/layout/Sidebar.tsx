'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Wallet,
  Building2,
  Receipt,
  Landmark,
  Package,
  Menu,
  X,
} from 'lucide-react';

const navItems = [
  { href: '/', label: 'لوحة التحكم', icon: LayoutDashboard },
  { href: '/workers', label: 'العمالة (حضور • سلف • مرتبات)', icon: Users },
  { href: '/attendance', label: 'الحضور اليومي والشهري', icon: CalendarCheck },
  { href: '/payroll', label: 'المرتبات والمخالصات', icon: Wallet },
  { href: '/sites', label: 'المواقع (العُهد والإعاشات)', icon: Building2 },
  { href: '/expenses-loans', label: 'مصاريف المواقع والسلف', icon: Receipt },
  { href: '/treasury', label: 'الخزينة (الفلوس)', icon: Landmark },
  { href: '/inventory', label: 'مخزون الكوتش والبلي', icon: Package },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* شريط علوي للموبايل */}
      <div className="lg:hidden fixed top-0 right-0 left-0 z-40 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <h1 className="text-base font-bold text-slate-800">إدارة المواقع والعمليات</h1>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="القائمة"
        >
          {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* خلفية معتمة للموبايل عند فتح القائمة */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="lg:hidden fixed inset-0 z-40 bg-slate-900/40"
        />
      )}

      {/* القائمة الجانبية */}
      <aside
        className={`fixed lg:static inset-y-0 right-0 z-50 w-64 bg-white border-l border-slate-200 flex flex-col shrink-0 transition-transform duration-200 ${
          isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-slate-200">
          <h1 className="text-lg font-bold text-slate-800">إدارة المواقع والعمليات</h1>
          <p className="text-xs text-slate-500 mt-1">
            rig102 • rig103 • rig104 • office
          </p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 border border-blue-100'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-blue-600'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : ''}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 text-xs text-slate-400">
          نظام الإدارة المتكامل
        </div>
      </aside>
    </>
  );
}