'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Landmark,
  Users,
  Building2,
  CalendarCheck,
  ArrowUpLeft,
  TrendingUp,
} from 'lucide-react';
import {
  useErpStore,
  SiteCode,
  resolveWorkerMonthlyRecord,
} from '@/lib/store';
import { MONTHS, MonthName, toPeriodKey } from '@/lib/period';

type SiteFilter = 'all' | SiteCode;

const SITES: { code: SiteCode; label: string; barClass: string }[] = [
  { code: 'rig102', label: 'rig102', barClass: 'bg-emerald-600' },
  { code: 'rig103', label: 'rig103', barClass: 'bg-teal-600' },
  { code: 'rig104', label: 'rig104', barClass: 'bg-amber-500' },
  { code: 'office', label: 'office', barClass: 'bg-blue-600' },
];

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

export default function DashboardPage() {
  const { state, getPeriodSettings } = useErpStore();

  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedSite, setSelectedSite] = useState<SiteFilter>('all');

  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  const allActivePeriodKeys = useMemo(() => {
    const keys = new Set<string>([periodKey]);
    Object.keys(state.attendanceByPeriod || {}).forEach((k) => keys.add(k));
    Object.keys(state.workerMonthlyByPeriod || {}).forEach((k) => keys.add(k));
    state.loans.forEach((l) => {
      if (l.period_key) keys.add(l.period_key);
    });
    return Array.from(keys);
  }, [
    periodKey,
    state.attendanceByPeriod,
    state.workerMonthlyByPeriod,
    state.loans,
  ]);

  const computeWorkerPeriodStats = (
    worker: (typeof state.workers)[number],
    pKey: string,
    daysCount: number
  ) => {
    const monthly = resolveWorkerMonthlyRecord(state, pKey, worker);
    const wLoans = state.loans
      .filter((l) => l.period_key === pKey && l.worker_id === worker.id)
      .reduce((acc, l) => acc + (Number(l.amount) || 0), 0);

    const basePay = daysCount * monthly.daily_rate;
    const additions =
      monthly.bonus + monthly.eid_bonus + monthly.transport_allowance;
    const deductions =
      wLoans +
      monthly.insurance_installment +
      monthly.debt_installment +
      monthly.penalty;

    const netSalary = basePay + additions - deductions;

    const hasActivity =
      daysCount > 0 ||
      additions > 0 ||
      deductions > 0 ||
      Boolean(state.workerMonthlyByPeriod?.[pKey]?.[worker.id]);

    const paidAmount = monthly.is_settled
      ? Math.max(netSalary, monthly.paid_amount)
      : Math.max(0, monthly.paid_amount);

    const remainingDebt =
      !hasActivity || monthly.is_settled
        ? 0
        : Math.max(0, netSalary - paidAmount);

    return { netSalary, remainingDebt };
  };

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
    let currentMonthDebt = 0;

    state.workers.forEach((w) => {
      const days = workerDaysTotals[w.id] || 0;
      const stats = computeWorkerPeriodStats(w, key, days);
      totalNetSalaries += stats.netSalary;
      currentMonthDebt += stats.remainingDebt;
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
      currentMonthDebt,
      totalIncoming,
      totalOutflow,
      netTreasury,
    };
  };

  const allMonthsCumulativeDebt = useMemo(() => {
    let total = 0;
    allActivePeriodKeys.forEach((pKey) => {
      const att = state.attendanceByPeriod[pKey] || {};
      state.workers.forEach((w) => {
        const wDays = att[w.id] || {};
        let days = 0;
        for (let d = 1; d <= 31; d++) {
          if (wDays[d]) days += 1;
        }
        const stats = computeWorkerPeriodStats(w, pKey, days);
        total += stats.remainingDebt;
      });
    });
    return total;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, allActivePeriodKeys]);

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

  const recentActivity = useMemo(() => {
    const items: {
      id: string;
      title: string;
      subtitle: string;
      date: string;
      amount: string;
      positive?: boolean;
    }[] = [];

    state.incomingList
      .filter((i) => i.period_key === periodKey)
      .forEach((i) => {
        items.push({
          id: i.id,
          title: `وارد من المهندس (${i.payment_method})`,
          subtitle: i.notes || 'دفعة خزينة',
          date: i.tx_date,
          amount: `+${formatMoney(i.amount)}`,
          positive: true,
        });
      });

    state.custodyList
      .filter((c) => c.period_key === periodKey)
      .forEach((c) => {
        items.push({
          id: c.id,
          title: `عهدة موقع ${c.site_code}`,
          subtitle: c.recipient_name,
          date: c.tx_date,
          amount: `-${formatMoney(c.amount)}`,
        });
      });

    state.expensesList
      .filter((e) => e.period_key === periodKey)
      .forEach((e) => {
        items.push({
          id: e.id,
          title: `مصروف ${e.site_code}`,
          subtitle: e.description,
          date: e.tx_date,
          amount: `-${formatMoney(e.amount)}`,
        });
      });

    return items.slice(0, 5);
  }, [state.incomingList, state.custodyList, state.expensesList, periodKey]);

  return (
    <div className="space-y-5">
      {/* شريط الترحيب والفلاتر بأسلوب لوحة V12 */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            لوحة التحكم — المصرية الهندسية
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ملخص تنفيذي للخزينة والعمالة والمواقع وديون كافة الشهور
          </p>
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-2">
          <select
            aria-label="الشهر"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value as MonthName)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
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
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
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
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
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

      {/* الصف العلوي: كارت الخزنة المميز + مخطط الوارد والصادر + كارت المستحقات والديون */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* كارت الخزنة الرئيسي بلمسة زمردية */}
        <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-700 text-white p-5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-100">
              المتبقي في الخزنة ({selectedMonth})
            </span>
            <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
              <Landmark className="w-4 h-4 text-white" />
            </span>
          </div>

          <div className="my-4">
            <div className="text-3xl font-extrabold tracking-tight">
              {formatMoney(periodMetrics.netTreasury)}
            </div>
            <div className="text-xs text-emerald-100 mt-1">
              وارد المهندس: {formatMoney(periodMetrics.totalIncoming)} • صادر:{' '}
              {formatMoney(periodMetrics.totalOutflow)}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs">
            <span className="text-emerald-100 font-medium">
              ديون الشهور: {formatMoney(allMonthsCumulativeDebt)}
            </span>
            <Link
              href="/treasury"
              className="inline-flex items-center gap-1 font-bold text-white hover:underline"
            >
              <span>الخزنة</span>
              <ArrowUpLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* مخطط الوارد والصادر عبر شهور السنة بأعمدة متناسقة */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                الوارد والصادر ({selectedYear})
              </h2>
              <p className="text-[11px] text-slate-500">
                اضغط على أي شهر للانتقال إليه
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                وارد
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                صادر
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 items-end pt-2">
            {yearlyOverview.map((item) => {
              const isCurrent = item.month === selectedMonth;
              const inH = Math.max(
                8,
                Math.round((item.incoming / maxYearlyValue) * 68)
              );
              const outH = Math.max(
                8,
                Math.round((item.outflow / maxYearlyValue) * 68)
              );

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedMonth(item.month)}
                  title={`${item.month}: وارد ${formatMoney(item.incoming)} / صادر ${formatMoney(item.outflow)}`}
                  className={`flex flex-col items-center gap-1.5 py-1.5 rounded-xl transition-colors ${
                    isCurrent ? 'bg-emerald-50 ring-1 ring-emerald-500' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="h-18 flex items-end justify-center gap-1 w-full">
                    <span
                      className="w-2 rounded-full bg-emerald-600 transition-all"
                      style={{ height: `${inH}px` }}
                    />
                    <span
                      className="w-2 rounded-full bg-slate-300 transition-all"
                      style={{ height: `${outH}px` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-700 truncate max-w-full">
                    {item.month.slice(0, 4)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* كارت المرتبات والديون التراكمية */}
        <div className="lg:col-span-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>مرتبات {selectedMonth}</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-2">
              {formatMoney(periodMetrics.totalNetSalaries)}
            </p>
            <div className="mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-100">
              <div className="text-[11px] font-bold text-rose-700">
                إجمالي ديون كافة الشهور
              </div>
              <div className="text-sm font-extrabold text-rose-800 mt-0.5">
                {formatMoney(allMonthsCumulativeDebt)}
              </div>
            </div>
          </div>

          <Link
            href="/workers"
            className="mt-3 pt-2.5 border-t border-slate-100 inline-flex items-center justify-between text-xs font-bold text-emerald-700"
          >
            <span>إدارة العمالة</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* صف المؤشرات السريعة للمواقع والحضور */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500">
              متبقي العهد ({selectedSite === 'all' ? 'المواقع' : selectedSite})
            </span>
            <p
              className={`text-xl font-extrabold mt-1 ${
                periodMetrics.sitesRemaining >= 0
                  ? 'text-emerald-700'
                  : 'text-rose-600'
              }`}
            >
              {formatMoney(periodMetrics.sitesRemaining)}
            </p>
            <span className="text-[11px] text-slate-500">
              عهد: {formatMoney(periodMetrics.sitesCustody)} • إعاشات:{' '}
              {formatMoney(periodMetrics.sitesSubsistence)}
            </span>
          </div>
          <Link
            href="/sites"
            className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0"
          >
            <Building2 className="w-5 h-5" />
          </Link>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500">
              أيام الحضور ({selectedMonth})
            </span>
            <p className="text-xl font-extrabold text-slate-900 mt-1">
              {periodMetrics.filteredAttendanceDays} يوم
            </p>
            <span className="text-[11px] text-slate-500">
              إجمالي أيام التشغيل: {periodMetrics.totalAllSitesDays} يوم
            </span>
          </div>
          <Link
            href="/workers"
            className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
          >
            <CalendarCheck className="w-5 h-5" />
          </Link>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between sm:col-span-2 xl:col-span-1">
          <div>
            <span className="text-xs font-bold text-slate-500">
              قوة العمالة المسجلة
            </span>
            <p className="text-xl font-extrabold text-slate-900 mt-1">
              {state.workers.length} عامل
            </p>
            <span className="text-[11px] text-slate-500">
              سجلات شهرية مستقلة لكل فترة
            </span>
          </div>
          <Link
            href="/workers"
            className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0"
          >
            <Users className="w-5 h-5" />
          </Link>
        </div>
      </div>

      {/* القسم السفلي: توزيع المواقع + أحدث الحركات بأسلوب جدول نظيف */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              توزيع الحضور حسب الموقع
            </h2>
            <span className="text-xs font-bold text-slate-500">
              {periodMetrics.totalAllSitesDays} يوم
            </span>
          </div>

          <div className="space-y-3">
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
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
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

        <div className="xl:col-span-7 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              أحدث حركات الفترة ({selectedMonth})
            </h2>
            <Link
              href="/treasury"
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              عرض الكل
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              لا توجد حركات وارد أو عهد أو مصاريف مسجلة في هذه الفترة بعد.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.map((act) => (
                <div
                  key={act.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">
                      {act.title}
                    </div>
                    <div className="text-slate-500 truncate">
                      {act.subtitle} • {act.date}
                    </div>
                  </div>
                  <span
                    className={`font-extrabold shrink-0 ${
                      act.positive ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {act.amount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}