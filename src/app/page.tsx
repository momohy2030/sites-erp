'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Landmark,
  Wallet,
  Building2,
  Package,
  AlertTriangle,
  ArrowUpLeft,
  Users,
  TrendingUp,
  CheckCircle2,
  Clock,
  Calendar,
} from 'lucide-react';
import {
  MONTHS,
  MonthName,
  getAvailableYears,
  toPeriodKey,
} from '@/lib/period';

type SiteCode = 'ALL' | 'rig102' | 'rig103' | 'rig104' | 'office';

interface PeriodSnapshot {
  treasuryIn: number;
  paidSalaries: number;
  companyDebt: number;
  sitesCustody: number;
  sitesSpent: number;
  attendanceBySite: Record<'rig102' | 'rig103' | 'rig104' | 'office', number>;
}

// بيانات مبدئية لبعض الشهور (وأي شهر آخر يبدأ بصفر وقابل للتحديث والعمل عليه مباشرة)
const INITIAL_PERIOD_DATA: Record<string, PeriodSnapshot> = {
  '2026-08': {
    treasuryIn: 58480,
    paidSalaries: 89875,
    companyDebt: 0,
    sitesCustody: 34000,
    sitesSpent: 26550,
    attendanceBySite: { rig102: 172, rig103: 123, rig104: 0, office: 0 },
  },
  '2026-09': {
    treasuryIn: 65000,
    paidSalaries: 42550,
    companyDebt: 19780,
    sitesCustody: 28000,
    sitesSpent: 24100,
    attendanceBySite: { rig102: 160, rig103: 118, rig104: 15, office: 22 },
  },
  '2026-10': {
    treasuryIn: 72000,
    paidSalaries: 43930,
    companyDebt: 9374,
    sitesCustody: 30000,
    sitesSpent: 27400,
    attendanceBySite: { rig102: 165, rig103: 120, rig104: 28, office: 24 },
  },
};

const EMPTY_SNAPSHOT: PeriodSnapshot = {
  treasuryIn: 0,
  paidSalaries: 0,
  companyDebt: 0,
  sitesCustody: 0,
  sitesSpent: 0,
  attendanceBySite: { rig102: 0, rig103: 0, rig104: 0, office: 0 },
};

const LOW_STOCK_ALERTS = [
  {
    id: 'al-1',
    category: 'كوتش',
    name: 'كوتش مقاس 12.00R24 خلفي حفار',
    current: 3,
    min: 4,
    unit: 'فردة',
  },
  {
    id: 'al-2',
    category: 'بلي',
    name: 'بلية رقم 32210 مخروطية',
    current: 2,
    min: 5,
    unit: 'قطعة',
  },
];

const RECENT_ACTIVITY = [
  {
    id: 'act-1',
    title: 'صرف 2 فردة كوتش 315/80R22.5 إلى rig102',
    meta: 'المستلم: مينا • قسم المخزون',
    time: 'اليوم',
    badge: 'مخزون',
    badgeClass: 'bg-blue-50 text-blue-700',
  },
  {
    id: 'act-2',
    title: 'تسجيل سلفة مكتب بقيمة 3,000 ج.م للعامل أبانوب',
    meta: 'قسم العمالة والسلف',
    time: 'أمس',
    badge: 'سلف',
    badgeClass: 'bg-amber-50 text-amber-700',
  },
  {
    id: 'act-3',
    title: 'استلام عهدة تشغيل 17,000 ج.م لموقع rig103',
    meta: 'المستلم: يوسف • قسم المواقع',
    time: 'منذ يومين',
    badge: 'عُهد',
    badgeClass: 'bg-emerald-50 text-emerald-700',
  },
  {
    id: 'act-4',
    title: 'إيداع وارد خزينة 12,000 ج.م (تحويل بنكي)',
    meta: 'المحاسب: محمد محي • الخزينة',
    time: 'منذ 3 أيام',
    badge: 'خزينة',
    badgeClass: 'bg-purple-50 text-purple-700',
  },
];

