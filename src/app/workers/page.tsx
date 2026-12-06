'use client';

import React, { useMemo, useState } from 'react';
import {
  Users,
  CalendarCheck,
  Wallet,
  AlertTriangle,
  Plus,
  CheckCircle2,
  Clock,
  Trash2,
  Building2,
  Briefcase,
  Search,
  Layers,
  Receipt,
} from 'lucide-react';
import {
  useErpStore,
  SiteCode,
  AttendanceValue,
  WorkerRecord,
  WorkerMonthlyRecord,
  resolveWorkerMonthlyRecord,
} from '@/lib/store';
import { MONTHS, MonthName, toPeriodKey } from '@/lib/period';

const SITES: { code: SiteCode; label: string; pillClass: string }[] = [
  {
    code: 'rig102',
    label: 'rig102',
    pillClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    code: 'rig103',
    label: 'rig103',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    code: 'rig104',
    label: 'rig104',
    pillClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    code: 'office',
    label: 'office',
    pillClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
];

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

function formatPeriodLabel(periodKey: string): string {
  const [yearStr, monthStr] = periodKey.split('-');
  const mIdx = (Number(monthStr) || 1) - 1;
  const mName = MONTHS[mIdx] || monthStr;
  return `${mName} ${yearStr}`;
}

export default function WorkersPage() {
  const { state, updateState } = useErpStore();

  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(
    state.workers[0]?.id || 'w-1'
  );
  const [workerSearch, setWorkerSearch] = useState('');
  const [innerTab, setInnerTab] = useState<
    'attendance' | 'payroll' | 'loans'
  >('attendance');

  const [selectedDay, setSelectedDay] = useState<number>(1);

  // إضافة عامل جديد
  const [showAddWorker, setShowAddWorker] = useState(false);
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerDailyRate, setNewWorkerDailyRate] = useState('400');

  // إضافة سلفة
  const [loanType, setLoanType] = useState<'OFFICE_LOAN' | 'SITE_LOAN'>(
    'SITE_LOAN'
  );
  const [loanSite, setLoanSite] = useState<SiteCode>('rig102');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDate, setLoanDate] = useState('2026-08-05');
  const [loanNotes, setLoanNotes] = useState('');

  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  const activeWorker = useMemo(
    () =>
      state.workers.find((w) => w.id === selectedWorkerId) || state.workers[0],
    [state.workers, selectedWorkerId]
  );

  // دالة موحدة لحساب راتب ودين عامل في أي فترة
  const calculateWorkerForPeriod = (worker: WorkerRecord, pKey: string) => {
    const monthly = resolveWorkerMonthlyRecord(state, pKey, worker);
    const workerDays = state.attendanceByPeriod[pKey]?.[worker.id] || {};

    const counts: Record<SiteCode, number> = {
      rig102: 0,
      rig103: 0,
      rig104: 0,
      office: 0,
    };
    let totalDays = 0;

    for (let d = 1; d <= 31; d++) {
      const site = workerDays[d];
      if (site && counts[site] !== undefined) {
        counts[site] += 1;
        totalDays += 1;
      }
    }

    const wLoans = state.loans.filter(
      (l) => l.period_key === pKey && l.worker_id === worker.id
    );
    const officeLoans = wLoans
      .filter((l) => l.loan_type === 'OFFICE_LOAN')
      .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
    const siteLoans = wLoans
      .filter((l) => l.loan_type === 'SITE_LOAN')
      .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
    const totalLoans = officeLoans + siteLoans;

    const basePay = totalDays * monthly.daily_rate;
    const totalAdditions =
      monthly.bonus + monthly.eid_bonus + monthly.transport_allowance;
    const totalDeductions =
      totalLoans +
      monthly.insurance_installment +
      monthly.debt_installment +
      monthly.penalty;

    const netSalary = basePay + totalAdditions - totalDeductions;

    // إذا لم يكن هناك حضور ولا إضافات ولا سلف ولم يُفتح سجل للشهر بعد، يكون الدين 0
    const hasActivity =
      totalDays > 0 ||
      totalAdditions > 0 ||
      totalDeductions > 0 ||
      Boolean(state.workerMonthlyByPeriod?.[pKey]?.[worker.id]);

    const paidAmount = monthly.is_settled
      ? Math.max(netSalary, monthly.paid_amount)
      : Math.max(0, monthly.paid_amount);

    const remainingDebt =
      !hasActivity || monthly.is_settled
        ? 0
        : Math.max(0, netSalary - paidAmount);

    return {
      monthly,
      totalDays,
      counts,
      basePay,
      totalAdditions,
      totalDeductions,
      officeLoans,
      siteLoans,
      totalLoans,
      netSalary,
      paidAmount,
      remainingDebt,
      hasActivity,
    };
  };

  // جمع كافة الفترات (الشهور) المسجل بها نشاط في النظام لحساب الديون التراكمية
  const allActivePeriodKeys = useMemo(() => {
    const keys = new Set<string>([periodKey]);
    Object.keys(state.attendanceByPeriod || {}).forEach((k) => keys.add(k));
    Object.keys(state.workerMonthlyByPeriod || {}).forEach((k) => keys.add(k));
    state.loans.forEach((l) => {
      if (l.period_key) keys.add(l.period_key);
    });
    return Array.from(keys).sort();
  }, [
    periodKey,
    state.attendanceByPeriod,
    state.workerMonthlyByPeriod,
    state.loans,
  ]);

  // إجماليات الشهر الحالي وإجمالي الديون التراكمية من كافة الشهور
  const globalTotals = useMemo(() => {
    const siteDaysTotals: Record<SiteCode, number> = {
      rig102: 0,
      rig103: 0,
      rig104: 0,
      office: 0,
    };
    let currentMonthDays = 0;
    let currentMonthNetSalaries = 0;
    let currentMonthDebt = 0;
    let allMonthsCumulativeDebt = 0;

    const workerAllMonthsDebtMap: Record<
      string,
      {
        totalDebt: number;
        unsettledPeriods: {
          periodKey: string;
          label: string;
          netSalary: number;
          paidAmount: number;
          debt: number;
          days: number;
        }[];
      }
    > = {};

    state.workers.forEach((w) => {
      const currentCalc = calculateWorkerForPeriod(w, periodKey);
      currentMonthDays += currentCalc.totalDays;
      siteDaysTotals.rig102 += currentCalc.counts.rig102;
      siteDaysTotals.rig103 += currentCalc.counts.rig103;
      siteDaysTotals.rig104 += currentCalc.counts.rig104;
      siteDaysTotals.office += currentCalc.counts.office;
      currentMonthNetSalaries += currentCalc.netSalary;
      currentMonthDebt += currentCalc.remainingDebt;

      let workerCumulative = 0;
      const unsettledList: {
        periodKey: string;
        label: string;
        netSalary: number;
        paidAmount: number;
        debt: number;
        days: number;
      }[] = [];

      allActivePeriodKeys.forEach((pKey) => {
        const c = calculateWorkerForPeriod(w, pKey);
        if (c.remainingDebt > 0) {
          workerCumulative += c.remainingDebt;
          unsettledList.push({
            periodKey: pKey,
            label: formatPeriodLabel(pKey),
            netSalary: c.netSalary,
            paidAmount: c.paidAmount,
            debt: c.remainingDebt,
            days: c.totalDays,
          });
        }
      });

      allMonthsCumulativeDebt += workerCumulative;
      workerAllMonthsDebtMap[w.id] = {
        totalDebt: workerCumulative,
        unsettledPeriods: unsettledList,
      };
    });

    return {
      siteDaysTotals,
      currentMonthDays,
      currentMonthNetSalaries,
      currentMonthDebt,
      allMonthsCumulativeDebt,
      workerAllMonthsDebtMap,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, periodKey, allActivePeriodKeys]);

  // تحديث قيمة يوم حضور لعامل في الشهر المختار
  const setDayAttendance = (
    workerId: string,
    day: number,
    value: AttendanceValue
  ) => {
    updateState((prev) => {
      const existingPeriod = prev.attendanceByPeriod[periodKey] || {};
      const existingWorker = existingPeriod[workerId] || {};
      const nextWorker: Record<number, AttendanceValue> = { ...existingWorker };

      if (value === null) {
        delete nextWorker[day];
      } else {
        nextWorker[day] = value;
      }

      return {
        ...prev,
        attendanceByPeriod: {
          ...prev.attendanceByPeriod,
          [periodKey]: {
            ...existingPeriod,
            [workerId]: nextWorker,
          },
        },
      };
    });
  };

  // تحديث بيانات العامل الشهرية في الشهر المختار فقط
  const updateWorkerMonthlyField = <K extends keyof WorkerMonthlyRecord>(
    worker: WorkerRecord,
    field: K,
    value: WorkerMonthlyRecord[K],
    targetPeriodKey = periodKey
  ) => {
    updateState((prev) => {
      const currentRecord = resolveWorkerMonthlyRecord(
        prev,
        targetPeriodKey,
        worker
      );
      const nextRecord: WorkerMonthlyRecord = {
        ...currentRecord,
        [field]: value,
      };

      // تحديث اليومية الافتراضية للعامل أيضاً إذا تم تعديل اليومية
      const nextWorkers =
        field === 'daily_rate'
          ? prev.workers.map((w) =>
              w.id === worker.id
                ? { ...w, daily_rate: Number(value) || 0 }
                : w
            )
          : prev.workers;

      return {
        ...prev,
        workers: nextWorkers,
        workerMonthlyByPeriod: {
          ...prev.workerMonthlyByPeriod,
          [targetPeriodKey]: {
            ...(prev.workerMonthlyByPeriod?.[targetPeriodKey] || {}),
            [worker.id]: nextRecord,
          },
        },
      };
    });
  };

  // إضافة عامل جديد
  const handleAddWorker = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newWorkerName.trim();
    const rate = Number(newWorkerDailyRate);
    if (!trimmed || !rate || rate <= 0) return;

    const id = `w-${Date.now()}`;
    updateState((prev) => ({
      ...prev,
      workers: [...prev.workers, { id, name: trimmed, daily_rate: rate }],
    }));

    setNewWorkerName('');
    setShowAddWorker(false);
    setSelectedWorkerId(id);
  };

  // إضافة سلفة للعامل المختار في الشهر المختار
  const handleAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorker) return;
    const amount = Number(loanAmount);
    if (!amount || amount <= 0) return;

    const monthIndex = String(MONTHS.indexOf(selectedMonth) + 1).padStart(
      2,
      '0'
    );

    updateState((prev) => ({
      ...prev,
      loans: [
        ...prev.loans,
        {
          id: `l-${Date.now()}`,
          period_key: periodKey,
          worker_id: activeWorker.id,
          loan_type: loanType,
          site_code: loanType === 'SITE_LOAN' ? loanSite : undefined,
          amount,
          loan_date: loanDate || `${selectedYear}-${monthIndex}-01`,
          notes:
            loanNotes.trim() ||
            (loanType === 'SITE_LOAN'
              ? `سلفة موقع (${loanSite})`
              : 'سلفة مكتب'),
        },
      ],
    }));

    setLoanAmount('');
    setLoanNotes('');
  };

  const handleDeleteLoan = (loanId: string) => {
    updateState((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== loanId),
    }));
  };

  const filteredWorkers = useMemo(() => {
    const q = workerSearch.trim().toLowerCase();
    if (!q) return state.workers;
    return state.workers.filter((w) => w.name.toLowerCase().includes(q));
  }, [state.workers, workerSearch]);

  const activeWorkerDays = activeWorker
    ? state.attendanceByPeriod[periodKey]?.[activeWorker.id] || {}
    : {};
  const activeCalc = activeWorker
    ? calculateWorkerForPeriod(activeWorker, periodKey)
    : null;
  const activeCumulativeInfo = activeWorker
    ? globalTotals.workerAllMonthsDebtMap[activeWorker.id] || {
        totalDebt: 0,
        unsettledPeriods: [],
      }
    : { totalDebt: 0, unsettledPeriods: [] };

  const activeLoansList = activeWorker
    ? state.loans.filter(
        (l) => l.period_key === periodKey && l.worker_id === activeWorker.id
      )
    : [];

  return (
    <div className="space-y-6">
      {/* رأس الصفحة واختيار الشهر والسنة */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            إدارة العمالة والمرتبات الشهرية
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            سجل مستقل لكل شهر، توزيع الحضور على المواقع، السلف، والمستحقات المتراكمة عبر الشهور
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="الشهر"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value as MonthName)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-bold text-slate-800"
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
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-bold text-slate-800"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* بطاقات الملخص المريحة للعين */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
            <span>حضور {selectedMonth}</span>
            <CalendarCheck className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900">
            {globalTotals.currentMonthDays} يوم
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            102: {globalTotals.siteDaysTotals.rig102} • 103:{' '}
            {globalTotals.siteDaysTotals.rig103} • 104:{' '}
            {globalTotals.siteDaysTotals.rig104} • مكتب:{' '}
            {globalTotals.siteDaysTotals.office}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
            <span>صافي مرتبات {selectedMonth}</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900">
            {formatMoney(globalTotals.currentMonthNetSalaries)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            مستحقات الفترة الحالية بعد الإضافات والخصومات
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1">
            <span>غير المصفى في {selectedMonth}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-amber-700">
            {formatMoney(globalTotals.currentMonthDebt)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            متبقي مرتبات شهر {selectedMonth} فقط
          </p>
        </div>

        <div className="bg-rose-50/70 p-4 rounded-2xl border border-rose-200">
          <div className="flex items-center justify-between text-xs font-bold text-rose-800 mb-1">
            <span>إجمالي الديون من كافة الشهور</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700">
            {formatMoney(globalTotals.allMonthsCumulativeDebt)}
          </p>
          <p className="text-[11px] text-rose-700/80 mt-1">
            كل المرتبات غير المصفاة المتراكمة حتى الآن
          </p>
        </div>
      </div>

      {/* الهيكل الرئيسي: قائمة العمال يميناً + مساحة العمل المريحة يساراً */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* العمود الأيمن: قائمة العمال والبحث وإضافة عامل */}
        <div className="lg:col-span-4 bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900">
                قائمة العمالة ({state.workers.length})
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setShowAddWorker((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>عامل جديد</span>
            </button>
          </div>

          {showAddWorker && (
            <form
              onSubmit={handleAddWorker}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
            >
              <input
                type="text"
                placeholder="اسم العامل"
                value={newWorkerName}
                onChange={(e) => setNewWorkerName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  placeholder="اليومية"
                  value={newWorkerDailyRate}
                  onChange={(e) => setNewWorkerDailyRate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold shrink-0"
                >
                  حفظ
                </button>
              </div>
            </form>
          )}

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
            <input
              type="text"
              placeholder="بحث باسم العامل..."
              value={workerSearch}
              onChange={(e) => setWorkerSearch(e.target.value)}
              className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
            />
          </div>

          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pl-1">
            {filteredWorkers.map((w) => {
              const isSelected = activeWorker?.id === w.id;
              const calc = calculateWorkerForPeriod(w, periodKey);
              const cumDebt =
                globalTotals.workerAllMonthsDebtMap[w.id]?.totalDebt || 0;

              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedWorkerId(w.id)}
                  className={`w-full text-right p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{w.name}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        isSelected ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {calc.totalDays} يوم في {selectedMonth} • يومية{' '}
                      {calc.monthly.daily_rate}
                    </div>
                  </div>

                  <div className="text-left shrink-0 space-y-1">
                    {cumDebt > 0 ? (
                      <span
                        className={`block text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                          isSelected
                            ? 'bg-rose-500 text-white'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        دين تراكمي: {Math.round(cumDebt).toLocaleString('en-US')}
                      </span>
                    ) : (
                      <span
                        className={`block text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                          isSelected
                            ? 'bg-blue-500 text-white'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        خالص
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* العمود الأيسر: بطاقة العامل المختار والتبويبات الداخلية المنظمة */}
        {activeWorker && activeCalc && (
          <div className="lg:col-span-8 space-y-5">
            {/* بطاقة ملخص العامل المختار */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-extrabold text-slate-900">
                      {activeWorker.name}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                      {selectedMonth} {selectedYear}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    صافي {selectedMonth}:{' '}
                    <strong className="text-slate-900">
                      {formatMoney(activeCalc.netSalary)}
                    </strong>{' '}
                    • المتبقي عن {selectedMonth}:{' '}
                    <strong
                      className={
                        activeCalc.remainingDebt > 0
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }
                    >
                      {formatMoney(activeCalc.remainingDebt)}
                    </strong>
                  </p>
                </div>

                {/* إجمالي الدين المتراكم للعامل عبر جميع الشهور */}
                <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-right">
                  <div className="text-[11px] font-bold text-rose-800">
                    إجمالي مستحقات {activeWorker.name} من كافة الشهور
                  </div>
                  <div className="text-lg font-extrabold text-rose-700">
                    {formatMoney(activeCumulativeInfo.totalDebt)}
                  </div>
                </div>
              </div>

              {/* شريط التنقل الداخلي المريح للعين */}
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setInnerTab('attendance')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                    innerTab === 'attendance'
                      ? 'bg-white text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>الحضور والمواقع</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInnerTab('payroll')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                    innerTab === 'payroll'
                      ? 'bg-white text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Receipt className="w-4 h-4" />
                  <span>المرتب والمخالصة</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInnerTab('loans')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                    innerTab === 'loans'
                      ? 'bg-white text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>السلف ({activeLoansList.length})</span>
                </button>
              </div>
            </div>

            {/* التبويب الداخلي 1: الحضور اليومي وتوزيع الأيام على المواقع */}
            {innerTab === 'attendance' && (
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {SITES.map((s) => (
                    <div
                      key={s.code}
                      className={`p-3 rounded-xl border ${s.pillClass}`}
                    >
                      <div className="text-xs font-bold">{s.label}</div>
                      <div className="text-lg font-extrabold mt-0.5">
                        {activeCalc.counts[s.code]} يوم
                      </div>
                    </div>
                  ))}
                </div>

                {/* تسجيل سريع ليوم محدد */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      تسجيل سريع ليوم محدد:
                    </span>
                    <select
                      aria-label="اختر اليوم"
                      value={selectedDay}
                      onChange={(e) => setSelectedDay(Number(e.target.value))}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                    >
                      {DAYS.map((d) => (
                        <option key={d} value={d}>
                          يوم {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {SITES.map((s) => (
                      <button
                        key={s.code}
                        type="button"
                        onClick={() =>
                          setDayAttendance(activeWorker.id, selectedDay, s.code)
                        }
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                          activeWorkerDays[selectedDay] === s.code
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setDayAttendance(activeWorker.id, selectedDay, null)
                      }
                      className="px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      غياب / مسح
                    </button>
                  </div>
                </div>

                {/* جدول أيام الشهر (1 إلى 31) */}
                <div>
                  <h3 className="text-xs font-bold text-slate-700 mb-2.5">
                    جدول الحضور اليومي لشهر {selectedMonth} {selectedYear}
                  </h3>
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                    {DAYS.map((day) => {
                      const val = activeWorkerDays[day] || '';
                      return (
                        <div
                          key={day}
                          className="p-2 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col gap-1"
                        >
                          <span className="text-[11px] font-bold text-slate-600 text-center">
                            {day}
                          </span>
                          <select
                            aria-label={`حضور يوم ${day}`}
                            value={val}
                            onChange={(e) => {
                              const v = e.target.value;
                              setDayAttendance(
                                activeWorker.id,
                                day,
                                v ? (v as SiteCode) : null
                              );
                            }}
                            className={`w-full px-1 py-1 rounded-lg border text-[11px] font-bold ${
                              val
                                ? 'bg-white border-blue-300 text-blue-900'
                                : 'bg-white border-slate-200 text-slate-400'
                            }`}
                          >
                            <option value="">—</option>
                            <option value="rig102">rig102</option>
                            <option value="rig103">rig103</option>
                            <option value="rig104">rig104</option>
                            <option value="office">office</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* التبويب الداخلي 2: الحساب الشهري، المخالصة، وكشف الديون المتراكمة */}
            {innerTab === 'payroll' && (
              <div className="space-y-5">
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                  <h3 className="text-base font-bold text-slate-900">
                    بنود مرتب {selectedMonth} {selectedYear}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        اليومية (يدوي)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={activeCalc.monthly.daily_rate}
                        onChange={(e) =>
                          updateWorkerMonthlyField(
                            activeWorker,
                            'daily_rate',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        مكافأة (+)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={activeCalc.monthly.bonus}
                        onChange={(e) =>
                          updateWorkerMonthlyField(
                            activeWorker,
                            'bonus',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        عيدية (+)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={activeCalc.monthly.eid_bonus}
                        onChange={(e) =>
                          updateWorkerMonthlyField(
                            activeWorker,
                            'eid_bonus',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        مواصلات (+)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={activeCalc.monthly.transport_allowance}
                        onChange={(e) =>
                          updateWorkerMonthlyField(
                            activeWorker,
                            'transport_allowance',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        قسط تأميني (-)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={activeCalc.monthly.insurance_installment}
                        onChange={(e) =>
                          updateWorkerMonthlyField(
                            activeWorker,
                            'insurance_installment',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        قسط ديون (-)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={activeCalc.monthly.debt_installment}
                        onChange={(e) =>
                          updateWorkerMonthlyField(
                            activeWorker,
                            'debt_installment',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        جزاءات / خصومات أخرى (-)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={activeCalc.monthly.penalty}
                        onChange={(e) =>
                          updateWorkerMonthlyField(
                            activeWorker,
                            'penalty',
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                    </div>
                  </div>

                  {/* ملخص معادلة المرتب */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs sm:text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        أجر الأيام ({activeCalc.totalDays} ×{' '}
                        {activeCalc.monthly.daily_rate}):
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatMoney(activeCalc.basePay)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        الإضافات (مكافأة + عيدية + مواصلات):
                      </span>
                      <span className="font-bold text-emerald-700">
                        +{formatMoney(activeCalc.totalAdditions)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        السلف (مكتب: {formatMoney(activeCalc.officeLoans)} •
                        موقع: {formatMoney(activeCalc.siteLoans)}):
                      </span>
                      <span className="font-bold text-rose-700">
                        -{formatMoney(activeCalc.totalLoans)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        أقساط التأمين والديون والجزاءات:
                      </span>
                      <span className="font-bold text-rose-700">
                        -
                        {formatMoney(
                          activeCalc.monthly.insurance_installment +
                            activeCalc.monthly.debt_installment +
                            activeCalc.monthly.penalty
                        )}
                      </span>
                    </div>
                    <div className="pt-2.5 border-t border-slate-200 flex justify-between items-center">
                      <span className="font-bold text-slate-900">
                        صافي مرتب {selectedMonth}:
                      </span>
                      <span className="text-lg font-extrabold text-blue-700">
                        {formatMoney(activeCalc.netSalary)}
                      </span>
                    </div>
                  </div>

                  {/* المخالصة للشهر المختار */}
                  <div className="p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          مخالصة شهر {selectedMonth} {selectedYear}
                        </div>
                        <div className="text-xs text-slate-500">
                          فعّل التصفية عند تسليم كامل مستحقات الشهر، أو سجّل الدفعة المصروفة
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updateWorkerMonthlyField(
                            activeWorker,
                            'is_settled',
                            !activeCalc.monthly.is_settled
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border ${
                          activeCalc.monthly.is_settled
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {activeCalc.monthly.is_settled ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>تمت التصفية</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4" />
                            <span>لم تتم التصفية</span>
                          </>
                        )}
                      </button>
                    </div>

                    {!activeCalc.monthly.is_settled && (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          المبلغ المصروف فعلياً من مرتب {selectedMonth}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={activeCalc.monthly.paid_amount}
                          onChange={(e) =>
                            updateWorkerMonthlyField(
                              activeWorker,
                              'paid_amount',
                              Number(e.target.value) || 0
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs sm:text-sm">
                      <span className="font-bold text-slate-700">
                        المتبقي للعامل عن {selectedMonth}:
                      </span>
                      <span
                        className={`font-extrabold ${
                          activeCalc.remainingDebt > 0
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {formatMoney(activeCalc.remainingDebt)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* كشف الشهور غير المصفاة المتراكمة للعامل */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        كشف المستحقات المتراكمة لـ {activeWorker.name} (كافة الشهور)
                      </h3>
                      <p className="text-xs text-slate-500">
                        يوضح كل شهر لم يُصفَّ بالكامل والمبلغ المتبقي فيه
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-rose-700">
                      الإجمالي: {formatMoney(activeCumulativeInfo.totalDebt)}
                    </span>
                  </div>

                  {activeCumulativeInfo.unsettledPeriods.length === 0 ? (
                    <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 font-bold">
                      لا توجد أي مستحقات متأخرة لهذا العامل عبر جميع الشهور.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeCumulativeInfo.unsettledPeriods.map((item) => (
                        <div
                          key={item.periodKey}
                          className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                        >
                          <div>
                            <span className="font-bold text-slate-900">
                              {item.label}
                            </span>
                            <span className="text-slate-500 mr-2">
                              ({item.days} يوم • صافي:{' '}
                              {formatMoney(item.netSalary)} • مصروف:{' '}
                              {formatMoney(item.paidAmount)})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-rose-700">
                              متبقي: {formatMoney(item.debt)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateWorkerMonthlyField(
                                  activeWorker,
                                  'is_settled',
                                  true,
                                  item.periodKey
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            >
                              تصفية الشهر
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* التبويب الداخلي 3: السلف (مكتب وموقع) */}
            {innerTab === 'loans' && (
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    سلف {activeWorker.name} في {selectedMonth} {selectedYear}
                  </h3>
                  <p className="text-xs text-slate-500">
                    سلف الموقع تُخصم من العامل وتُرحّل تلقائياً لعهدة الموقع
                  </p>
                </div>

                <form
                  onSubmit={handleAddLoan}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      نوع السلفة
                    </label>
                    <select
                      value={loanType}
                      onChange={(e) =>
                        setLoanType(
                          e.target.value as 'OFFICE_LOAN' | 'SITE_LOAN'
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                    >
                      <option value="SITE_LOAN">سلفة من الموقع</option>
                      <option value="OFFICE_LOAN">سلفة من المكتب</option>
                    </select>
                  </div>

                  {loanType === 'SITE_LOAN' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        الموقع
                      </label>
                      <select
                        value={loanSite}
                        onChange={(e) => setLoanSite(e.target.value as SiteCode)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                      >
                        {SITES.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      المبلغ
                    </label>
                    <input
                      type="number"
                      min={1}
                      placeholder="مثال: 500"
                      value={loanAmount}
                      onChange={(e) => setLoanAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      التاريخ
                    </label>
                    <input
                      type="date"
                      value={loanDate}
                      onChange={(e) => setLoanDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ملاحظات
                    </label>
                    <input
                      type="text"
                      placeholder="بيان السلفة"
                      value={loanNotes}
                      onChange={(e) => setLoanNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
                    >
                      <Plus className="w-4 h-4" />
                      <span>تسجيل السلفة</span>
                    </button>
                  </div>
                </form>

                {activeLoansList.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    لا توجد سلف مسجلة لهذا العامل في {selectedMonth}{' '}
                    {selectedYear}.
                  </p>
                ) : (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    {activeLoansList.map((loan) => (
                      <div
                        key={loan.id}
                        className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            {loan.loan_type === 'SITE_LOAN' ? (
                              <Building2 className="w-3.5 h-3.5 text-amber-600" />
                            ) : (
                              <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                            )}
                            <span>
                              {loan.loan_type === 'SITE_LOAN'
                                ? `سلفة موقع (${loan.site_code || '—'})`
                                : 'سلفة مكتب'}
                            </span>
                            <span className="text-slate-400">
                              • {loan.loan_date}
                            </span>
                          </div>
                          {loan.notes && (
                            <p className="text-slate-500 mt-0.5">{loan.notes}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-extrabold text-rose-700">
                            {formatMoney(loan.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteLoan(loan.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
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
            )}
          </div>
        )}
      </div>
    </div>
  );
}