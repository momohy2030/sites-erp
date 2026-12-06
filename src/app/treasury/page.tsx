'use client';

import React, { useMemo, useState } from 'react';
import {
  Landmark,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Plus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  useErpStore,
  PaymentMethod,
  PeriodOutflowSummary,
} from '@/lib/store';
import { MONTHS, MonthName, toPeriodKey } from '@/lib/period';

const PAYMENT_METHODS: PaymentMethod[] = [
  'نقدي',
  'تحويل بنكي',
  'انستا',
  'محفظة',
];

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

export default function TreasuryPage() {
  const { state, updateState } = useErpStore();

  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);

  // نموذج إضافة حركة وارد جديدة
  const [amountInput, setAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('نقدي');
  const [txDate, setTxDate] = useState('2026-08-01');
  const [referenceNo, setReferenceNo] = useState('');
  const [accountantName, setAccountantName] = useState('');
  const [notes, setNotes] = useState('');

  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  // حركات الوارد في الفترة المختارة
  const periodIncoming = useMemo(
    () => state.incomingList.filter((item) => item.period_key === periodKey),
    [state.incomingList, periodKey]
  );

  const incomingSummary = useMemo(() => {
    const byMethod: Record<PaymentMethod, number> = {
      نقدي: 0,
      'تحويل بنكي': 0,
      انستا: 0,
      محفظة: 0,
    };

    let totalIncoming = 0;
    periodIncoming.forEach((item) => {
      const amt = Number(item.amount) || 0;
      totalIncoming += amt;
      if (byMethod[item.payment_method] !== undefined) {
        byMethod[item.payment_method] += amt;
      }
    });

    return { totalIncoming, byMethod };
  }, [periodIncoming]);

  // حساب إجمالي المرتبات المحسوبة تلقائياً من بيانات العمال والحضور والسلف في الفترة
  const autoCalculatedSalaries = useMemo(() => {
    const periodAttendance = state.attendanceByPeriod[periodKey] || {};
    const periodLoans = state.loans.filter((l) => l.period_key === periodKey);

    return state.workers.reduce((sum, w) => {
      const workerDays = periodAttendance[w.id] || {};
      let totalDays = 0;
      for (let d = 1; d <= 31; d++) {
        if (workerDays[d]) totalDays += 1;
      }

      const workerLoans = periodLoans
        .filter((l) => l.worker_id === w.id)
        .reduce((acc, l) => acc + (Number(l.amount) || 0), 0);

      const basePay = totalDays * (Number(w.daily_rate) || 0);
      const additions =
        (Number(w.bonus) || 0) +
        (Number(w.eid_bonus) || 0) +
        (Number(w.transport_allowance) || 0);
      const deductions =
        workerLoans +
        (Number(w.insurance_installment) || 0) +
        (Number(w.debt_installment) || 0) +
        (Number(w.penalty) || 0);

      const netSalary = basePay + additions - deductions;
      return sum + netSalary;
    }, 0);
  }, [state.workers, state.attendanceByPeriod, state.loans, periodKey]);

  // إجمالي عُهد المواقع المسجلة تلقائياً للفترة
  const autoSitesCustody = useMemo(() => {
    return state.custodyList
      .filter((c) => c.period_key === periodKey)
      .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
  }, [state.custodyList, periodKey]);

  // إجمالي سلف المكتب في الفترة
  const autoOfficeLoans = useMemo(() => {
    return state.loans
      .filter((l) => l.period_key === periodKey && l.loan_type === 'OFFICE_LOAN')
      .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
  }, [state.loans, periodKey]);

  const savedOutflow = state.outflowsByPeriod[periodKey];

  const effectiveSalariesOutflow =
    savedOutflow && typeof savedOutflow.paidSalaries === 'number'
      ? savedOutflow.paidSalaries
      : autoCalculatedSalaries;

  const effectiveCustodyOutflow =
    savedOutflow && typeof savedOutflow.sitesCustody === 'number'
      ? savedOutflow.sitesCustody
      : autoSitesCustody;

  const prevMonthDebt = Number(savedOutflow?.prevMonthDebt) || 0;

  const totalOutflow =
    effectiveSalariesOutflow +
    effectiveCustodyOutflow +
    autoOfficeLoans +
    prevMonthDebt;

  const netTreasury = incomingSummary.totalIncoming - totalOutflow;

  const updateOutflowField = (
    field: keyof PeriodOutflowSummary,
    value: number
  ) => {
    updateState((prev) => {
      const current: PeriodOutflowSummary = prev.outflowsByPeriod[periodKey] || {
        paidSalaries: autoCalculatedSalaries,
        sitesCustody: autoSitesCustody,
        prevMonthDebt: 0,
      };

      return {
        ...prev,
        outflowsByPeriod: {
          ...prev.outflowsByPeriod,
          [periodKey]: {
            ...current,
            [field]: value,
          },
        },
      };
    });
  };

  const syncOutflowsWithLiveData = () => {
    updateState((prev) => ({
      ...prev,
      outflowsByPeriod: {
        ...prev.outflowsByPeriod,
        [periodKey]: {
          paidSalaries: autoCalculatedSalaries,
          sitesCustody: autoSitesCustody,
          prevMonthDebt: prev.outflowsByPeriod[periodKey]?.prevMonthDebt || 0,
        },
      },
    }));
  };

  const handleAddIncoming = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amountInput);
    if (!amt || amt <= 0) return;

    const finalDate =
      txDate ||
      `${selectedYear}-${String(MONTHS.indexOf(selectedMonth) + 1).padStart(
        2,
        '0'
      )}-01`;

    updateState((prev) => ({
      ...prev,
      incomingList: [
        ...prev.incomingList,
        {
          id: `tr-${Date.now()}`,
          period_key: periodKey,
          month: selectedMonth,
          year: selectedYear,
          tx_date: finalDate,
          amount: amt,
          payment_method: paymentMethod,
          reference_no: referenceNo.trim() || undefined,
          accountant_name: accountantName.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      ],
    }));

    setAmountInput('');
    setReferenceNo('');
    setNotes('');
  };

  const handleDeleteIncoming = (id: string) => {
    updateState((prev) => ({
      ...prev,
      incomingList: prev.incomingList.filter((item) => item.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      {/* العنوان واختيار الفترة */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            الخزنة: الوارد، الصادر، المرتبات، والعهد
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            ربط تلقائي بين حركات الوارد وصادر المرتبات وعُهد المواقع وسلف المكتب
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

      {/* بطاقات ملخص الخزينة */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>إجمالي الوارد ({selectedMonth})</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700">
            {formatMoney(incomingSummary.totalIncoming)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            نقدي: {formatMoney(incomingSummary.byMethod['نقدي'])} • بنكي/انستا/محفظة:{' '}
            {formatMoney(
              incomingSummary.byMethod['تحويل بنكي'] +
                incomingSummary.byMethod['انستا'] +
                incomingSummary.byMethod['محفظة']
            )}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>إجمالي الصادر ({selectedMonth})</span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700">
            {formatMoney(totalOutflow)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            مرتبات + عُهد مواقع + سلف مكتب + التزامات سابقة
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>صافي الخزينة</span>
            {netTreasury >= 0 ? (
              <Landmark className="w-4 h-4 text-blue-600" />
            ) : (
              <Wallet className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <p
            className={`text-2xl font-extrabold ${
              netTreasury >= 0 ? 'text-blue-700' : 'text-rose-600'
            }`}
          >
            {formatMoney(netTreasury)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {netTreasury >= 0
              ? 'فائض متاح في الخزينة'
              : 'عجز / زيادة صادر عن الوارد'}
          </p>
        </div>
      </div>

      {/* قسم الصادر التلقائي والقابل للمراجعة + قسم إضافة الوارد */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* بنود الصادر المرتبطة تلقائياً بالمرتبات والمواقع */}
        <div className="xl:col-span-5 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                بنود الصادر المرتبطة
              </h2>
              <p className="text-xs text-slate-500">
                مرتبطة تلقائياً بالعمالة والمواقع مع إمكانية التعديل اليدوي
              </p>
            </div>
            <button
              type="button"
              onClick={syncOutflowsWithLiveData}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 shrink-0"
              title="مزامنة المرتبات والعهد مع الحسابات الحالية"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>مزامنة</span>
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="font-bold text-slate-700">
                  المرتبات المصروفة / الصافية
                </label>
                <span className="text-slate-500">
                  المحسوبة تلقائياً: {formatMoney(autoCalculatedSalaries)}
                </span>
              </div>
              <input
                type="number"
                min={0}
                value={effectiveSalariesOutflow}
                onChange={(e) =>
                  updateOutflowField(
                    'paidSalaries',
                    Number(e.target.value) || 0
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="font-bold text-slate-700">
                  عُهد المواقع
                </label>
                <span className="text-slate-500">
                  المسجلة تلقائياً: {formatMoney(autoSitesCustody)}
                </span>
              </div>
              <input
                type="number"
                min={0}
                value={effectiveCustodyOutflow}
                onChange={(e) =>
                  updateOutflowField(
                    'sitesCustody',
                    Number(e.target.value) || 0
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">
                سلف المكتب المسجلة في الفترة:
              </span>
              <span className="font-extrabold text-slate-900">
                {formatMoney(autoOfficeLoans)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                مديونية / التزامات سابقة
              </label>
              <input
                type="number"
                min={0}
                value={prevMonthDebt}
                onChange={(e) =>
                  updateOutflowField(
                    'prevMonthDebt',
                    Number(e.target.value) || 0
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">
              إجمالي الصادر المحسوب:
            </span>
            <span className="text-lg font-extrabold text-rose-700">
              {formatMoney(totalOutflow)}
            </span>
          </div>
        </div>

        {/* إضافة حركة وارد وسجل الوارد */}
        <div className="xl:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-5">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">
              إضافة حركة وارد جديدة ({selectedMonth} {selectedYear})
            </h2>
            <p className="text-xs text-slate-500">
              سجّل الدفعات الواردة للخزينة حسب وسيلة الدفع والتاريخ
            </p>
          </div>

          <form
            onSubmit={handleAddIncoming}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                المبلغ
              </label>
              <input
                type="number"
                min={1}
                placeholder="مثال: 15000"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                وسيلة الدفع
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
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                رقم مرجعي (اختياري)
              </label>
              <input
                type="text"
                placeholder="مثال: BNK-102"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                المحاسب / المسؤول (اختياري)
              </label>
              <input
                type="text"
                placeholder="الاسم"
                value={accountantName}
                onChange={(e) => setAccountantName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ملاحظات (اختياري)
              </label>
              <input
                type="text"
                placeholder="بيان الدفعة"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة للوارد</span>
              </button>
            </div>
          </form>

          {/* جدول حركات الوارد */}
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-700">
              سجل حركات الوارد في {selectedMonth} {selectedYear} (
              {periodIncoming.length})
            </h3>

            {periodIncoming.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                لا توجد حركات وارد مسجلة في هذه الفترة.
              </p>
            ) : (
              <div className="space-y-2">
                {periodIncoming.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 font-bold text-slate-800">
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                          {item.payment_method}
                        </span>
                        <span>{item.tx_date}</span>
                        {item.reference_no && (
                          <span className="text-slate-500">
                            • #{item.reference_no}
                          </span>
                        )}
                        {item.accountant_name && (
                          <span className="text-slate-500">
                            • {item.accountant_name}
                          </span>
                        )}
                      </div>
                      {item.notes && (
                        <p className="text-slate-500">{item.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-extrabold text-emerald-700 text-sm">
                        +{formatMoney(item.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteIncoming(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        aria-label="حذف الحركة"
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
    </div>
  );
}