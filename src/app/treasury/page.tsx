'use client';

import React, { useMemo, useState } from 'react';
import {
  Landmark,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Building2,
  Users,
  HandCoins,
  Briefcase,
  Plus,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import {
  useErpStore,
  PaymentMethod,
  SiteCode,
  resolveWorkerMonthlyRecord,
} from '@/lib/store';
import { MONTHS, MonthName, toPeriodKey } from '@/lib/period';

const PAYMENT_METHODS: PaymentMethod[] = [
  'نقدي',
  'تحويل بنكي',
  'انستا',
  'محفظة',
];

const CUSTODY_SITES: { code: SiteCode; label: string }[] = [
  { code: 'rig102', label: 'rig102' },
  { code: 'rig103', label: 'rig103' },
  { code: 'rig104', label: 'rig104' },
];

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

export default function TreasuryPage() {
  const { state, updateState } = useErpStore();

  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);

  // 1) فلوس أعطاها المهندس (وارد الخزنة)
  const [engineerAmount, setEngineerAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('نقدي');
  const [incomingDate, setIncomingDate] = useState('2026-08-01');
  const [incomingNotes, setIncomingNotes] = useState('');

  // 2) ترحيل عهدة لموقع معين
  const [custodySite, setCustodySite] = useState<SiteCode>('rig102');
  const [custodyAmount, setCustodyAmount] = useState('');
  const [custodyRecipient, setCustodyRecipient] = useState('');
  const [custodyDate, setCustodyDate] = useState('2026-08-01');
  const [custodyNotes, setCustodyNotes] = useState('');

  // 3) مصاريف عامة للمكتب
  const [officeExpAmount, setOfficeExpAmount] = useState('');
  const [officeExpDesc, setOfficeExpDesc] = useState('');
  const [officeExpDate, setOfficeExpDate] = useState('2026-08-01');

  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  // إجمالي ما أعطاه المهندس في الفترة
  const periodIncoming = useMemo(
    () => state.incomingList.filter((item) => item.period_key === periodKey),
    [state.incomingList, periodKey]
  );

  const totalFromEngineer = useMemo(
    () =>
      periodIncoming.reduce(
        (sum, item) => sum + (Number(item.amount) || 0),
        0
      ),
    [periodIncoming]
  );

  // عهد المواقع في الفترة
  const periodCustody = useMemo(
    () => state.custodyList.filter((c) => c.period_key === periodKey),
    [state.custodyList, periodKey]
  );

  const totalSitesCustody = useMemo(
    () =>
      periodCustody.reduce(
        (sum, item) => sum + (Number(item.amount) || 0),
        0
      ),
    [periodCustody]
  );

  // السلف المسجلة في الفترة
  const periodLoans = useMemo(
    () => state.loans.filter((l) => l.period_key === periodKey),
    [state.loans, periodKey]
  );

  const totalLoans = useMemo(
    () =>
      periodLoans.reduce((sum, l) => sum + (Number(l.amount) || 0), 0),
    [periodLoans]
  );

  // مصاريف المكتب العامة في الفترة
  const periodOfficeExpenses = useMemo(
    () =>
      state.expensesList.filter(
        (e) => e.period_key === periodKey && e.site_code === 'office'
      ),
    [state.expensesList, periodKey]
  );

  const totalOfficeExpenses = useMemo(
    () =>
      periodOfficeExpenses.reduce(
        (sum, e) => sum + (Number(e.amount) || 0),
        0
      ),
    [periodOfficeExpenses]
  );

  // دالة حساب راتب ودين عامل في فترة محددة بالاعتماد على السجل الشهري
  const computeWorkerPeriodStats = (
    worker: (typeof state.workers)[number],
    pKey: string
  ) => {
    const monthly = resolveWorkerMonthlyRecord(state, pKey, worker);
    const workerDays = state.attendanceByPeriod[pKey]?.[worker.id] || {};
    let days = 0;
    for (let d = 1; d <= 31; d++) {
      if (workerDays[d]) days += 1;
    }

    const wLoans = state.loans
      .filter((l) => l.period_key === pKey && l.worker_id === worker.id)
      .reduce((acc, l) => acc + (Number(l.amount) || 0), 0);

    const basePay = days * monthly.daily_rate;
    const additions =
      monthly.bonus + monthly.eid_bonus + monthly.transport_allowance;
    const deductions =
      wLoans +
      monthly.insurance_installment +
      monthly.debt_installment +
      monthly.penalty;

    const netSalary = basePay + additions - deductions;

    const hasActivity =
      days > 0 ||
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

  // صافي المرتبات وديون الشهر الحالي + إجمالي الديون التراكمية من كافة الشهور
  const salariesAndDebts = useMemo(() => {
    let currentMonthNetSalaries = 0;
    let currentMonthDebt = 0;

    state.workers.forEach((w) => {
      const stats = computeWorkerPeriodStats(w, periodKey);
      currentMonthNetSalaries += stats.netSalary;
      currentMonthDebt += stats.remainingDebt;
    });

    const allPeriodKeys = new Set<string>([periodKey]);
    Object.keys(state.attendanceByPeriod || {}).forEach((k) =>
      allPeriodKeys.add(k)
    );
    Object.keys(state.workerMonthlyByPeriod || {}).forEach((k) =>
      allPeriodKeys.add(k)
    );
    state.loans.forEach((l) => {
      if (l.period_key) allPeriodKeys.add(l.period_key);
    });

    let allMonthsCumulativeDebt = 0;
    allPeriodKeys.forEach((pKey) => {
      state.workers.forEach((w) => {
        const stats = computeWorkerPeriodStats(w, pKey);
        allMonthsCumulativeDebt += stats.remainingDebt;
      });
    });

    return {
      currentMonthNetSalaries,
      currentMonthDebt,
      allMonthsCumulativeDebt,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, periodKey]);

  const totalOutflow =
    totalSitesCustody +
    salariesAndDebts.currentMonthNetSalaries +
    totalLoans +
    totalOfficeExpenses;
  const remainingTreasury = totalFromEngineer - totalOutflow;

  const handleAddEngineerMoney = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(engineerAmount);
    if (!amt || amt <= 0) return;

    const monthIndex = String(MONTHS.indexOf(selectedMonth) + 1).padStart(
      2,
      '0'
    );

    updateState((prev) => ({
      ...prev,
      incomingList: [
        ...prev.incomingList,
        {
          id: `tr-${Date.now()}`,
          period_key: periodKey,
          month: selectedMonth,
          year: selectedYear,
          tx_date: incomingDate || `${selectedYear}-${monthIndex}-01`,
          amount: amt,
          payment_method: paymentMethod,
          accountant_name: 'المهندس',
          notes: incomingNotes.trim() || 'دفعة من المهندس',
        },
      ],
    }));

    setEngineerAmount('');
    setIncomingNotes('');
  };

  const handleDeleteIncoming = (id: string) => {
    updateState((prev) => ({
      ...prev,
      incomingList: prev.incomingList.filter((item) => item.id !== id),
    }));
  };

  const handleTransferSiteCustody = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(custodyAmount);
    if (!amt || amt <= 0) return;

    const monthIndex = String(MONTHS.indexOf(selectedMonth) + 1).padStart(
      2,
      '0'
    );

    updateState((prev) => ({
      ...prev,
      custodyList: [
        ...prev.custodyList,
        {
          id: `c-${Date.now()}`,
          period_key: periodKey,
          site_code: custodySite,
          amount: amt,
          recipient_name: custodyRecipient.trim() || 'مسؤول الموقع',
          tx_date: custodyDate || `${selectedYear}-${monthIndex}-01`,
          notes: custodyNotes.trim() || `عهدة مرحلة من الخزنة إلى ${custodySite}`,
        },
      ],
    }));

    setCustodyAmount('');
    setCustodyRecipient('');
    setCustodyNotes('');
  };

  const handleDeleteCustody = (id: string) => {
    updateState((prev) => ({
      ...prev,
      custodyList: prev.custodyList.filter((c) => c.id !== id),
    }));
  };

  const handleAddOfficeExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(officeExpAmount);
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
          id: `e-${Date.now()}`,
          period_key: periodKey,
          site_code: 'office',
          amount: amt,
          description: officeExpDesc.trim() || 'مصروف عام للمكتب',
          tx_date: officeExpDate || `${selectedYear}-${monthIndex}-01`,
        },
      ],
    }));

    setOfficeExpAmount('');
    setOfficeExpDesc('');
  };

  const handleDeleteOfficeExpense = (id: string) => {
    updateState((prev) => ({
      ...prev,
      expensesList: prev.expensesList.filter((e) => e.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      {/* العنوان واختيار الشهر والسنة */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            الخزنة (الوارد من المهندس والترحيل التلقائي)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            حساب تلقائي للعهد والمرتبات والسلف ومصاريف المكتب مع متابعة ديون المرتبات عبر كافة الشهور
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

      {/* الملخص الرئيسي للخزينة + ديون المرتبات التراكمية */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
            <span>إجمالي ما أعطاه المهندس</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700">
            {formatMoney(totalFromEngineer)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            الوارد الفعلي في {selectedMonth} {selectedYear}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
            <span>إجمالي الصادر التلقائي</span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700">
            {formatMoney(totalOutflow)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            عُهد مواقع + مرتبات + سلف + مصاريف مكتب
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
            <span>المتبقي في الخزنة</span>
            {remainingTreasury >= 0 ? (
              <Landmark className="w-4 h-4 text-blue-600" />
            ) : (
              <Wallet className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <p
            className={`text-2xl font-extrabold ${
              remainingTreasury >= 0 ? 'text-blue-700' : 'text-rose-600'
            }`}
          >
            {formatMoney(remainingTreasury)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {remainingTreasury >= 0
              ? 'رصيد متاح في الخزنة'
              : 'الصادر تجاوز الوارد بمقدار المبلغ الظاهر'}
          </p>
        </div>

        <div className="bg-rose-50/70 p-4 sm:p-5 rounded-2xl border border-rose-200">
          <div className="flex items-center justify-between text-xs font-bold text-rose-800 mb-1">
            <span>ديون المرتبات (كافة الشهور)</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700">
            {formatMoney(salariesAndDebts.allMonthsCumulativeDebt)}
          </p>
          <p className="text-[11px] text-rose-700/80 mt-1">
            غير المصفى في {selectedMonth}:{' '}
            {formatMoney(salariesAndDebts.currentMonthDebt)}
          </p>
        </div>
      </div>

      {/* تفصيل مسارات الصادر الأربعة التلقائية */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>عُهد المواقع</span>
            <Building2 className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-lg font-extrabold text-slate-900 mt-1">
            {formatMoney(totalSitesCustody)}
          </p>
          <p className="text-[11px] text-slate-500">مرحّلة تلقائياً للمواقع</p>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>مرتبات {selectedMonth}</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-lg font-extrabold text-slate-900 mt-1">
            {formatMoney(salariesAndDebts.currentMonthNetSalaries)}
          </p>
          <p className="text-[11px] text-slate-500">من السجل الشهري للعمالة</p>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>السلف (مكتب/موقع)</span>
            <HandCoins className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-lg font-extrabold text-slate-900 mt-1">
            {formatMoney(totalLoans)}
          </p>
          <p className="text-[11px] text-slate-500">مسحوبة للعمال في الفترة</p>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>مصاريف عامة للمكتب</span>
            <Briefcase className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-lg font-extrabold text-slate-900 mt-1">
            {formatMoney(totalOfficeExpenses)}
          </p>
          <p className="text-[11px] text-slate-500">مصاريف تشغيل المكتب</p>
        </div>
      </div>

      {/* النماذج العملية */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 space-y-6">
          {/* استلام فلوس من المهندس */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              تسجيل فلوس مستلمة من المهندس
            </h2>

            <form
              onSubmit={handleAddEngineerMoney}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  المبلغ المستلم
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="مثال: 25000"
                  value={engineerAmount}
                  onChange={(e) => setEngineerAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  طريقة الاستلام
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  التاريخ
                </label>
                <input
                  type="date"
                  value={incomingDate}
                  onChange={(e) => setIncomingDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ملاحظة
                </label>
                <input
                  type="text"
                  placeholder="مثال: دفعة تشغيل وعهد"
                  value={incomingNotes}
                  onChange={(e) => setIncomingNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة للخزنة</span>
                </button>
              </div>
            </form>

            {periodIncoming.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                {periodIncoming.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800">
                        {item.payment_method}
                      </span>
                      <span className="text-slate-400 mr-2">
                        {item.tx_date}
                      </span>
                      {item.notes && (
                        <span className="text-slate-500 mr-2">
                          — {item.notes}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-emerald-700">
                        +{formatMoney(item.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteIncoming(item.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        aria-label="حذف الدفعة"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* مصاريف عامة للمكتب */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              مصاريف عامة للمكتب (تُخصم تلقائياً من الخزنة)
            </h2>

            <form
              onSubmit={handleAddOfficeExpense}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
            >
              <input
                type="number"
                min={1}
                placeholder="المبلغ"
                value={officeExpAmount}
                onChange={(e) => setOfficeExpAmount(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
              <input
                type="text"
                placeholder="بيان المصروف العام"
                value={officeExpDesc}
                onChange={(e) => setOfficeExpDesc(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="date"
                value={officeExpDate}
                onChange={(e) => setOfficeExpDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="submit"
                className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>تسجيل مصروف مكتب</span>
              </button>
            </form>

            {periodOfficeExpenses.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                {periodOfficeExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800">
                        {exp.description}
                      </span>
                      <span className="text-slate-400 mr-2">{exp.tx_date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-rose-700">
                        -{formatMoney(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteOfficeExpense(exp.id)}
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

        {/* ترحيل عهدة لموقع معين تلقائياً */}
        <div className="xl:col-span-6 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4 self-start">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              ترحيل عهدة لموقع معين تلقائياً
            </h2>
            <p className="text-xs text-slate-500">
              بمجرد تسجيل العهدة هنا تترحل مباشرة لعهدة الموقع في تبويب المواقع وتُخصم من الخزنة
            </p>
          </div>

          <form
            onSubmit={handleTransferSiteCustody}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                الموقع المستلم للعهدة
              </label>
              <select
                value={custodySite}
                onChange={(e) => setCustodySite(e.target.value as SiteCode)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
              >
                {CUSTODY_SITES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label}
                  </option>
                ))}
                <option value="office">office</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                مبلغ العهدة
              </label>
              <input
                type="number"
                min={1}
                placeholder="مثال: 15000"
                value={custodyAmount}
                onChange={(e) => setCustodyAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                المستلم
              </label>
              <input
                type="text"
                placeholder="اسم المستلم"
                value={custodyRecipient}
                onChange={(e) => setCustodyRecipient(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                التاريخ
              </label>
              <input
                type="date"
                value={custodyDate}
                onChange={(e) => setCustodyDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ملاحظات
              </label>
              <input
                type="text"
                placeholder="سبب العهدة أو بيانها"
                value={custodyNotes}
                onChange={(e) => setCustodyNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>ترحيل العهدة للموقع</span>
              </button>
            </div>
          </form>

          {periodCustody.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-700">
                العهد المرحلة للمواقع في {selectedMonth} {selectedYear} (
                {periodCustody.length})
              </h3>
              {periodCustody.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div>
                    <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">
                      {c.site_code}
                    </span>
                    <span className="font-bold text-slate-800 mr-2">
                      {c.recipient_name}
                    </span>
                    <span className="text-slate-400 mr-2">{c.tx_date}</span>
                    {c.notes && (
                      <span className="text-slate-500 mr-2">— {c.notes}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-rose-700">
                      -{formatMoney(c.amount)}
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
      </div>
    </div>
  );
}