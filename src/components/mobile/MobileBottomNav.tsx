'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Building2,
  Landmark,
  Boxes,
} from 'lucide-react';

const BOTTOM_ITEMS = [
  { href: '/', label: 'لوحة التحكم', icon: LayoutDashboard },
  { href: '/workers', label: 'العمالة', icon: Users },
  { href: '/sites', label: 'المواقع', icon: Building2 },
  { href: '/treasury', label: 'الخزنة', icon: Landmark },
  { href: '/inventory', label: 'المخزون', icon: Boxes },
];

export default function MobileBottomNav() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="التنقل السفلي للهاتف"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200 px-1.5 py-1.5"
    >
      <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
        {BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-xl text-[10px] font-bold transition-colors ${
                active
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon
                className={`w-5 h-5 mb-0.5 ${
                  active ? 'text-emerald-600' : 'text-slate-500'
                }`}
              />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}