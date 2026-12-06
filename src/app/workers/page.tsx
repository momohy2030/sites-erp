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
} from 'lucide-react';
import {
  useErpStore,
  SiteCode,
  AttendanceValue,
  WorkerRecord,
} from '@/lib/store';
import { MONTHS, MonthName, toPeriodKey } from '@/lib/period';

const SITES: { code: SiteCode; label: string; badgeClass: string }[] = [
  { code: 'rig102', label: 'rig102', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200' },
  { code: 'rig103', label: 'rig103', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { code: 'rig104', label: 'rig104', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
  { code: 'office', label: 'office', badgeClass: 'bg-purple-100 text-purple-800 border-purple-200' },
];

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

export default function WorkersPage() {
  const { state, updateState } = useErpStore();

  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(
    state.workers[0]?.id || 'w-1'
  );
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [quickSite, setQuickSite] = useState<AttendanceValue>('rig102');

  // إضافة عامل جديد
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerDailyRate, setNewWorkerDailyRate] = useState('400');

  // تسجيل سلفة جديدة (مكتب أو موقع)
  const [loanWorkerId, setLoanWorkerId] = useState<string>(
    state.workers[0]?.id || 'w-1'
  );
  const [loanType, setLoanType] = useState<'OFFICE_LOAN' | 'SITE_LOAN'>('SITE_LOAN');
  const [loanSite, setLoanSite] = useState<SiteCode>('rig102');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDate, setLoanDate] = useState('2026-08-05');
  const [loanNotes, setLoanNotes] = useState('');

  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  const periodAttendance = useMemo(
    () => state.attendanceByPeriod[periodKey] || {},
    [state.attendanceByPeriod, periodKey]
  );

  const periodLoans = useMemo(
    () => state.loans.filter((l) => l.period_key === periodKey),
    [state.loans, periodKey]
  );

  const activeWorker = useMemo(
    () =>
      state.workers.find((w) => w.id === selectedWorkerId) || state.workers[0],
    [state.workers, selectedWorkerId]
  );

  // حساب أيام حضور العامل في كل موقع وإجمالي الأيام
  const getWorkerSiteBreakdown = (workerId: string) => {
    const workerDays = periodAttendance[workerId] || {};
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

    return { totalDays, counts };
  };

  // حساب سلف العامل (سلف مكتب + سلف موقع)
  const getWorkerLoansSummary = (workerId: string) => {
    const wLoans = periodLoans.filter((l) => l.worker_id === workerId);
    const officeLoans = wLoans
      .filter((l) => l.loan_type === 'OFFICE_LOAN')
      .reduce((acc, item) => acc + item.amount, 0);
    const siteLoans = wLoans
      .filter((l) => l.loan_type === 'SITE_LOAN')
      .reduce((acc, item) => acc + item.amount, 0);

    return {
      officeLoans,
      siteLoans,
      totalLoans: officeLoans + siteLoans,
      items: wLoans,
    };
  };

  // حساب تفاصيل راتب ومخالصة العامل
  const calculateWorkerPayroll = (worker: WorkerRecord) => {
    const { totalDays, counts } = getWorkerSiteBreakdown(worker.id);
    const { officeLoans, siteLoans, totalLoans } = getWorkerLoansSummary(worker.id);

    const basePay = totalDays * (Number(worker.daily_rate) || 0);
    const bonus = Number(worker.bonus) || 0;
    const eidBonus = Number(worker.eid_bonus) || 0;
    const transport = Number(worker.transport_allowance) || 0;

    const insurance = Number(worker.insurance_installment) || 0;
    const debtInstallment = Number(worker.debt_installment) || 0;
    const penalty = Number(worker.penalty) || 0;

    const totalAdditions = bonus + eidBonus + transport;
    const totalDeductions = totalLoans + insurance + debtInstallment + penalty;
    const netSalary = basePay + totalAdditions - totalDeductions;

    // المخالصة وديون الشركة للمرتبات
    const paidAmount = worker.is_settled
      ? Math.max(netSalary, Number(worker.paid_amount) || 0)
      : Math.max(0, Number(worker.paid_amount) || 0);

    const companyDebt = worker.is_settled
      ? 0
      : Math.max(0, netSalary - paidAmount);

    return {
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
      companyDebt,
    };
  };

  // إجماليات الفترة لكل العمال
  const periodTotals = useMemo(() => {
    const siteDaysTotals: Record<SiteCode, number> = {
      rig102: 0,
      rig103: 0,
      rig104: 0,
      office: 0,
    };
    let totalDaysAll = 0;
    let totalNetSalaries = 0;
    let totalCompanyDebt = 0;
    let totalSiteLoans = 0;
    let totalOfficeLoans = 0;

    state.workers.forEach((w) => {
      const calc = calculateWorkerPayroll(w);
      totalDaysAll += calc.totalDays;
      siteDaysTotals.rig102 += calc.counts.rig102;
      siteDaysTotals.rig103 += calc.counts.rig103;
      siteDaysTotals.rig104 += calc.counts.rig104;
      siteDaysTotals.office += calc.counts.office;
      totalNetSalaries += calc.netSalary;
      totalCompanyDebt += calc.companyDebt;
      totalSiteLoans += calc.siteLoans;
      totalOfficeLoans += calc.officeLoans;
    });

    return {
      siteDaysTotals,
      totalDaysAll,
      totalNetSalaries,
      totalCompanyDebt,
      totalSiteLoans,
      totalOfficeLoans,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.workers, periodAttendance, periodLoans]);

  // تحديث قيمة يوم حضور لعامل في موقع أو غياب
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

  // تحديث حقول العامل المالية والمخالصة
  const updateWorkerField = <K extends keyof WorkerRecord>(
    workerId: string,
    field: K,
    value: WorkerRecord[K]
  ) => {
    updateState((prev) => ({
      ...prev,
      workers: prev.workers.map((w) =>
        w.id === workerId ? { ...w, [field]: value } : w
      ),
    }));
  };

  // إضافة عامل جديد
  const handleAddWorker = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newWorkerName.trim();
    const rate = Number(newWorkerDailyRate);
    if (!trimmed || !rate || rate <= 0) return;

    const id = `w-${Date.now()}`;
    const newWorker: WorkerRecord = {
      id,
      name: trimmed,
      daily_rate: rate,
      bonus: 0,
      eid_bonus: 0,
      transport_allowance: 0,
      insurance_installment: 0,
      debt_installment: 0,
      penalty: 0,
      is_settled: false,
      paid_amount: 0,
    };

    updateState((prev) => ({
      ...prev,
      workers: [...prev.workers, newWorker],
    }));

    setNewWorkerName('');
    setSelectedWorkerId(id);
    setLoanWorkerId(id);
  };

  // إضافة سلفة (مكتب أو موقع)
  const handleAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(loanAmount);
    if (!loanWorkerId || !amount || amount <= 0) return;

    const newLoan = {
      id: `l-${Date.now()}`,
      period_key: periodKey,
      worker_id: loanWorkerId,
      loan_type: loanType,
      site_code: loanType === 'SITE_LOAN' ? loanSite : undefined,
      amount,
      loan_date: loanDate || `${selectedYear}-08-01`,
      notes:
        loanNotes.trim() ||
        (loanType === 'SITE_LOAN'
          ? `سلفة موقع (${loanSite})`
          : 'سلفة مكتب'),
    };

    updateState((prev) => ({
      ...prev,
      loans: [...prev.loans, newLoan],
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

  const activeWorkerDays = activeWorker
    ? periodAttendance[activeWorker.id] || {}
    : {};
  const activeCalc = activeWorker ? calculateWorkerPayroll(activeWorker) : null;
  const activeLoansList = activeWorker
    ? periodLoans.filter((l) => l.worker_id === activeWorker.id)
    : [];

  return (
    <div className="space-y-6">
      {/* رأس الصفحة واختيار الفترة */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            العمالة، الحضور، السلف، والمرتبات
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            تسجيل الحضور اليومي وتوزيع الأيام على المواقع، اليومية اليدوية، السلف، صافي المرتب، والمخالصة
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

      {/* بطاقات الملخص للفترة */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>إجمالي أيام الحضور</span>
            <CalendarCheck className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {periodTotals.totalDaysAll} يوم
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            102: {periodTotals.siteDaysTotals.rig102} • 103:{' '}
            {periodTotals.siteDaysTotals.rig103} • 104:{' '}
            {periodTotals.siteDaysTotals.rig104} • مكتب:{' '}
            {periodTotals.siteDaysTotals.office}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>إجمالي صافي المرتبات</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatMoney(periodTotals.totalNetSalaries)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            بعد الإضافات وخصم السلف والأقساط والجزاءات
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>سلف المواقع والمكتب</span>
            <Building2 className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatMoney(
              periodTotals.totalSiteLoans + periodTotals.totalOfficeLoans
            )}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            سلف مواقع: {formatMoney(periodTotals.totalSiteLoans)} • مكتب:{' '}
            {formatMoney(periodTotals.totalOfficeLoans)}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-1">
            <span>ديون الشركة للمرتبات</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-600">
            {formatMoney(periodTotals.totalCompanyDebt)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            مستحقات لم تتم تصفيتها بالكامل في {selectedMonth}
          </p>
        </div>
      </div>

      {/* شريط اختيار العامل وإضافة عامل جديد */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              اختيار العامل وإضافة عامل جديد
            </h2>
          </div>

          <form
            onSubmit={handleAddWorker}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              placeholder="اسم العامل الجديد"
              value={newWorkerName}
              onChange={(e) => setNewWorkerName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            />
            <input
              type="number"
              min={1}
              placeholder="اليومية"
              value={newWorkerDailyRate}
              onChange={(e) => setNewWorkerDailyRate(e.target.value)}
              className="w-28 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة عامل</span>
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {state.workers.map((w) => {
            const isSelected = activeWorker?.id === w.id;
            const calc = calculateWorkerPayroll(w);

            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  setSelectedWorkerId(w.id);
                  setLoanWorkerId(w.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all flex items-center gap-2 ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{w.name}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-md ${
                    isSelected
                      ? 'bg-blue-500 text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  {calc.totalDays} يوم
                </span>
                {calc.companyDebt > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                      isSelected
                        ? 'bg-rose-500 text-white'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    دين: {Math.round(calc.companyDebt)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* تفاصيل العامل المختار: الحضور اليومي وتوزيع المواقع + اليومية والمستحقات والخصومات والمخالصة */}
      {activeWorker && activeCalc && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* العمود الأيمن: الحضور اليومي وتوزيع الأيام على المواقع */}
          <div className="xl:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  حضور العامل: {activeWorker.name} ({selectedMonth}{' '}
                  {selectedYear})
                </h2>
                <p className="text-xs text-slate-500">
                  سجّل موقع كل يوم لتتبع انتقال العامل بين المواقع وضمان دقة الإعاشات
                </p>
              </div>
              <div className="text-left">
                <span className="text-xs font-bold text-slate-500">
                  إجمالي الأيام:
                </span>
                <span className="mr-1.5 text-lg font-bold text-blue-700">
                  {activeCalc.totalDays} يوم
                </span>
              </div>
            </div>

            {/* توزيع الأيام حسب الموقع */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {SITES.map((s) => (
                <div
                  key={s.code}
                  className={`p-3 rounded-xl border ${s.badgeClass}`}
                >
                  <div className="text-xs font-bold">{s.label}</div>
                  <div className="text-lg font-extrabold mt-0.5">
                    {activeCalc.counts[s.code]} يوم
                  </div>
                </div>
              ))}
            </div>

            {/* تسجيل سريع ليوم محدد */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  تسجيل سريع لليوم:
                </span>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-600">اليوم:</label>
                  <select
                    value={selectedDay}
                    onChange={(e) => setSelectedDay(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        يوم {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {SITES.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => {
                      setQuickSite(s.code);
                      setDayAttendance(activeWorker.id, selectedDay, s.code);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border ${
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
                  onClick={() => {
                    setQuickSite(null);
                    setDayAttendance(activeWorker.id, selectedDay, null);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                >
                  غياب / مسح اليوم
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                المحدد حالياً لليوم {selectedDay}:{' '}
                <strong className="text-slate-800">
                  {activeWorkerDays[selectedDay] || 'غير مسجل'}
                </strong>
              </p>
            </div>

            {/* جدول أيام الشهر (1 إلى 31) */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2.5">
                جدول الحضور اليومي للشهر (1 - 31)
              </h3>
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {DAYS.map((day) => {
                  const val = activeWorkerDays[day] || '';
                  return (
                    <div
                      key={day}
                      className="p-2 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col gap-1"
                    >
                      <span className="text-[11px] font-bold text-slate-600 text-center">
                        يوم {day}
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

          {/* العمود الأيسر: اليومية، الإضافات، الخصومات، صافي المرتب، والمخالصة */}
          <div className="xl:col-span-5 space-y-6">
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-900">
                  اليومية، الإضافات، الخصومات، والمخالصة
                </h2>
                <p className="text-xs text-slate-500">
                  تُحسب جميع البنود تلقائياً لتحديد صافي المرتب وديون الشركة
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    اليومية (يدوي)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={activeWorker.daily_rate}
                    onChange={(e) =>
                      updateWorkerField(
                        activeWorker.id,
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
                    value={activeWorker.bonus || 0}
                    onChange={(e) =>
                      updateWorkerField(
                        activeWorker.id,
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
                    value={activeWorker.eid_bonus || 0}
                    onChange={(e) =>
                      updateWorkerField(
                        activeWorker.id,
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
                    value={activeWorker.transport_allowance || 0}
                    onChange={(e) =>
                      updateWorkerField(
                        activeWorker.id,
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
                    value={activeWorker.insurance_installment || 0}
                    onChange={(e) =>
                      updateWorkerField(
                        activeWorker.id,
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
                    value={activeWorker.debt_installment || 0}
                    onChange={(e) =>
                      updateWorkerField(
                        activeWorker.id,
                        'debt_installment',
                        Number(e.target.value) || 0
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    جزاءات / خصومات أخرى (-)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={activeWorker.penalty || 0}
                    onChange={(e) =>
                      updateWorkerField(
                        activeWorker.id,
                        'penalty',
                        Number(e.target.value) || 0
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
              </div>

              {/* ملخص الحساب وصافي المرتب */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs sm:text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    أجر الأيام ({activeCalc.totalDays} ×{' '}
                    {activeWorker.daily_rate}):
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
                    سلف العامل (مكتب: {formatMoney(activeCalc.officeLoans)} •
                    موقع: {formatMoney(activeCalc.siteLoans)}):
                  </span>
                  <span className="font-bold text-rose-700">
                    -{formatMoney(activeCalc.totalLoans)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    أقساط تأمين/ديون وجزاءات:
                  </span>
                  <span className="font-bold text-rose-700">
                    -
                    {formatMoney(
                      (Number(activeWorker.insurance_installment) || 0) +
                        (Number(activeWorker.debt_installment) || 0) +
                        (Number(activeWorker.penalty) || 0)
                    )}
                  </span>
                </div>

                <div className="pt-2.5 mt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-900">صافي المرتب:</span>
                  <span className="text-lg font-extrabold text-blue-700">
                    {formatMoney(activeCalc.netSalary)}
                  </span>
                </div>
              </div>

              {/* المخالصة وديون الشركة للعامل */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    حالة المخالصة (التصفية)
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      updateWorkerField(
                        activeWorker.id,
                        'is_settled',
                        !activeWorker.is_settled
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      activeWorker.is_settled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {activeWorker.is_settled ? (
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

                {!activeWorker.is_settled && (
                  <div className="space-y-2 pt-1">
                    <label className="block text-xs font-bold text-slate-700">
                      المبلغ المصروف فعلياً للعامل حتى الآن (اختياري)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={activeWorker.paid_amount || 0}
                      onChange={(e) =>
                        updateWorkerField(
                          activeWorker.id,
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
                    دين الشركة للمرتبات ({activeWorker.name}):
                  </span>
                  <span
                    className={`font-extrabold ${
                      activeCalc.companyDebt > 0
                        ? 'text-rose-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatMoney(activeCalc.companyDebt)}
                  </span>
                </div>
              </div>
            </div>

            {/* تسجيل سلفة (مكتب أو موقع) وسجل سلف العامل */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-900">
                  السلف (سلفة مكتب / سلفة موقع)
                </h2>
                <p className="text-xs text-slate-500">
                  سلف الموقع تُخصم من العامل وتظهر تلقائياً ضمن منصرفات عهدة الموقع
                </p>
              </div>

              <form onSubmit={handleAddLoan} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      العامل
                    </label>
                    <select
                      value={loanWorkerId}
                      onChange={(e) => setLoanWorkerId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                    >
                      {state.workers.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>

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

                  <div className={loanType === 'SITE_LOAN' ? '' : 'sm:col-span-2'}>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ملاحظات
                    </label>
                    <input
                      type="text"
                      placeholder="سبب السلفة أو ملاحظة"
                      value={loanNotes}
                      onChange={(e) => setLoanNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل السلفة</span>
                </button>
              </form>

              {/* سلف العامل المختار في الشهر */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-700">
                  سلف {activeWorker.name} في {selectedMonth} {selectedYear} (
                  {activeLoansList.length})
                </h3>
                {activeLoansList.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    لا توجد سلف مسجلة لهذا العامل في هذه الفترة.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeLoansList.map((loan) => (
                      <div
                        key={loan.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div className="space-y-0.5">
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
                            <p className="text-slate-500">{loan.notes}</p>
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}