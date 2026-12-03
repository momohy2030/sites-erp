'use client';

import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  Search,
  CalendarCheck,
  Wallet,
  CheckCircle2,
  XCircle,
  Plus,
  ChevronDown,
  ChevronUp,
  Calendar,
} from 'lucide-react';
import {
  MONTHS,
  MonthName,
  getAvailableYears,
  getDaysInMonth,
  toPeriodKey,
} from '@/lib/period';

type SiteCode = 'rig102' | 'rig103' | 'rig104' | 'office';
type AttendanceValue = SiteCode | null; // null = غياب

interface WorkerRecord {
  id: string;
  name: string;
  daily_rate: number;
  bonus: number;       // بدلات / مكافآت / مواصلات
  penalty: number;     // جزاء / خصم / قسط ديون
  is_settled: boolean; // مخالصة: true = خالص، false = دين على الشركة
}

interface WorkerLoan {
  id: string;
  period_key: string; // مثال: "2026-08"
  worker_id: string;
  loan_type: 'OFFICE_LOAN' | 'SITE_LOAN';
  site_code?: SiteCode;
  amount: number;
  loan_date: string;
  notes?: string;
}

const SITES: SiteCode[] = ['rig102', 'rig103', 'rig104', 'office'];

const INITIAL_WORKERS: WorkerRecord[] = [
  { id: 'w-1', name: 'مينا', daily_rate: 600, bonus: 0, penalty: 0, is_settled: true },
  { id: 'w-2', name: 'فادي', daily_rate: 400, bonus: 500, penalty: 0, is_settled: true },
  { id: 'w-3', name: 'منتصر', daily_rate: 600, bonus: 0, penalty: 0, is_settled: true },
  { id: 'w-4', name: 'جرجس', daily_rate: 400, bonus: 500, penalty: 0, is_settled: true },
  { id: 'w-5', name: 'باسم', daily_rate: 400, bonus: 0, penalty: 0, is_settled: true },
  { id: 'w-6', name: 'يوسف', daily_rate: 375, bonus: 500, penalty: 0, is_settled: true },
  { id: 'w-7', name: 'جورج', daily_rate: 375, bonus: 600, penalty: 0, is_settled: true },
  { id: 'w-8', name: 'علي', daily_rate: 375, bonus: 600, penalty: 0, is_settled: true },
  { id: 'w-9', name: 'اشرف', daily_rate: 375, bonus: 0, penalty: 0, is_settled: true },
  { id: 'w-10', name: 'سامح', daily_rate: 500, bonus: 0, penalty: 0, is_settled: true },
  { id: 'w-11', name: 'ابانوب', daily_rate: 375, bonus: 0, penalty: 0, is_settled: true },
  { id: 'w-12', name: 'بيشوي', daily_rate: 375, bonus: 0, penalty: 0, is_settled: true },
  { id: 'w-13', name: 'احمد', daily_rate: 375, bonus: 0, penalty: 0, is_settled: true },
];

const INITIAL_LOANS: WorkerLoan[] = [
  {
    id: 'l-1',
    period_key: '2026-08',
    worker_id: 'w-1',
    loan_type: 'OFFICE_LOAN',
    amount: 4000,
    loan_date: '2026-08-05',
    notes: 'سلفة مكتب',
  },
  {
    id: 'l-2',
    period_key: '2026-08',
    worker_id: 'w-1',
    loan_type: 'SITE_LOAN',
    site_code: 'rig102',
    amount: 200,
    loan_date: '2026-08-10',
    notes: 'سلفة موقع',
  },
  {
    id: 'l-3',
    period_key: '2026-08',
    worker_id: 'w-2',
    loan_type: 'SITE_LOAN',
    site_code: 'rig102',
    amount: 575,
    loan_date: '2026-08-04',
    notes: 'سلفة موقع',
  },
  {
    id: 'l-4',
    period_key: '2026-08',
    worker_id: 'w-12',
    loan_type: 'OFFICE_LOAN',
    amount: 1000,
    loan_date: '2026-08-01',
    notes: 'سلفة مكتب',
  },
  {
    id: 'l-5',
    period_key: '2026-08',
    worker_id: 'w-12',
    loan_type: 'SITE_LOAN',
    site_code: 'rig103',
    amount: 1075,
    loan_date: '2026-08-12',
    notes: 'سلفة موقع',
  },
];

