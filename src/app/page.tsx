'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Landmark,
  Users,
  Building2,
  CalendarCheck,
  ArrowUpLeft,
  Cloud,
  CloudOff,
  RefreshCw,
} from 'lucide-react';
import { useErpStore, SiteCode } from '@/lib/store';
import { MONTHS, MonthName, toPeriodKey } from '@/lib/period';

type SiteFilter = 'all' | SiteCode;

const SITES: { code: SiteCode; label: string; barClass: string }[] = [
  { code: 'rig102', label: 'rig102', barClass: 'bg-blue-600' },
  { code: 'rig103', label: 'rig103', barClass: 'bg-emerald-600' },
  { code: 'rig104', label: 'rig104', barClass: 'bg-amber-500' },
  { code: 'office', label: 'office', barClass: 'bg-purple-600' },
];

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

export default function DashboardPage() {
  const { state, syncStatus, getPeriodSettings, resetWorkspace } = useErpStore();

  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedSite, setSelectedSite] = useState<SiteFilter>('all');
  const [isResetting, setIsResetting] = useState(false);

  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  const computePeriodSnapshot = (key: string) => {
    const periodAttendance = state.attendanceByPeriod[key] || {};
    const periodLoans = state.loans.filter((l) => l.period_key === key);
    const periodSettings = getPeriodSettings(key);

    const daysBySite: Record<SiteCode, number> = {
      rig102: 0,
      rig103: 0,
      rig104: 0,
      office: 0,
    };

    const workerDaysTotals: Record<string, number> = {};
    state.workers.forEach((w) => {
      workerDaysTotals[w.id] = 0;
    });

    Object.entries(periodAttendance).forEach(([workerId, daysMap]) => {
      for (let d = 1; d <= 31; d++) {
        const site = daysMap?.[d];
        if (site && daysBySite[site] !== undefined) {
          daysBySite[site] += 1;
          workerDaysTotals[workerId] = (workerDaysTotals[workerId] || 0) + 1;
        }
      }
    });

    let totalNetSalaries = 0;
    let totalCompanyDebt = 0;

    state.workers.forEach((w) => {
      const days = workerDaysTotals[w.id] || 0;
      const wLoans = periodLoans
        .filter((l) => l.worker_id === w.id)
        .reduce((acc, l) => acc + (Number(l.amount) || 0), 0);

      const basePay = days * (Number(w.daily_rate) || 0);
      const additions =
        (Number(w.bonus) || 0) +
        (Number(w.eid_bonus) || 0) +
        (Number(w.transport_allowance) || 0);
      const deductions =
        wLoans +
        (Number(w.insurance_installment) || 0) +
        (Number(w.debt_installment) || 0) +
        (Number(w.penalty) || 0);

      const netSalary = basePay + additions - deductions;
      const paidAmount = w.is_settled
        ? Math.max(netSalary, Number(w.paid_amount) || 0)
        : Math.max(0, Number(w.paid_amount) || 0);
      const debt = w.is_settled ? 0 : Math.max(0, netSalary - paidAmount);

      totalNetSalaries += netSalary;
      totalCompanyDebt += debt;
    });

    const totalIncoming = state.incomingList
      .filter((item) => item.period_key === key)
      .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);

    const allSitesCustody = state.custodyList
      .filter((c) => c.period_key === key)
      .reduce((acc, c) => acc + (Number(c.amount) || 0), 0);

    const totalLoans = periodLoans.reduce(
      (acc, l) => acc + (Number(l.amount) || 0),
      0
    );

    const officeExpenses = state.expensesList
      .filter((e) => e.period_key === key && e.site_code === 'office')
      .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);

    const totalOutflow =
      allSitesCustody + totalNetSalaries + totalLoans + officeExpenses;
    const netTreasury = totalIncoming - totalOutflow;

    return {
      daysBySite,
      periodLoans,
      periodSettings,
      totalNetSalaries,
      totalCompanyDebt,
      totalIncoming,
      totalOutflow,
      netTreasury,
    };
  };

  const periodMetrics = useMemo(() => {
    const snap = computePeriodSnapshot(periodKey);

    const targetSites: SiteCode[] =
      selectedSite === 'all'
        ? ['rig102', 'rig103', 'rig104']
        : [selectedSite];

    let sitesCustody = 0;
    let sitesSubsistence = 0;
    let sitesLoans = 0;
    let sitesExpenses = 0;

    targetSites.forEach((code) => {
      const days = snap.daysBySite[code] || 0;
      const st = snap.periodSettings[code] || {
        subsistenceRate: 0,
        subsistenceTransport: 0,
        deficit: 0,
      };

      sitesSubsistence +=
        days * (Number(st.subsistenceRate) || 0) +
        (Number(st.subsistenceTransport) || 0) +
        (Number(st.deficit) || 0);

      sitesCustody += state.custodyList
        .filter((c) => c.period_key === periodKey && c.site_code === code)
        .reduce((acc, c) => acc + (Number(c.amount) || 0), 0);

      sitesLoans += snap.periodLoans
        .filter((l) => l.loan_type === 'SITE_LOAN' && l.site_code === code)
        .reduce((acc, l) => acc + (Number(l.amount) || 0), 0);

      sitesExpenses += state.expensesList
        .filter((e) => e.period_key === periodKey && e.site_code === code)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    });

    const sitesRemaining =
      sitesCustody - (sitesSubsistence + sitesLoans + sitesExpenses);

    const filteredAttendanceDays =
      selectedSite === 'all'
        ? Object.values(snap.daysBySite).reduce((a, b) => a + b, 0)
        : snap.daysBySite[selectedSite] || 0;

    const totalAllSitesDays = Object.values(snap.daysBySite).reduce(
      (a, b) => a + b,
      0
    );

    return {
      ...snap,
      sitesCustody,
      sitesSubsistence,
      sitesRemaining,
      filteredAttendanceDays,
      totalAllSitesDays,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, periodKey, selectedSite, getPeriodSettings]);

  const yearlyOverview = useMemo(() => {
    return MONTHS.map((m) => {
      const key = toPeriodKey(m, selectedYear);
      const snap = computePeriodSnapshot(key);
      return {
        month: m,
        key,
        incoming: snap.totalIncoming,
        outflow: snap.totalOutflow,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, selectedYear, getPeriodSettings]);

  const maxYearlyValue = useMemo(() => {
    return Math.max(
      1,
      ...yearlyOverview.flatMap((item) => [item.incoming, item.outflow])
    );
  }, [yearlyOverview]);

  const handleReset = async () => {
    const confirmed = window.confirm(
      'هل أنت متأكد من تصفير جميع أرقام التجربة (الحضور، السلف، العهد، الخزنة) من الجهاز والسحابة؟'
    );
    if (!confirmed) return;

    setIsResetting(true);
    try {
      await resetWorkspace(true);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* شريط العنوان والفلترة */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              لوحة التحكم — المصرية الهندسية
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              أرقام موحدة وتلقائية بالكامل بين الخزنة والعمالة والمواقع
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold bg-slate-50 border-slate-200 text-slate-700">
              {syncStatus === 'syncing' && (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-blue-600 animate-spin" />
                  <span>جاري المزامنة...</span>
                </>
              )}
              {syncStatus === 'synced' && (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                  <span>متصل بالسحابة</span>
                </>
              )}
              {(syncStatus === 'offline' || syncStatus === 'idle') && (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-slate-500" />
                  <span>تخزين محلي جاهز</span>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={isResetting}
              onClick={handleReset}
              className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 text-xs font-bold"
            >
              {isResetting ? 'جاري التصفير...' : 'تصفير أرقام التجربة'}
            </button>
          </div>
        </div>

        {/* فلاتر الشهر والسنة والموقع */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
          <select
            aria-label="الشهر"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value as MonthName)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800"
          >
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="السنة"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="الموقع"
            value={selectedSite}
            onChange={(e) => setSelectedSite(e.target.value as SiteFilter)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800"
          >
            <option value="all">كل المواقع</option>
            {SITES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* بطاقات المؤشرات الرئيسية */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* المتبقي في الخزنة */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
              <span>المتبقي في الخزنة ({selectedMonth})</span>
              <Landmark className="w-4 h-4 text-blue-600" />
            </div>
            <p
              className={`text-2xl font-extrabold ${
                periodMetrics.netTreasury >= 0
                  ? 'text-blue-700'
                  : 'text-rose-600'
              }`}
            >
              {formatMoney(periodMetrics.netTreasury)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              من المهندس: {formatMoney(periodMetrics.totalIncoming)} • الصادر:{' '}
              {formatMoney(periodMetrics.totalOutflow)}
            </p>
          </div>
          <Link
            href="/treasury"
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
          >
            <span>تفاصيل الخزنة</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* المرتبات وديون الشركة */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
              <span>المرتبات وديون الشركة</span>
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900">
              {formatMoney(periodMetrics.totalNetSalaries)}
            </p>
            <p className="text-[11px] mt-1 font-bold text-rose-600">
              ديون الشركة للمرتبات: {formatMoney(periodMetrics.totalCompanyDebt)}
            </p>
          </div>
          <Link
            href="/workers"
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
          >
            <span>إدارة العمالة والمرتبات</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* العهد والإعاشات في المواقع */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
              <span>
                المتبقي من العهد (
                {selectedSite === 'all' ? 'كل المواقع' : selectedSite})
              </span>
              <Building2 className="w-4 h-4 text-amber-600" />
            </div>
            <p
              className={`text-2xl font-extrabold ${
                periodMetrics.sitesRemaining >= 0
                  ? 'text-emerald-700'
                  : 'text-rose-600'
              }`}
            >
              {formatMoney(periodMetrics.sitesRemaining)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              عهد: {formatMoney(periodMetrics.sitesCustody)} • إعاشات:{' '}
              {formatMoney(periodMetrics.sitesSubsistence)}
            </p>
          </div>
          <Link
            href="/sites"
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
          >
            <span>العهد والإعاشات والسلف</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* أيام الحضور والتشغيل */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
              <span>أيام الحضور ({selectedMonth})</span>
              <CalendarCheck className="w-4 h-4 text-purple-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900">
              {periodMetrics.filteredAttendanceDays} يوم
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              إجمالي أيام كل المواقع: {periodMetrics.totalAllSitesDays} يوم
            </p>
          </div>
          <Link
            href="/workers"
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
          >
            <span>سجل الحضور اليومي</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* توزيع أيام الحضور على المواقع + الوارد والصادر عبر شهور السنة */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              توزيع أيام الحضور ({selectedMonth} {selectedYear})
            </h2>
            <span className="text-xs font-bold text-slate-500">
              الإجمالي: {periodMetrics.totalAllSitesDays} يوم
            </span>
          </div>

          <div className="space-y-3.5">
            {SITES.map((s) => {
              const days = periodMetrics.daysBySite[s.code] || 0;
              const pct =
                periodMetrics.totalAllSitesDays > 0
                  ? Math.round((days / periodMetrics.totalAllSitesDays) * 100)
                  : 0;

              return (
                <div key={s.code} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-800">{s.label}</span>
                    <span className="text-slate-600">
                      {days} يوم ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${s.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                الوارد والصادر عبر شهور عام {selectedYear}
              </h2>
              <p className="text-xs text-slate-500">
                اضغط على أي شهر لعرض تفاصيله في لوحة التحكم
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                الوارد من المهندس
              </span>
              <span className="inline-flex items-center gap-1.5 text-blue-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
                الصادر التلقائي
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
            {yearlyOverview.map((item) => {
              const isCurrent = item.month === selectedMonth;
              const inHeight = Math.max(
                6,
                Math.round((item.incoming / maxYearlyValue) * 64)
              );
              const outHeight = Math.max(
                6,
                Math.round((item.outflow / maxYearlyValue) * 64)
              );

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedMonth(item.month)}
                  className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-between gap-2 ${
                    isCurrent
                      ? 'bg-blue-50 border-blue-500 shadow-2xs'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="h-18 flex items-end justify-center gap-1.5 w-full pt-2">
                    <div
                      title={`الوارد: ${formatMoney(item.incoming)}`}
                      className="w-3 rounded-t-sm bg-emerald-600 transition-all"
                      style={{ height: `${inHeight}px` }}
                    />
                    <div
                      title={`الصادر: ${formatMoney(item.outflow)}`}
                      className="w-3 rounded-t-sm bg-blue-600 transition-all"
                      style={{ height: `${outHeight}px` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800 truncate max-w-full">
                    {item.month}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}