export default function DashboardPage() {
  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedSite, setSelectedSite] = useState<SiteCode>('ALL');
  const [periodData] = useState<Record<string, PeriodSnapshot>>(
    INITIAL_PERIOD_DATA
  );

  const years = useMemo(() => getAvailableYears(selectedYear), [selectedYear]);
  const activeKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  const current = useMemo(() => {
    return periodData[activeKey] || EMPTY_SNAPSHOT;
  }, [periodData, activeKey]);

  const totalOut = current.paidSalaries + current.sitesCustody;
  const treasuryBalance = current.treasuryIn - totalOut;
  const custodyRemaining = current.sitesCustody - current.sitesSpent;

  const totalAttendanceDays = useMemo(() => {
    const att = current.attendanceBySite;
    if (selectedSite !== 'ALL') return att[selectedSite];
    return att.rig102 + att.rig103 + att.rig104 + att.office;
  }, [current, selectedSite]);

  // بيانات الشهور الـ 12 للسنة المختارة للرسم البياني
  const yearMonthsChart = useMemo(() => {
    return MONTHS.map((m) => {
      const key = toPeriodKey(m, selectedYear);
      const snap = periodData[key] || EMPTY_SNAPSHOT;
      const out = snap.paidSalaries + snap.sitesCustody;
      return {
        month: m,
        treasuryIn: snap.treasuryIn,
        out,
      };
    });
  }, [periodData, selectedYear]);

  const maxChartValue = useMemo(() => {
    return Math.max(
      ...yearMonthsChart.map((item) => Math.max(item.treasuryIn, item.out)),
      1
    );
  }, [yearMonthsChart]);

  return (
    <div className="space-y-6 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200">
      {/* رأس لوحة التحكم */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            لوحة التحكم والمتابعة التنفيذية
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            متابعة مستمرة لجميع الشهور والسنوات — الخزينة، المرتبات، المواقع، والمخزون
          </p>
        </div>

        {/* اختيار الشهر والسنة والموقع */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
            <Calendar className="w-4 h-4 text-blue-600" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value as MonthName)}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <span className="text-slate-300">/</span>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <select
            value={selectedSite}
            onChange={(e) => setSelectedSite(e.target.value as SiteCode)}
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700"
          >
            <option value="ALL">كل المواقع</option>
            <option value="rig102">rig102</option>
            <option value="rig103">rig103</option>
            <option value="rig104">rig104</option>
            <option value="office">office</option>
          </select>
        </div>
      </div>

      {/* بطاقات المؤشرات الرئيسية */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          href="/treasury"
          className="group p-4 rounded-xl bg-white border border-slate-200 hover:border-blue-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              صافي الخزينة ({selectedMonth} {selectedYear})
            </span>
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Landmark className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-2xl font-extrabold mt-2 ${
              treasuryBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {treasuryBalance.toLocaleString()} ج.م
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>الوارد: {current.treasuryIn.toLocaleString()}</span>
            <span className="inline-flex items-center gap-0.5 text-blue-600 font-bold group-hover:underline">
              التفاصيل <ArrowUpLeft className="w-3 h-3" />
            </span>
          </div>
        </Link>

        <Link
          href="/workers"
          className="group p-4 rounded-xl bg-white border border-slate-200 hover:border-blue-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              المرتبات والديون ({selectedMonth} {selectedYear})
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-2">
            {current.paidSalaries.toLocaleString()} ج.م
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-amber-700 font-bold">
              ديون على الشركة: {current.companyDebt.toLocaleString()} ج.م
            </span>
            <span className="inline-flex items-center gap-0.5 text-blue-600 font-bold group-hover:underline">
              العمالة <ArrowUpLeft className="w-3 h-3" />
            </span>
          </div>
        </Link>

        <Link
          href="/sites"
          className="group p-4 rounded-xl bg-white border border-slate-200 hover:border-blue-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              المتبقي من عُهد المواقع
            </span>
            <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-2xl font-extrabold mt-2 ${
              custodyRemaining >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {custodyRemaining.toLocaleString()} ج.م
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>أيام التشغيل: {totalAttendanceDays} يوم</span>
            <span className="inline-flex items-center gap-0.5 text-blue-600 font-bold group-hover:underline">
              المواقع <ArrowUpLeft className="w-3 h-3" />
            </span>
          </div>
        </Link>

        <Link
          href="/inventory"
          className="group p-4 rounded-xl bg-white border border-slate-200 hover:border-amber-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              تنبيهات مخزون الكوتش والبلي
            </span>
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-amber-600 mt-2">
            {LOW_STOCK_ALERTS.length} أصناف
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>وصلت لحد إعادة الطلب</span>
            <span className="inline-flex items-center gap-0.5 text-amber-700 font-bold group-hover:underline">
              الجرد <ArrowUpLeft className="w-3 h-3" />
            </span>
          </div>
        </Link>
      </div>

      {/* الرسوم البيانية لشهور السنة الكاملة */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-5 rounded-xl bg-white border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <span>الوارد والصادر عبر شهور عام {selectedYear} (يناير – ديسمبر)</span>
              </h3>
              <p className="text-xs text-slate-500">
                اضغط على أي شهر من الشهور الـ 12 لعرض ملخصه
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                الوارد
              </span>
              <span className="inline-flex items-center gap-1.5 text-blue-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
                الصادر
              </span>
            </div>
          </div>

          <div className="overflow-x-auto pb-2">
           <div className="min-w-160 grid grid-cols-12 gap-2 pt-4 h-56 items-end border-b border-slate-100 pb-3">
              {yearMonthsChart.map((item) => {
                const inHeight = Math.round(
                  (item.treasuryIn / maxChartValue) * 100
                );
                const outHeight = Math.round((item.out / maxChartValue) * 100);
                const isSelected = item.month === selectedMonth;

                return (
                  <button
                    key={item.month}
                    type="button"
                    onClick={() => setSelectedMonth(item.month)}
                    className={`flex flex-col items-center h-full justify-end p-1.5 rounded-xl transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70 ring-1 ring-blue-200'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-end gap-1 h-36 w-full justify-center">
                      <div
                        style={{ height: `${Math.max(inHeight, 5)}%` }}
                        className="w-2.5 sm:w-3 bg-emerald-500 rounded-t-xs transition-all"
                        title={`${item.month} - الوارد: ${item.treasuryIn.toLocaleString()} ج.م`}
                      />
                      <div
                        style={{ height: `${Math.max(outHeight, 5)}%` }}
                        className="w-2.5 sm:w-3 bg-blue-600 rounded-t-xs transition-all"
                        title={`${item.month} - الصادر: ${item.out.toLocaleString()} ج.م`}
                      />
                    </div>
                    <span
                      className={`mt-2 text-[11px] font-bold truncate w-full text-center ${
                        isSelected ? 'text-blue-700' : 'text-slate-600'
                      }`}
                    >
                      {item.month}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* توزيع أيام الحضور */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <span>
              توزيع أيام الحضور ({selectedMonth} {selectedYear})
            </span>
          </h3>

          <div className="space-y-3.5 pt-1">
            {(
              [
                { code: 'rig102', label: 'rig102', color: 'bg-blue-600' },
                { code: 'rig103', label: 'rig103', color: 'bg-emerald-600' },
                { code: 'rig104', label: 'rig104', color: 'bg-amber-500' },
                { code: 'office', label: 'office', color: 'bg-purple-600' },
              ] as const
            ).map((site) => {
              const days = current.attendanceBySite[site.code];
              const total =
                current.attendanceBySite.rig102 +
                current.attendanceBySite.rig103 +
                current.attendanceBySite.rig104 +
                current.attendanceBySite.office;
              const pct = total > 0 ? Math.round((days / total) * 100) : 0;

              return (
                <div key={site.code} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-700">{site.label}</span>
                    <span className="text-slate-600">
                      {days} يوم ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full ${site.color} rounded-full transition-all`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">إجمالي أيام التشغيل:</span>
            <span className="font-extrabold text-slate-900">
              {totalAttendanceDays} يوم
            </span>
          </div>
        </div>
      </div>

      {/* القسم السفلي: نواقص المخزون + أحدث الحركات */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>أصناف قاربت على النفاد (كوتش وبلي)</span>
            </h3>
            <Link
              href="/inventory"
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              إدارة المخزون
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {LOW_STOCK_ALERTS.map((item) => (
              <div
                key={item.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 ml-2">
                    {item.category}
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {item.name}
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    حد الطلب: {item.min} {item.unit}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 whitespace-nowrap">
                  المتبقي: {item.current} {item.unit}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <span>أحدث الحركات في النظام</span>
            </h3>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5" />
              محدّث لحظياً
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {RECENT_ACTIVITY.map((act) => (
              <div
                key={act.id}
                className="py-3 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {act.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{act.meta}</p>
                </div>
                <div className="text-left shrink-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${act.badgeClass}`}
                  >
                    {act.badge}
                  </span>
                  <p className="text-[11px] text-slate-400 mt-1">{act.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}