// الحضور منظم حسب الفترة: attendanceByPeriod[periodKey][workerId][day]
const buildInitialAttendanceByPeriod = (): Record<
  string,
  Record<string, Record<number, AttendanceValue>>
> => {
  const augMap: Record<string, Record<number, AttendanceValue>> = {};
  INITIAL_WORKERS.forEach((w) => {
    augMap[w.id] = {};
  });
  for (let d = 1; d <= 5; d++) {
    augMap['w-1'][d] = 'rig102';
    augMap['w-2'][d] = 'rig102';
    augMap['w-4'][d] = 'rig102';
    augMap['w-5'][d] = 'rig103';
    augMap['w-6'][d] = 'rig103';
    augMap['w-12'][d] = 'rig103';
  }
  return {
    '2026-08': augMap,
  };
};

export default function WorkersPage() {
  const [selectedMonth, setSelectedMonth] = useState<MonthName>('اغسطس');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedDay, setSelectedDay] = useState<number>(6);
  const [defaultSite, setDefaultSite] = useState<SiteCode>('rig102');

  const [workers, setWorkers] = useState<WorkerRecord[]>(INITIAL_WORKERS);
  const [loans, setLoans] = useState<WorkerLoan[]>(INITIAL_LOANS);
  const [attendanceByPeriod, setAttendanceByPeriod] = useState<
    Record<string, Record<string, Record<number, AttendanceValue>>>
  >(buildInitialAttendanceByPeriod);

  const [search, setSearch] = useState('');
  const [expandedWorkerId, setExpandedWorkerId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  // مودال إضافة عامل جديد
  const [showAddWorker, setShowAddWorker] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRate, setNewRate] = useState<number>(400);

  // مودال إضافة سلفة لعامل محدد
  const [loanModalWorker, setLoanModalWorker] = useState<WorkerRecord | null>(null);
  const [loanType, setLoanType] = useState<'OFFICE_LOAN' | 'SITE_LOAN'>('OFFICE_LOAN');
  const [loanSite, setLoanSite] = useState<SiteCode>('rig102');
  const [loanAmount, setLoanAmount] = useState<number>(500);
  const [loanDate, setLoanDate] = useState<string>('2026-08-01');
  const [loanNotes, setLoanNotes] = useState<string>('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const years = useMemo(() => getAvailableYears(selectedYear), [selectedYear]);
  const periodKey = useMemo(
    () => toPeriodKey(selectedMonth, selectedYear),
    [selectedMonth, selectedYear]
  );

  const daysInMonth = useMemo(() => {
    const idx = MONTHS.indexOf(selectedMonth);
    return getDaysInMonth(idx >= 0 ? idx : 0, selectedYear);
  }, [selectedMonth, selectedYear]);

  const safeSelectedDay = Math.min(selectedDay, daysInMonth);

  const daysArray = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );

  const currentPeriodAttendance = useMemo(
    () => attendanceByPeriod[periodKey] || {},
    [attendanceByPeriod, periodKey]
  );

  // تسجيل حضور أو غياب عامل في اليوم المختار للفترة النشطة
  const toggleDayAttendance = (
    workerId: string,
    day: number,
    site?: AttendanceValue
  ) => {
    setAttendanceByPeriod((prev) => {
      const pMap = prev[periodKey] || {};
      const wMap = pMap[workerId] || {};
      const current = wMap[day] ?? null;
      const nextVal: AttendanceValue =
        site !== undefined ? site : current ? null : defaultSite;

      return {
        ...prev,
        [periodKey]: {
          ...pMap,
          [workerId]: {
            ...wMap,
            [day]: nextVal,
          },
        },
      };
    });
  };

  // حساب بيانات كل عامل للفترة المختارة (شهر + سنة)
  const workerRows = useMemo(() => {
    const periodLoans = loans.filter((l) => l.period_key === periodKey);

    return workers.map((w) => {
      const wAtt = currentPeriodAttendance[w.id] || {};
      const bySite: Record<SiteCode, number> = {
        rig102: 0,
        rig103: 0,
        rig104: 0,
        office: 0,
      };

      daysArray.forEach((d) => {
        const s = wAtt[d];
        if (s) bySite[s] += 1;
      });

      const totalDays =
        bySite.rig102 + bySite.rig103 + bySite.rig104 + bySite.office;
      const baseSalary = totalDays * w.daily_rate;
      const grossSalary = baseSalary + w.bonus;

      const workerLoans = periodLoans.filter((l) => l.worker_id === w.id);
      const officeLoans = workerLoans
        .filter((l) => l.loan_type === 'OFFICE_LOAN')
        .reduce((s, l) => s + l.amount, 0);
      const siteLoans = workerLoans
        .filter((l) => l.loan_type === 'SITE_LOAN')
        .reduce((s, l) => s + l.amount, 0);

      const totalLoans = officeLoans + siteLoans + w.penalty;
      const netSalary = grossSalary - totalLoans;
      const todayStatus = wAtt[safeSelectedDay] ?? null;

      return {
        worker: w,
        bySite,
        totalDays,
        baseSalary,
        grossSalary,
        officeLoans,
        siteLoans,
        totalLoans,
        netSalary,
        todayStatus,
        workerLoans,
      };
    });
  }, [workers, currentPeriodAttendance, loans, periodKey, daysArray, safeSelectedDay]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return workerRows;
    return workerRows.filter((r) => r.worker.name.toLowerCase().includes(q));
  }, [workerRows, search]);

  const totals = useMemo(() => {
    const totalNetSalaries = workerRows.reduce((s, r) => s + r.netSalary, 0);
    const paidSalaries = workerRows
      .filter((r) => r.worker.is_settled && r.netSalary >= 0)
      .reduce((s, r) => s + r.netSalary, 0);
    const companyDebt = workerRows
      .filter((r) => !r.worker.is_settled && r.netSalary >= 0)
      .reduce((s, r) => s + r.netSalary, 0);
    const totalLoansSum = workerRows.reduce((s, r) => s + r.totalLoans, 0);

    return { totalNetSalaries, paidSalaries, companyDebt, totalLoansSum };
  }, [workerRows]);

  const openLoanModalForWorker = (worker: WorkerRecord) => {
    setLoanModalWorker(worker);
    setLoanType('OFFICE_LOAN');
    setLoanAmount(500);
    setLoanDate(`${periodKey}-01`);
    setLoanNotes('');
  };

  const handleAddWorker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created: WorkerRecord = {
      id: `w-${Date.now()}`,
      name: newName.trim(),
      daily_rate: Math.max(0, Number(newRate) || 0),
      bonus: 0,
      penalty: 0,
      is_settled: true,
    };
    setWorkers((prev) => [...prev, created]);
    setNewName('');
    setNewRate(400);
    setShowAddWorker(false);
    notify(`تم إضافة العامل ${created.name}`);
  };

  const handleSaveLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loanModalWorker || Number(loanAmount) <= 0) return;

    const item: WorkerLoan = {
      id: `ln-${Date.now()}`,
      period_key: periodKey,
      worker_id: loanModalWorker.id,
      loan_type: loanType,
      site_code: loanType === 'SITE_LOAN' ? loanSite : undefined,
      amount: Number(loanAmount),
      loan_date: loanDate,
      notes: loanNotes.trim() || undefined,
    };

    setLoans((prev) => [item, ...prev]);
    setLoanModalWorker(null);
    setLoanNotes('');
    notify(
      `تم تسجيل سلفة بقيمة ${Number(loanAmount).toLocaleString()} ج.م للعامل ${loanModalWorker.name} (${selectedMonth} ${selectedYear})`
    );
  };

  const updateWorkerField = (
    workerId: string,
    field: 'bonus' | 'penalty' | 'is_settled',
    value: number | boolean
  ) => {
    setWorkers((prev) =>
      prev.map((w) => (w.id === workerId ? { ...w, [field]: value } : w))
    );
  };

  return (
    <div className="space-y-6">
      {/* الهيدر */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            العمالة (الحضور، السلف، والمرتبات)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            متابعة مستمرة لجميع الشهور والسنوات ({daysInMonth} يوم في {selectedMonth} {selectedYear})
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
            onClick={() => setShowAddWorker(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <UserPlus className="w-4 h-4" />
            <span>إضافة عامل</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* ملخص المرتبات والسلف */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>إجمالي صافي المرتبات</span>
            <Wallet className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-800 mt-2">
            {totals.totalNetSalaries.toLocaleString()} ج.م
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">
            إجمالي اللي قبض (خالص)
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-2">
            {totals.paidSalaries.toLocaleString()} ج.م
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">
            ديون على الشركة (غير خالص)
          </div>
          <p className="text-2xl font-bold text-amber-600 mt-2">
            {totals.companyDebt.toLocaleString()} ج.م
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">
            إجمالي السلف والخصومات
          </div>
          <p className="text-2xl font-bold text-rose-600 mt-2">
            {totals.totalLoansSum.toLocaleString()} ج.م
          </p>
        </div>
      </div>

      {/* شريط التحكم في اليوم السريع والبحث */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <CalendarCheck className="w-4 h-4 text-blue-600" />
            <span className="text-xs font-bold text-slate-700">تحضير يوم:</span>
            <select
              value={safeSelectedDay}
              onChange={(e) => setSelectedDay(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
            >
              {daysArray.map((d) => (
                <option key={d} value={d}>
                  يوم {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-700">الموقع:</span>
            <select
              value={defaultSite}
              onChange={(e) => setDefaultSite(e.target.value as SiteCode)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
            >
              {SITES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم العامل..."
            className="w-full pr-9 pl-3 py-1.5 text-sm border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      {/* جدول العمالة الشامل */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 font-bold">العامل</th>
                <th className="py-3 px-3 font-bold">
                  حضور يوم {safeSelectedDay}
                </th>
                <th className="py-3 px-3 font-bold">الأيام</th>
                <th className="py-3 px-3 font-bold">اليومية</th>
                <th className="py-3 px-3 font-bold">بدلات</th>
                <th className="py-3 px-3 font-bold">السلف</th>
                <th className="py-3 px-3 font-bold">صافي المرتب</th>
                <th className="py-3 px-3 font-bold">المخالصة</th>
                <th className="py-3 px-3 font-bold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => {
                const {
                  worker,
                  totalDays,
                  totalLoans,
                  netSalary,
                  todayStatus,
                  workerLoans,
                } = row;
                const isExpanded = expandedWorkerId === worker.id;

                return (
                  <React.Fragment key={worker.id}>
                    <tr className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-bold text-slate-800 whitespace-nowrap">
                        {worker.name}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            toggleDayAttendance(worker.id, safeSelectedDay)
                          }
                          className={`px-2.5 py-1 rounded-md font-bold border transition-colors ${
                            todayStatus
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {todayStatus ? `حاضر (${todayStatus})` : 'غائب'}
                        </button>
                      </td>

                      <td className="py-3 px-3 font-bold text-slate-900">
                        {totalDays}
                      </td>

                      <td className="py-3 px-3 text-slate-700">
                        {worker.daily_rate}
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={0}
                          value={worker.bonus}
                          onChange={(e) =>
                            updateWorkerField(
                              worker.id,
                              'bonus',
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="w-16 px-2 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-rose-700">
                            {totalLoans.toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => openLoanModalForWorker(worker)}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold hover:bg-amber-100"
                            title="إضافة سلفة للعامل"
                          >
                            <Plus className="w-3 h-3" />
                            <span>سلفة</span>
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-3 font-extrabold text-slate-900 whitespace-nowrap">
                        {netSalary.toLocaleString()} ج.م
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            updateWorkerField(
                              worker.id,
                              'is_settled',
                              !worker.is_settled
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold ${
                            worker.is_settled
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {worker.is_settled ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>خالص</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" />
                              <span>دين للشركة</span>
                            </>
                          )}
                        </button>
                      </td>

                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedWorkerId(isExpanded ? null : worker.id)
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
                        >
                          <span>التفاصيل</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-slate-50/90">
                        <td colSpan={9} className="p-4 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="font-bold text-slate-800">
                              توزيع أيام {selectedMonth} {selectedYear} لـ{' '}
                              {worker.name}:{' '}
                              <span className="text-blue-700 mx-1">
                                rig102: {row.bySite.rig102}
                              </span>
                              •
                              <span className="text-emerald-700 mx-1">
                                rig103: {row.bySite.rig103}
                              </span>
                              •
                              <span className="text-amber-700 mx-1">
                                rig104: {row.bySite.rig104}
                              </span>
                              •
                              <span className="text-purple-700 mx-1">
                                office: {row.bySite.office}
                              </span>
                            </div>

                            <div className="text-slate-600">
                              سلف مكتب: <b>{row.officeLoans}</b> | سلف موقع:{' '}
                              <b>{row.siteLoans}</b>
                            </div>
                          </div>

                          <div>
                            <p className="text-xs font-bold text-slate-700 mb-2">
                              سلف العامل في {selectedMonth} {selectedYear}:
                            </p>
                            {workerLoans.length === 0 ? (
                              <p className="text-xs text-slate-400">
                                لا توجد سلف مسجلة لهذا العامل في هذه الفترة.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {workerLoans.map((ln) => (
                                  <span
                                    key={ln.id}
                                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
                                  >
                                    <b>{ln.amount.toLocaleString()} ج.م</b> —{' '}
                                    {ln.loan_type === 'OFFICE_LOAN'
                                      ? 'سلفة مكتب'
                                      : `سلفة موقع (${ln.site_code})`}{' '}
                                    ({ln.loan_date})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* نافذة إضافة عامل جديد */}
      {showAddWorker && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddWorker}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-800">إضافة عامل جديد</h3>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                اسم العامل
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                الراتب باليوم (ج.م)
              </label>
              <input
                type="number"
                min={0}
                value={newRate}
                onChange={(e) => setNewRate(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddWorker(false)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-bold bg-blue-600 text-white hover:bg-blue-700"
              >
                حفظ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* نافذة إضافة سلفة مرتبطة بالعامل */}
      {loanModalWorker && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLoan}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-800">
              تسجيل سلفة لـ: {loanModalWorker.name} ({selectedMonth} {selectedYear})
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                نوع / مصدر السلفة
              </label>
              <select
                value={loanType}
                onChange={(e) =>
                  setLoanType(e.target.value as 'OFFICE_LOAN' | 'SITE_LOAN')
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="OFFICE_LOAN">سلفة مكتب</option>
                <option value="SITE_LOAN">سلفة موقع (تخصم من عهدة الموقع)</option>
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
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {SITES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  قيمة السلفة (ج.م)
                </label>
                <input
                  type="number"
                  min={1}
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Number(e.target.value))}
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
                  value={loanDate}
                  onChange={(e) => setLoanDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ملاحظات
              </label>
              <input
                type="text"
                value={loanNotes}
                onChange={(e) => setLoanNotes(e.target.value)}
                placeholder="اختياري..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLoanModalWorker(null)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-bold bg-amber-600 text-white hover:bg-amber-700"
              >
                حفظ السلفة
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}