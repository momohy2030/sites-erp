import {
  AttendanceRecord,
  FinancialTransaction,
  MonthlyPayrollAdjustment,
  SiteCode,
  Worker,
} from './types';

// 1. حساب كشف مرتب عامل واحد في شهر معين
export function calculateWorkerPayroll(
  worker: Worker,
  attendance: AttendanceRecord[],
  transactions: FinancialTransaction[],
  adjustment?: MonthlyPayrollAdjustment
) {
  const workerAtt = attendance.filter((a) => a.worker_id === worker.id);

  const daysBySite: Record<SiteCode, number> = {
    rig102: workerAtt.filter((a) => a.site_code === 'rig102').length,
    rig103: workerAtt.filter((a) => a.site_code === 'rig103').length,
    rig104: workerAtt.filter((a) => a.site_code === 'rig104').length,
    office: workerAtt.filter((a) => a.site_code === 'office').length,
  };

  const totalDays =
    daysBySite.rig102 + daysBySite.rig103 + daysBySite.rig104 + daysBySite.office;

  const rate = adjustment?.daily_rate_snapshot ?? worker.daily_rate;
  const baseSalary = totalDays * rate;

  // البدلات
  const eidBonus = adjustment?.eid_bonus ?? 0;
  const reward = adjustment?.reward ?? 0;
  const transport = adjustment?.transport ?? 0;
  const grossSalary = baseSalary + eidBonus + reward + transport;

  // السلف (تُجمع تلقائياً من حركات السلف بدلاً من الإدخال المزدوج)
  const officeLoans = transactions
    .filter((t) => t.worker_id === worker.id && t.tx_type === 'OFFICE_LOAN')
    .reduce((sum, t) => sum + t.amount, 0);

  const siteLoans = transactions
    .filter((t) => t.worker_id === worker.id && t.tx_type === 'SITE_LOAN')
    .reduce((sum, t) => sum + t.amount, 0);

  // الاستقطاعات الأخرى
  const penalty = adjustment?.penalty ?? 0;
  const insurance = adjustment?.insurance ?? 0;
  const debtInstallment = adjustment?.debt_installment ?? 0;

  const totalDeductions =
    officeLoans + siteLoans + penalty + insurance + debtInstallment;

  const netSalary = grossSalary - totalDeductions;
  const isSettled = adjustment?.is_settled ?? false;

  return {
    daysBySite,
    totalDays,
    rate,
    baseSalary,
    grossSalary,
    officeLoans,
    siteLoans,
    totalDeductions,
    netSalary,
    isValid: netSalary >= 0,
    isSettled,
  };
}

// 2. حساب تصفية عهدة وإعاشة موقع واحد في الشهر
export function calculateSiteCustodySummary(
  siteCode: SiteCode,
  attendance: AttendanceRecord[],
  transactions: FinancialTransaction[],
  subsistenceRate: number = 90,
  subsistenceTransport: number = 0,
  deficit: number = 0
) {
  const totalAttendanceDays = attendance.filter(
    (a) => a.site_code === siteCode
  ).length;

  const subsistenceTotal =
    totalAttendanceDays * subsistenceRate + subsistenceTransport + deficit;

  const siteExpenses = transactions
    .filter((t) => t.site_code === siteCode && t.tx_type === 'SITE_EXPENSE')
    .reduce((sum, t) => sum + t.amount, 0);

  const siteWorkerLoans = transactions
    .filter((t) => t.site_code === siteCode && t.tx_type === 'SITE_LOAN')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalSpent = subsistenceTotal + siteExpenses + siteWorkerLoans;

  const totalCustodyReceived = transactions
    .filter((t) => t.site_code === siteCode && t.tx_type === 'SITE_CUSTODY')
    .reduce((sum, t) => sum + t.amount, 0);

  const remainingCustody = totalCustodyReceived - totalSpent;

  return {
    totalAttendanceDays,
    subsistenceTotal,
    siteExpenses,
    siteWorkerLoans,
    totalSpent,
    totalCustodyReceived,
    remainingCustody,
  };
}

// 3. حساب ملخص الخزينة (شيت الفلوس)
export function calculateTreasurySummary(
  transactions: FinancialTransaction[],
  paidPayrollTotal: number // مجموع صافي المرتبات للعمال اللي مخالصتهم "خالص"
) {
  const treasuryIn = transactions
    .filter((t) => t.tx_type === 'TREASURY_IN')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalSitesCustody = transactions
    .filter((t) => t.tx_type === 'SITE_CUSTODY')
    .reduce((sum, t) => sum + t.amount, 0);

  const prevMonthDebt = transactions
    .filter((t) => t.tx_type === 'PREV_MONTH_DEBT')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalOut = paidPayrollTotal + totalSitesCustody + prevMonthDebt;
  const balance = treasuryIn - totalOut;

  return {
    treasuryIn,
    paidPayrollTotal,
    totalSitesCustody,
    prevMonthDebt,
    totalOut,
    balance,
  };
}