'use client';

import React, { useMemo, useState } from 'react';
import {
  Landmark,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Search,
  CreditCard,
  Hash,
  UserCheck,
  Calendar,
} from 'lucide-react';
import {
  MONTHS,
  MonthName,
  getAvailableYears,
  toPeriodKey,
} from '@/lib/period';

type PaymentMethod = 'نقدي' | 'تحويل بنكي' | 'انستا' | 'محفظة';

interface TreasuryIncomingRecord {
  id: string;
  period_key: string; // مثال: "2026-08"
  month: MonthName;
  year: number;
  tx_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_no?: string;
  accountant_name?: string;
  notes?: string;
}

interface PeriodOutflowSummary {
  paidSalaries: number;   // اللي قبض مرتبات (خالص)
  sitesCustody: number;   // عهدة المواقع
  prevMonthDebt: number;  // ديون مرتبات الشهر السابق تخصم من هذا الشهر
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'نقدي',
  'تحويل بنكي',
  'انستا',
  'محفظة',
];

const INITIAL_INCOMING: TreasuryIncomingRecord[] = [
  {
    id: 'tr-1',
    period_key: '2026-08',
    month: 'اغسطس',
    year: 2026,
    tx_date: '2026-08-01',
    amount: 23000,
    payment_method: 'نقدي',
    reference_no: 'REF-801',
    accountant_name: 'محمد محي',
    notes: 'دفعة بداية الشهر',
  },
  {
    id: 'tr-2',
    period_key: '2026-08',
    month: 'اغسطس',
    year: 2026,
    tx_date: '2026-08-02',
    amount: 12000,
    payment_method: 'تحويل بنكي',
    reference_no: 'BNK-4410',
    accountant_name: 'محمد محي',
    notes: 'تحويل عهد ومرتبات',
  },
  {
    id: 'tr-3',
    period_key: '2026-08',
    month: 'اغسطس',
    year: 2026,
    tx_date: '2026-08-03',
    amount: 3000,
    payment_method: 'انستا',
    reference_no: 'INSTA-902',
    accountant_name: 'محمد محي',
  },
  {
    id: 'tr-4',
    period_key: '2026-08',
    month: 'اغسطس',
    year: 2026,
    tx_date: '2026-08-04',
    amount: 7750,
    payment_method: 'نقدي',
    accountant_name: 'محمد محي',
  },
  {
    id: 'tr-5',
    period_key: '2026-08',
    month: 'اغسطس',
    year: 2026,
    tx_date: '2026-08-05',
    amount: 10730,
    payment_method: 'محفظة',
    reference_no: 'WLT-118',
    accountant_name: 'محمد محي',
  },
  {
    id: 'tr-6',
    period_key: '2026-08',
    month: 'اغسطس',
    year: 2026,
    tx_date: '2026-08-06',
    amount: 2000,
    payment_method: 'نقدي',
    accountant_name: 'محمد محي',
  },
];

const INITIAL_OUTFLOWS_BY_PERIOD: Record<string, PeriodOutflowSummary> = {
  '2026-08': { paidSalaries: 89875, sitesCustody: 34000, prevMonthDebt: 0 },
  '2026-09': { paidSalaries: 42550, sitesCustody: 0, prevMonthDebt: 0 },
  '2026-10': { paidSalaries: 43930, sitesCustody: 0, prevMonthDebt: 0 },
};

const EMPTY_OUTFLOW: PeriodOutflowSummary = {
  paidSalaries: 0,
  sitesCustody: 0,
  prevMonthDebt: 0,
};

