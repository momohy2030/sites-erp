'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  Wallet,
  Utensils,
  HandCoins,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  useErpStore,
  SiteCode,
  SiteMonthlySettings,
} from '@/lib/store';
import { MONTHS, MonthName, toPeriodKey } from '@/lib/period';

const SITES: { code: SiteCode; label: string; subtitle: string }[] = [
  { code: 'rig102', label: 'rig102', subtitle: 'موقع حفر / تشغيل 102' },
  { code: 'rig103', label: 'rig103', subtitle: 'موقع حفر / تشغيل 103' },
  { code: 'rig104', label: 'rig104', subtitle: 'موقع حفر / تشغيل 104' },
  { code: 'office', label: 'office', subtitle: 'المكتب الإداري' },
];

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

export default function SitesPage() {
  const { state, updateState, getPeriodSettings } = useErpStore();

  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [activeSite, setActiveSite] = useState<SiteCode>('rig102');

  // إضافة عهدة جديدة للموقع
  const [custodyAmount, setCustodyAmount] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [custodyDate, setCustodyDate] = useState('2026-08-01');
  const [custodyNotes, setCustodyNotes] = useState('');

  // إضافة سلفة موقع لعامل مباشرة من تبويب المواقع
  const [loanWorkerId, setLoanWorkerId] = useState<string>(
    state.workers[0]?.id || 'w-1'
  );
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDate, setLoanDate] = useState('2026-08-05');
  const [loanNotes, setLoanNotes] = useState('');

  // إضافة مصروف موقع
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseDate, setExpenseDate] = useState('2026-08-03');

  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  const periodSettings = useMemo(
    () => getPeriodSettings(periodKey),
    [getPeriodSettings, periodKey]
  );

  const periodAttendance = useMemo(
    () => state.attendanceByPeriod[periodKey] || {},
    [state.attendanceByPeriod, periodKey]
  );

  // حساب أيام الحضور لكل موقع من سجل الحضور اليومي في الفترة
  const siteAttendanceDays = useMemo(() => {
    const daysBySite: Record<SiteCode, number> = {
      rig102: 0,
      rig103: 0,
      rig104: 0,
      office: 0,
    };

    Object.values(periodAttendance).forEach((workerDays) => {
      for (let d = 1; d <= 31; d++) {
        const site = workerDays?.[d];
        if (site && daysBySite[site] !== undefined) {
          daysBySite[site] += 1;
        }
      }
    });

    return daysBySite;
  }, [periodAttendance]);

  // حساب تفاصيل كل موقع (العهدة، الإعاشة، سلف الموقع، المصاريف، المتبقي)
  const sitesSummary = useMemo(() => {
    const map = {} as Record<
      SiteCode,
      {
        daysCount: number;
        settings: SiteMonthlySettings;
        subsistenceTotal: number;
        custodyTotal: number;
        siteLoansTotal: number;
        expensesTotal: number;
        remainingOrDeficit: number;
      }
    >;

    (Object.keys(siteAttendanceDays) as SiteCode[]).forEach((code) => {
      const daysCount = siteAttendanceDays[code] || 0;
      const settings = periodSettings[code] || {
        subsistenceRate: 0,
        subsistenceTransport: 0,
        deficit: 0,
      };

      const subsistenceTotal =
        daysCount * (Number(settings.subsistenceRate) || 0) +
        (Number(settings.subsistenceTransport) || 0) +
        (Number(settings.deficit) || 0);

      const custodyTotal = state.custodyList
        .filter((c) => c.period_key === periodKey && c.site_code === code)
        .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);

      const siteLoansTotal = state.loans
        .filter(
          (l) =>
            l.period_key === periodKey &&
            l.loan_type === 'SITE_LOAN' &&
            l.site_code === code
        )
        .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);

      const expensesTotal = state.expensesList
        .filter((e) => e.period_key === periodKey && e.site_code === code)
        .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);

      const remainingOrDeficit =
        custodyTotal - (subsistenceTotal + siteLoansTotal + expensesTotal);

      map[code] = {
        daysCount,
        settings,
        subsistenceTotal,
        custodyTotal,
        siteLoansTotal,
        expensesTotal,
        remainingOrDeficit,
      };
    });

    return map;
  }, [
    siteAttendanceDays,
    periodSettings,
    state.custodyList,
    state.loans,
    state.expensesList,
    periodKey,
  ]);

  const totalsAllSites = useMemo(() => {
    let custody = 0;
    let subsistence = 0;
    let siteLoans = 0;
    let expenses = 0;
    let remaining = 0;

    (Object.keys(sitesSummary) as SiteCode[]).forEach((code) => {
      const s = sitesSummary[code];
      custody += s.custodyTotal;
      subsistence += s.subsistenceTotal;
      siteLoans += s.siteLoansTotal;
      expenses += s.expensesTotal;
      remaining += s.remainingOrDeficit;
    });

    return { custody, subsistence, siteLoans, expenses, remaining };
  }, [sitesSummary]);

  const updateSiteSettingsField = (
    siteCode: SiteCode,
    field: keyof SiteMonthlySettings,
    value: number
  ) => {
    updateState((prev) => {
      const currentPeriod = prev.siteSettingsByPeriod[periodKey] || {
        rig102: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
        rig103: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
        rig104: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
        office: { subsistenceRate: 0, subsistenceTransport: 0, deficit: 0 },
      };

      const currentSite = currentPeriod[siteCode] || {
        subsistenceRate: 0,
        subsistenceTransport: 0,
        deficit: 0,
      };

      return {
        ...prev,
        siteSettingsByPeriod: {
          ...prev.siteSettingsByPeriod,
          [periodKey]: {
            ...currentPeriod,
            [siteCode]: {
              ...currentSite,
              [field]: value,
            },
          },
        },
      };
    });
  };

  const handleAddCustody = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(custodyAmount);
    if (!amount || amount <= 0) return;

    updateState((prev) => ({
      ...prev,
      custodyList: [
        ...prev.custodyList,
        {
          id: `c-${Date.now()}`,
          period_key: periodKey,
          site_code: activeSite,
          amount,
          recipient_name: recipientName.trim() || 'مسؤول الموقع',
          tx_date: custodyDate || `${selectedYear}-08-01`,
          notes: custodyNotes.trim() || 'عهدة تشغيل',
        },
      ],
    }));

    setCustodyAmount('');
    setCustodyNotes('');
  };

  const handleDeleteCustody = (id: string) => {
    updateState((prev) => ({
      ...prev,
      custodyList: prev.custodyList.filter((c) => c.id !== id),
    }));
  };

  const handleAddSiteLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(loanAmount);
    if (!loanWorkerId || !amount || amount <= 0) return;

    updateState((prev) => ({
      ...prev,
      loans: [
        ...prev.loans,
        {
          id: `l-${Date.now()}`,
          period_key: periodKey,
          worker_id: loanWorkerId,
          loan_type: 'SITE_LOAN',
          site_code: activeSite,
          amount,
          loan_date: loanDate || `${selectedYear}-08-05`,
          notes: loanNotes.trim() || `سلفة موقع (${activeSite})`,
        },
      ],
    }));

    setLoanAmount('');
    setLoanNotes('');
  };

  const handleDeleteLoan = (id: string) => {
    updateState((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== id),
    }));
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(expenseAmount);
    if (!amount || amount <= 0) return;

    updateState((prev) => ({
      ...prev,
      expensesList: [
        ...prev.expensesList,
        {
          id: `e-${Date.now()}`,
          period_key: periodKey,
          site_code: activeSite,
          amount,
          description: expenseDesc.trim() || 'مصروف تشغيل موقع',
          tx_date: expenseDate || `${selectedYear}-08-03`,
        },
      ],
    }));

    setExpenseAmount('');
    setExpenseDesc('');
  };

  const handleDeleteExpense = (id: string) => {
    updateState((prev) => ({
      ...prev,
      expensesList: prev.expensesList.filter((e) => e.id !== id),
    }));
  };

  const activeSummary = sitesSummary[activeSite];
  const siteCustodyRows = state.custodyList.filter(
    (c) => c.period_key === periodKey && c.site_code === activeSite
  );
  const siteLoanRows = state.loans.filter(
    (l) =>
      l.period_key === periodKey &&
      l.loan_type === 'SITE_LOAN' &&
      l.site_code === activeSite
  );
  const siteExpenseRows = state.expensesList.filter(
    (e) => e.period_key === periodKey && e.site_code === activeSite
  );

  const getWorkerName = (workerId: string) =>
    state.workers.find((w) => w.id === workerId)?.name || workerId;

  return (
    <div className="space-y-6">
      {/* العنوان واختيار الفترة */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            المواقع: العهدة، الإعاشات، والسلف
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            حساب الإعاشات تلقائياً من أيام حضور كل موقع، ومتابعة العهدة وسلف الموقع ومصاريفه
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
        </div>
      </div>

      {/* ملخص إجمالي كل المواقع */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>إجمالي العهد المستلمة</span>
            <Wallet className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatMoney(totalsAllSites.custody)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            في {selectedMonth} {selectedYear}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>إجمالي الإعاشات المحسوبة</span>
            <Utensils className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatMoney(totalsAllSites.subsistence)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            مبنية على أيام الحضور الفعلية لكل موقع
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>سلف ومصاريف المواقع</span>
            <HandCoins className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatMoney(totalsAllSites.siteLoans + totalsAllSites.expenses)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            سلف: {formatMoney(totalsAllSites.siteLoans)} • مصاريف:{' '}
            {formatMoney(totalsAllSites.expenses)}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>صافي متبقي / عجز العهد</span>
            {totalsAllSites.remaining >= 0 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <p
            className={`text-2xl font-bold ${
              totalsAllSites.remaining >= 0
                ? 'text-emerald-700'
                : 'text-rose-600'
            }`}
          >
            {formatMoney(totalsAllSites.remaining)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {totalsAllSites.remaining >= 0
              ? 'رصيد فائض متاح في العهد'
              : 'يوجد عجز يستلزم تغطية'}
          </p>
        </div>
      </div>

      {/* اختيار الموقع */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {SITES.map((s) => {
          const info = sitesSummary[s.code];
          const selected = activeSite === s.code;

          return (
            <button
              key={s.code}
              type="button"
              onClick={() => setActiveSite(s.code)}
              className={`text-right p-4 rounded-2xl border transition-all ${
                selected
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-base font-extrabold">{s.label}</span>
                <Building2
                  className={`w-4 h-4 ${
                    selected ? 'text-blue-100' : 'text-slate-400'
                  }`}
                />
              </div>
              <p
                className={`text-xs mt-1 ${
                  selected ? 'text-blue-100' : 'text-slate-500'
                }`}
              >
                حضور: <strong>{info.daysCount} يوم</strong> • إعاشة:{' '}
                <strong>{formatMoney(info.subsistenceTotal)}</strong>
              </p>
              <p
                className={`text-xs mt-1 font-bold ${
                  selected
                    ? 'text-white'
                    : info.remainingOrDeficit >= 0
                    ? 'text-emerald-700'
                    : 'text-rose-600'
                }`}
              >
                المتبقي: {formatMoney(info.remainingOrDeficit)}
              </p>
            </button>
          );
        })}
      </div>

      {/* تفاصيل الموقع المختار */}
      {activeSummary && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* إعدادات الإعاشة وحسابها للموقع */}
          <div className="xl:col-span-5 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">
                إعاشة وحسابات الموقع ({activeSite})
              </h2>
              <p className="text-xs text-slate-500">
                أيام الحضور المسجلة في {activeSite}:{' '}
                <strong className="text-slate-800">
                  {activeSummary.daysCount} يوم
                </strong>
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  قيمة الإعاشة اليومية للموقع
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeSummary.settings.subsistenceRate}
                  onChange={(e) =>
                    updateSiteSettingsField(
                      activeSite,
                      'subsistenceRate',
                      Number(e.target.value) || 0
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  بدل / مواصلات إعاشة إضافية
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeSummary.settings.subsistenceTransport}
                  onChange={(e) =>
                    updateSiteSettingsField(
                      activeSite,
                      'subsistenceTransport',
                      Number(e.target.value) || 0
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  عجز إعاشة مسجل
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeSummary.settings.deficit}
                  onChange={(e) =>
                    updateSiteSettingsField(
                      activeSite,
                      'deficit',
                      Number(e.target.value) || 0
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">إجمالي العهد المستلمة:</span>
                <span className="font-bold text-slate-900">
                  {formatMoney(activeSummary.custodyTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  الإعاشة ({activeSummary.daysCount} يوم ×{' '}
                  {activeSummary.settings.subsistenceRate}):
                </span>
                <span className="font-bold text-slate-900">
                  {formatMoney(activeSummary.subsistenceTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">سلف الموقع المسجلة:</span>
                <span className="font-bold text-rose-700">
                  {formatMoney(activeSummary.siteLoansTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">مصاريف الموقع:</span>
                <span className="font-bold text-rose-700">
                  {formatMoney(activeSummary.expensesTotal)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                <span className="font-bold text-slate-900">
                  المتبقي / العجز في العهدة:
                </span>
                <span
                  className={`text-base font-extrabold ${
                    activeSummary.remainingOrDeficit >= 0
                      ? 'text-emerald-700'
                      : 'text-rose-600'
                  }`}
                >
                  {formatMoney(activeSummary.remainingOrDeficit)}
                </span>
              </div>
            </div>
          </div>

          {/* نماذج إضافة العهدة، سلفة الموقع، ومصاريف الموقع */}
          <div className="xl:col-span-7 space-y-6">
            {/* إضافة عهدة للموقع */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                إضافة عهدة للموقع ({activeSite})
              </h2>

              <form
                onSubmit={handleAddCustody}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
              >
                <input
                  type="number"
                  min={1}
                  placeholder="مبلغ العهدة"
                  value={custodyAmount}
                  onChange={(e) => setCustodyAmount(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
                <input
                  type="text"
                  placeholder="المستلم"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="date"
                  value={custodyDate}
                  onChange={(e) => setCustodyDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة عهدة</span>
                </button>
              </form>

              {siteCustodyRows.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  {siteCustodyRows.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">
                          {c.recipient_name}
                        </span>
                        <span className="text-slate-400 mr-2">{c.tx_date}</span>
                        {c.notes && (
                          <span className="text-slate-500 mr-2">
                            — {c.notes}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-blue-700">
                          {formatMoney(c.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustody(c.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          aria-label="حذف العهدة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* تسجيل سلفة موقع لعامل */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  سلف الموقع ({activeSite})
                </h2>
                <p className="text-xs text-slate-500">
                  أي سلفة موقع تُسجَّل هنا أو في تبويب العمالة تظهر هنا وتُخصم من راتب العامل تلقائياً
                </p>
              </div>

              <form
                onSubmit={handleAddSiteLoan}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
              >
                <select
                  value={loanWorkerId}
                  onChange={(e) => setLoanWorkerId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                >
                  {state.workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="مبلغ السلفة"
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
                <input
                  type="date"
                  value={loanDate}
                  onChange={(e) => setLoanDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل سلفة</span>
                </button>
              </form>

              {siteLoanRows.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  {siteLoanRows.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">
                          {getWorkerName(l.worker_id)}
                        </span>
                        <span className="text-slate-400 mr-2">
                          {l.loan_date}
                        </span>
                        {l.notes && (
                          <span className="text-slate-500 mr-2">
                            — {l.notes}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-rose-700">
                          {formatMoney(l.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteLoan(l.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          aria-label="حذف السلفة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* مصاريف الموقع */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                مصاريف الموقع ({activeSite})
              </h2>

              <form
                onSubmit={handleAddExpense}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
              >
                <input
                  type="number"
                  min={1}
                  placeholder="مبلغ المصروف"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
                <input
                  type="text"
                  placeholder="بيان المصروف"
                  value={expenseDesc}
                  onChange={(e) => setExpenseDesc(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة مصروف</span>
                </button>
              </form>

              {siteExpenseRows.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  {siteExpenseRows.map((e) => (
                    <div
                      key={e.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">
                          {e.description}
                        </span>
                        <span className="text-slate-400 mr-2">{e.tx_date}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-rose-700">
                          {formatMoney(e.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(e.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          aria-label="حذف المصروف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}