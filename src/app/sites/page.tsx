'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  Wallet,
  Utensils,
  HandCoins,
  Receipt,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  useErpStore,
  SiteCode,
  SiteMonthlySettings,
} from '@/lib/store';
import { MONTHS, MonthName, toPeriodKey } from '@/lib/period';

const SITES: { code: SiteCode; label: string; badgeClass: string }[] = [
  {
    code: 'rig102',
    label: 'rig102',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    code: 'rig103',
    label: 'rig103',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  {
    code: 'rig104',
    label: 'rig104',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    code: 'office',
    label: 'office',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
];

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

export default function SitesPage() {
  const { state, updateState, getPeriodSettings } = useErpStore();

  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedSite, setSelectedSite] = useState<SiteCode>('rig102');

  const [expAmount, setExpAmount] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expDate, setExpDate] = useState('2026-08-01');

  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  const periodSettings = useMemo(
    () => getPeriodSettings(periodKey),
    [getPeriodSettings, periodKey]
  );

  const currentSiteSettings: SiteMonthlySettings = periodSettings[
    selectedSite
  ] || {
    subsistenceRate: 0,
    subsistenceTransport: 0,
    deficit: 0,
  };

  const daysBySite = useMemo(() => {
    const counts: Record<SiteCode, number> = {
      rig102: 0,
      rig103: 0,
      rig104: 0,
      office: 0,
    };
    const periodAttendance = state.attendanceByPeriod[periodKey] || {};
    Object.values(periodAttendance).forEach((daysMap) => {
      for (let d = 1; d <= 31; d++) {
        const s = daysMap?.[d];
        if (s && counts[s] !== undefined) {
          counts[s] += 1;
        }
      }
    });
    return counts;
  }, [state.attendanceByPeriod, periodKey]);

  const computeSiteSummary = (code: SiteCode) => {
    const st = periodSettings[code] || {
      subsistenceRate: 0,
      subsistenceTransport: 0,
      deficit: 0,
    };
    const days = daysBySite[code] || 0;

    const custodyTotal = state.custodyList
      .filter((c) => c.period_key === periodKey && c.site_code === code)
      .reduce((acc, c) => acc + (Number(c.amount) || 0), 0);

    const subsistenceTotal =
      days * (Number(st.subsistenceRate) || 0) +
      (Number(st.subsistenceTransport) || 0) +
      (Number(st.deficit) || 0);

    const siteLoansTotal = state.loans
      .filter(
        (l) =>
          l.period_key === periodKey &&
          l.loan_type === 'SITE_LOAN' &&
          l.site_code === code
      )
      .reduce((acc, l) => acc + (Number(l.amount) || 0), 0);

    const expensesTotal = state.expensesList
      .filter((e) => e.period_key === periodKey && e.site_code === code)
      .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);

    const totalUsed = subsistenceTotal + siteLoansTotal + expensesTotal;
    const remaining = custodyTotal - totalUsed;

    return {
      days,
      custodyTotal,
      subsistenceTotal,
      siteLoansTotal,
      expensesTotal,
      totalUsed,
      remaining,
    };
  };

  const activeSummary = useMemo(
    () => computeSiteSummary(selectedSite),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, periodKey, selectedSite, periodSettings, daysBySite]
  );

  const siteLoansList = useMemo(
    () =>
      state.loans.filter(
        (l) =>
          l.period_key === periodKey &&
          l.loan_type === 'SITE_LOAN' &&
          l.site_code === selectedSite
      ),
    [state.loans, periodKey, selectedSite]
  );

  const siteExpensesList = useMemo(
    () =>
      state.expensesList.filter(
        (e) => e.period_key === periodKey && e.site_code === selectedSite
      ),
    [state.expensesList, periodKey, selectedSite]
  );

  const siteCustodyList = useMemo(
    () =>
      state.custodyList.filter(
        (c) => c.period_key === periodKey && c.site_code === selectedSite
      ),
    [state.custodyList, periodKey, selectedSite]
  );

  const updateSiteSettingField = (
    field: keyof SiteMonthlySettings,
    value: number
  ) => {
    updateState((prev) => {
      const existingForPeriod = prev.siteSettingsByPeriod[periodKey] || {
        rig102: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
        rig103: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
        rig104: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
        office: { subsistenceRate: 0, subsistenceTransport: 0, deficit: 0 },
      };

      const existingSite = existingForPeriod[selectedSite] || {
        subsistenceRate: 0,
        subsistenceTransport: 0,
        deficit: 0,
      };

      return {
        ...prev,
        siteSettingsByPeriod: {
          ...prev.siteSettingsByPeriod,
          [periodKey]: {
            ...existingForPeriod,
            [selectedSite]: {
              ...existingSite,
              [field]: value,
            },
          },
        },
      };
    });
  };

  const handleAddSiteExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!amt || amt <= 0) return;

    const monthIndex = String(MONTHS.indexOf(selectedMonth) + 1).padStart(
      2,
      '0'
    );

    updateState((prev) => ({
      ...prev,
      expensesList: [
        ...prev.expensesList,
        {
          id: `exp-${Date.now()}`,
          period_key: periodKey,
          site_code: selectedSite,
          amount: amt,
          description: expDesc.trim() || `مصروف موقع ${selectedSite}`,
          tx_date: expDate || `${selectedYear}-${monthIndex}-01`,
        },
      ],
    }));

    setExpAmount('');
    setExpDesc('');
  };

  const handleDeleteSiteExpense = (id: string) => {
    updateState((prev) => ({
      ...prev,
      expensesList: prev.expensesList.filter((e) => e.id !== id),
    }));
  };

  return (
    <div className="space-y-5">
      {/* شريط العنوان والفلاتر */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            إدارة المواقع والعهد والإعاشات
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            متابعة عهد المواقع، الإعاشة اليومية، سلف العمال في الموقع، والمصاريف
          </p>
        </div>

        <div className="flex items-center gap-2">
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
        </div>
      </div>

      {/* كروت اختيار المواقع السريعة */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {SITES.map((s) => {
          const sum = computeSiteSummary(s.code);
          const isSelected = selectedSite === s.code;
          return (
            <button
              key={s.code}
              type="button"
              onClick={() => setSelectedSite(s.code)}
              className={`text-right p-4 rounded-2xl border transition-all ${
                isSelected
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200/90 hover:border-emerald-300 shadow-2xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold">{s.label}</span>
                <Building2
                  className={`w-4 h-4 ${
                    isSelected ? 'text-emerald-100' : 'text-emerald-600'
                  }`}
                />
              </div>
              <div className="text-lg font-extrabold mt-2">
                {formatMoney(sum.remaining)}
              </div>
              <div
                className={`text-[11px] mt-1 ${
                  isSelected ? 'text-emerald-100' : 'text-slate-500'
                }`}
              >
                {sum.days} يوم • عهد: {formatMoney(sum.custodyTotal)}
              </div>
            </button>
          );
        })}
      </div>

      {/* مؤشرات الموقع المختار */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>إجمالي العهدة</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-slate-900 mt-1.5">
            {formatMoney(activeSummary.custodyTotal)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            من الخزنة في {selectedMonth}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>الإعاشات</span>
            <Utensils className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-extrabold text-amber-700 mt-1.5">
            {formatMoney(activeSummary.subsistenceTotal)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {activeSummary.days} يوم × {currentSiteSettings.subsistenceRate}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>سلف ومصاريف الموقع</span>
            <HandCoins className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-xl font-extrabold text-rose-700 mt-1.5">
            {formatMoney(
              activeSummary.siteLoansTotal + activeSummary.expensesTotal
            )}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            سلف: {formatMoney(activeSummary.siteLoansTotal)} • مصاريف:{' '}
            {formatMoney(activeSummary.expensesTotal)}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>المتبقي في عهدة {selectedSite}</span>
            <Receipt className="w-4 h-4 text-emerald-700" />
          </div>
          <p
            className={`text-xl font-extrabold mt-1.5 ${
              activeSummary.remaining >= 0
                ? 'text-emerald-700'
                : 'text-rose-600'
            }`}
          >
            {formatMoney(activeSummary.remaining)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            بعد خصم الإعاشة والسلف والمصاريف
          </p>
        </div>
      </div>

      {/* إعدادات الإعاشة وتسجيل مصروف للموقع */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6">
        <div className="xl:col-span-6 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            إعدادات إعاشة {selectedSite} ({selectedMonth} {selectedYear})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                قيمة الإعاشة اليومية
              </label>
              <input
                type="number"
                min={0}
                value={currentSiteSettings.subsistenceRate}
                onChange={(e) =>
                  updateSiteSettingField(
                    'subsistenceRate',
                    Number(e.target.value) || 0
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                نقل إعاشة / إضافي
              </label>
              <input
                type="number"
                min={0}
                value={currentSiteSettings.subsistenceTransport}
                onChange={(e) =>
                  updateSiteSettingField(
                    'subsistenceTransport',
                    Number(e.target.value) || 0
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                عجز / تسوية
              </label>
              <input
                type="number"
                value={currentSiteSettings.deficit}
                onChange={(e) =>
                  updateSiteSettingField('deficit', Number(e.target.value) || 0)
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
              />
            </div>
          </div>

          {/* سلف الموقع المسجلة من قسم العمالة */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <h3 className="text-xs font-bold text-slate-700">
              سلف عمال مسجلة على {selectedSite} ({siteLoansList.length})
            </h3>
            {siteLoansList.length === 0 ? (
              <p className="text-xs text-slate-400">
                لا توجد سلف موقع مسجلة في هذه الفترة.
              </p>
            ) : (
              siteLoansList.map((l) => {
                const wName =
                  state.workers.find((w) => w.id === l.worker_id)?.name ||
                  'عامل';
                return (
                  <div
                    key={l.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{wName}</span>
                      <span className="text-slate-400 mr-2">{l.loan_date}</span>
                      {l.notes && (
                        <span className="text-slate-500 mr-2">
                          — {l.notes}
                        </span>
                      )}
                    </div>
                    <span className="font-extrabold text-rose-700">
                      -{formatMoney(l.amount)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="xl:col-span-6 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            تسجيل مصروف لـ {selectedSite}
          </h2>

          <form
            onSubmit={handleAddSiteExpense}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            <input
              type="number"
              min={1}
              placeholder="المبلغ"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
            />
            <input
              type="text"
              placeholder="بيان المصروف"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
            <input
              type="date"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
            <button
              type="submit"
              className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مصروف للموقع</span>
            </button>
          </form>

          {siteExpensesList.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-700">
                مصاريف {selectedSite} ({siteExpensesList.length})
              </h3>
              {siteExpensesList.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">
                      {e.description}
                    </span>
                    <span className="text-slate-400 mr-2">{e.tx_date}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-rose-700">
                      -{formatMoney(e.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSiteExpense(e.id)}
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

          {siteCustodyList.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-700">
                العهد المستلمة لـ {selectedSite} ({siteCustodyList.length})
              </h3>
              {siteCustodyList.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200/70 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">
                      {c.recipient_name}
                    </span>
                    <span className="text-slate-400 mr-2">{c.tx_date}</span>
                    {c.notes && (
                      <span className="text-slate-500 mr-2">— {c.notes}</span>
                    )}
                  </div>
                  <span className="font-extrabold text-emerald-700">
                    +{formatMoney(c.amount)}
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