export default function TreasuryPage() {
  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);

  const [incomingList, setIncomingList] =
    useState<TreasuryIncomingRecord[]>(INITIAL_INCOMING);
  const [outflowsByPeriod, setOutflowsByPeriod] = useState<
    Record<string, PeriodOutflowSummary>
  >(INITIAL_OUTFLOWS_BY_PERIOD);

  const [paymentFilter, setPaymentFilter] = useState<'ALL' | PaymentMethod>(
    'ALL'
  );
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');

  // نافذة إضافة وارد جديد للخزينة (قيمة تاريخ ثابتة مبدئية لتجنب Hydration mismatch)
  const [showAddModal, setShowAddModal] = useState(false);
  const [amount, setAmount] = useState<number>(0);
  const [txDate, setTxDate] = useState<string>('2026-08-01');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('نقدي');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [accountantName, setAccountantName] = useState<string>('محمد محي');
  const [notes, setNotes] = useState<string>('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const years = useMemo(() => getAvailableYears(selectedYear), [selectedYear]);
  const activePeriodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  // ملخص الفترة المختارة (شهر + سنة)
  const currentPeriodSummary = useMemo(() => {
    const periodIncoming = incomingList
      .filter((item) => item.period_key === activePeriodKey)
      .reduce((sum, item) => sum + item.amount, 0);

    const outflow = outflowsByPeriod[activePeriodKey] || EMPTY_OUTFLOW;

    const totalOut =
      outflow.paidSalaries + outflow.sitesCustody + outflow.prevMonthDebt;
    const remaining = periodIncoming - totalOut;

    return {
      periodIncoming,
      paidSalaries: outflow.paidSalaries,
      sitesCustody: outflow.sitesCustody,
      prevMonthDebt: outflow.prevMonthDebt,
      totalOut,
      remaining,
    };
  }, [incomingList, outflowsByPeriod, activePeriodKey]);

  // الجدول السنوي الكامل (يناير إلى ديسمبر) للسنة المختارة
  const annualTable = useMemo(() => {
    return MONTHS.map((m) => {
      const key = toPeriodKey(m, selectedYear);
      const inc = incomingList
        .filter((item) => item.period_key === key)
        .reduce((sum, item) => sum + item.amount, 0);
      const outObj = outflowsByPeriod[key] || EMPTY_OUTFLOW;
      const outTotal =
        outObj.paidSalaries + outObj.sitesCustody + outObj.prevMonthDebt;
      const rem = inc - outTotal;

      return {
        month: m,
        incoming: inc,
        paidSalaries: outObj.paidSalaries,
        sitesCustody: outObj.sitesCustody,
        prevMonthDebt: outObj.prevMonthDebt,
        outTotal,
        remaining: rem,
      };
    });
  }, [incomingList, outflowsByPeriod, selectedYear]);

  const annualTotals = useMemo(() => {
    return annualTable.reduce(
      (acc, row) => ({
        incoming: acc.incoming + row.incoming,
        paidSalaries: acc.paidSalaries + row.paidSalaries,
        sitesCustody: acc.sitesCustody + row.sitesCustody,
        prevMonthDebt: acc.prevMonthDebt + row.prevMonthDebt,
        outTotal: acc.outTotal + row.outTotal,
        remaining: acc.remaining + row.remaining,
      }),
      {
        incoming: 0,
        paidSalaries: 0,
        sitesCustody: 0,
        prevMonthDebt: 0,
        outTotal: 0,
        remaining: 0,
      }
    );
  }, [annualTable]);

  // حركات الوارد المفلترة للفترة المختارة
  const filteredIncoming = useMemo(() => {
    return incomingList.filter((item) => {
      if (item.period_key !== activePeriodKey) return false;
      if (paymentFilter !== 'ALL' && item.payment_method !== paymentFilter)
        return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        (item.reference_no || '').toLowerCase().includes(q) ||
        (item.accountant_name || '').toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q)
      );
    });
  }, [incomingList, activePeriodKey, paymentFilter, search]);

  const openIncomingModal = () => {
    setAmount(0);
    setReferenceNo('');
    setNotes('');
    setTxDate(new Date().toISOString().slice(0, 10));
    setShowAddModal(true);
  };

  const handleSaveIncoming = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = Number(amount);
    if (!numericVal || numericVal <= 0) return;

    const parts = txDate.split('-');
    const parsedYear = Number(parts[0]) || selectedYear;
    const parsedMonthIdx = (Number(parts[1]) || 1) - 1;
    const derivedMonth: MonthName =
      MONTHS[parsedMonthIdx] || selectedMonth;
    const derivedKey = toPeriodKey(derivedMonth, parsedYear);

    const record: TreasuryIncomingRecord = {
      id: `tr-${Date.now()}`,
      period_key: derivedKey,
      month: derivedMonth,
      year: parsedYear,
      tx_date: txDate,
      amount: numericVal,
      payment_method: paymentMethod,
      reference_no: referenceNo.trim() || undefined,
      accountant_name: accountantName.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    setIncomingList((prev) => [record, ...prev]);
    setSelectedMonth(derivedMonth);
    setSelectedYear(parsedYear);
    setAmount(0);
    setReferenceNo('');
    setNotes('');
    setShowAddModal(false);
    notify(
      `تم إضافة وارد بقيمة ${numericVal.toLocaleString()} ج.م إلى ${derivedMonth} ${parsedYear}.`
    );
  };

  const handlePrevDebtChange = (val: number) => {
    const clean = Math.max(0, Number(val) || 0);
    setOutflowsByPeriod((prev) => ({
      ...prev,
      [activePeriodKey]: {
        ...(prev[activePeriodKey] || EMPTY_OUTFLOW),
        prevMonthDebt: clean,
      },
    }));
  };

  return (
    <div className="space-y-6">
      {/* العنوان وأزرار التحكم */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            الخزينة الرئيسية (الفلوس)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            متابعة مستمرة لجميع الشهور والسنوات — الوارد، المرتبات، عُهد المواقع، ديون الشهر السابق، والباقي
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* اختيار الشهر والسنة */}
          <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200">
            <Calendar className="w-4 h-4 text-blue-600" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value as MonthName)}
              className="bg-transparent text-sm font-semibold text-slate-700 focus:outline-none"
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
              className="bg-transparent text-sm font-semibold text-slate-700 focus:outline-none"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={openIncomingModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل وارد للخزينة</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* بطاقات ملخص الفترة المختارة */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              الوارد من الفلوس ({selectedMonth} {selectedYear})
            </span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-2">
            {currentPeriodSummary.periodIncoming.toLocaleString()} ج.م
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              الصادر من الفلوس ({selectedMonth} {selectedYear})
            </span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-700 mt-2">
            {currentPeriodSummary.totalOut.toLocaleString()} ج.م
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            مرتبات: {currentPeriodSummary.paidSalaries.toLocaleString()} • عُهد:{' '}
            {currentPeriodSummary.sitesCustody.toLocaleString()}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              الباقي ({selectedMonth} {selectedYear})
            </span>
            <Wallet className="w-4 h-4 text-blue-600" />
          </div>
          <p
            className={`text-2xl font-bold mt-2 ${
              currentPeriodSummary.remaining >= 0
                ? 'text-emerald-600'
                : 'text-rose-600'
            }`}
          >
            {currentPeriodSummary.remaining.toLocaleString()} ج.م
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ديون مرتبات الشهر السابق</span>
            <Landmark className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={currentPeriodSummary.prevMonthDebt}
              onChange={(e) => handlePrevDebtChange(Number(e.target.value))}
              className="w-full px-2.5 py-1 text-base font-bold border border-slate-300 rounded-lg"
            />
            <span className="text-xs font-semibold text-slate-500">ج.م</span>
          </div>
        </div>
      </div>

      {/* سجل الوارد للفترة المختارة */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h3 className="font-bold text-slate-800">
            سجل الوارد إلى الخزينة — {selectedMonth} {selectedYear}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(e.target.value as 'ALL' | PaymentMethod)
              }
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white text-slate-700"
            >
              <option value="ALL">كل طرق الدفع</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="رقم مرجعي، محاسب، ملاحظات..."
                className="w-full pr-9 pl-3 py-1.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-bold">التاريخ</th>
                <th className="py-3 px-4 font-bold">المبلغ</th>
                <th className="py-3 px-4 font-bold">طريقة الدفع</th>
                <th className="py-3 px-4 font-bold">الرقم المرجعي</th>
                <th className="py-3 px-4 font-bold">اسم المحاسب</th>
                <th className="py-3 px-4 font-bold">ملاحظات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredIncoming.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    لا توجد حركات وارد مسجلة في {selectedMonth} {selectedYear} حسب الفلاتر الحالية.
                  </td>
                </tr>
              ) : (
                filteredIncoming.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-600">{rec.tx_date}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">
                      {rec.amount.toLocaleString()} ج.م
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
                        <CreditCard className="w-3 h-3 text-slate-500" />
                        {rec.payment_method}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {rec.reference_no ? (
                        <span className="inline-flex items-center gap-1 font-mono text-xs">
                          <Hash className="w-3 h-3 text-slate-400" />
                          {rec.reference_no}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {rec.accountant_name ? (
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                          {rec.accountant_name}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {rec.notes || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* الجدول السنوي المجمع للسنة المختارة (يناير إلى ديسمبر) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-800">
            الملخص السنوي للخزينة لعام {selectedYear} (من يناير إلى ديسمبر)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-center">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 text-right font-bold">البند</th>
                {MONTHS.map((m) => (
                  <th key={m} className="py-3 px-2.5 font-bold">
                    {m}
                  </th>
                ))}
                <th className="py-3 px-3 font-bold bg-slate-100 text-slate-900">
                  الإجمالي
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2.5 px-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                  الوارد من الفلوس
                </td>
                {annualTable.map((r) => (
                  <td key={r.month} className="py-2.5 px-2 font-semibold">
                    {r.incoming.toLocaleString()}
                  </td>
                ))}
                <td className="py-2.5 px-3 font-extrabold text-emerald-700 bg-slate-50">
                  {annualTotals.incoming.toLocaleString()}
                </td>
              </tr>

              <tr>
                <td className="py-2.5 px-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                  اللي قبض مرتبات
                </td>
                {annualTable.map((r) => (
                  <td key={r.month} className="py-2.5 px-2 text-slate-600">
                    {r.paidSalaries.toLocaleString()}
                  </td>
                ))}
                <td className="py-2.5 px-3 font-bold text-slate-800 bg-slate-50">
                  {annualTotals.paidSalaries.toLocaleString()}
                </td>
              </tr>

              <tr>
                <td className="py-2.5 px-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                  عُهدة المواقع
                </td>
                {annualTable.map((r) => (
                  <td key={r.month} className="py-2.5 px-2 text-slate-600">
                    {r.sitesCustody.toLocaleString()}
                  </td>
                ))}
                <td className="py-2.5 px-3 font-bold text-slate-800 bg-slate-50">
                  {annualTotals.sitesCustody.toLocaleString()}
                </td>
              </tr>

              <tr>
                <td className="py-2.5 px-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                  ديون الشهر السابق
                </td>
                {annualTable.map((r) => (
                  <td key={r.month} className="py-2.5 px-2 text-slate-600">
                    {r.prevMonthDebt.toLocaleString()}
                  </td>
                ))}
                <td className="py-2.5 px-3 font-bold text-slate-800 bg-slate-50">
                  {annualTotals.prevMonthDebt.toLocaleString()}
                </td>
              </tr>

              <tr className="bg-rose-50/40">
                <td className="py-2.5 px-3 text-right font-bold text-rose-700 whitespace-nowrap">
                  الصادر من الفلوس
                </td>
                {annualTable.map((r) => (
                  <td
                    key={r.month}
                    className="py-2.5 px-2 font-bold text-rose-700"
                  >
                    {r.outTotal.toLocaleString()}
                  </td>
                ))}
                <td className="py-2.5 px-3 font-extrabold text-rose-700 bg-rose-50">
                  {annualTotals.outTotal.toLocaleString()}
                </td>
              </tr>

              <tr className="bg-slate-50">
                <td className="py-3 px-3 text-right font-extrabold text-slate-900 whitespace-nowrap">
                  الباقي
                </td>
                {annualTable.map((r) => (
                  <td
                    key={r.month}
                    className={`py-3 px-2 font-extrabold ${
                      r.remaining >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {r.remaining.toLocaleString()}
                  </td>
                ))}
                <td
                  className={`py-3 px-3 font-extrabold bg-slate-100 ${
                    annualTotals.remaining >= 0
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  {annualTotals.remaining.toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* نافذة تسجيل وارد جديد للخزينة */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveIncoming}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-800">
              تسجيل وارد جديد للخزينة
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  المبلغ (ج.م)
                </label>
                <input
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  التاريخ
                </label>
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  طريقة الدفع
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  الرقم المرجعي
                </label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="اختياري..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                اسم المحاسب
              </label>
              <input
                type="text"
                value={accountantName}
                onChange={(e) => setAccountantName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ملاحظات
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="اختياري..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700"
              >
                حفظ الوارد
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}