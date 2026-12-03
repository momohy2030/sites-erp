'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Wallet,
  Receipt,
  Calendar,
  UserCheck,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';

type SiteCode = 'rig102' | 'rig103' | 'rig104' | 'office';

interface SiteInfo {
  code: SiteCode;
  label: string;
  subtitle: string;
  defaultSubsistenceRate: number;
}

interface SiteMonthlySettings {
  subsistenceRate: number;
  subsistenceTransport: number;
  deficit: number;
}

interface CustodyRecord {
  id: string;
  site_code: SiteCode;
  amount: number;
  recipient_name: string;
  tx_date: string;
  notes?: string;
}

interface SiteExpenseRecord {
  id: string;
  site_code: SiteCode;
  amount: number;
  description: string;
  tx_date: string;
}

const SITES: SiteInfo[] = [
  {
    code: 'rig102',
    label: 'rig102',
    subtitle: 'موقع حفر 102',
    defaultSubsistenceRate: 90,
  },
  {
    code: 'rig103',
    label: 'rig103',
    subtitle: 'موقع حفر 103',
    defaultSubsistenceRate: 90,
  },
  {
    code: 'rig104',
    label: 'rig104',
    subtitle: 'موقع حفر 104',
    defaultSubsistenceRate: 90,
  },
  {
    code: 'office',
    label: 'office',
    subtitle: 'المكتب الرئيسي',
    defaultSubsistenceRate: 0,
  },
];

const INITIAL_ATTENDANCE_DAYS: Record<SiteCode, number> = {
  rig102: 172,
  rig103: 123,
  rig104: 0,
  office: 0,
};

const INITIAL_SITE_LOANS: Record<SiteCode, number> = {
  rig102: 200,
  rig103: 1150,
  rig104: 0,
  office: 0,
};

const INITIAL_CUSTODY: CustodyRecord[] = [
  {
    id: 'c-1',
    site_code: 'rig102',
    amount: 17000,
    recipient_name: 'يوسف',
    tx_date: '2026-08-01',
    notes: 'عهدة تشغيل شهر أغسطس',
  },
  {
    id: 'c-2',
    site_code: 'rig103',
    amount: 17000,
    recipient_name: 'يوسف',
    tx_date: '2026-08-01',
    notes: 'عهدة تشغيل شهر أغسطس',
  },
];

const INITIAL_EXPENSES: SiteExpenseRecord[] = [
  {
    id: 'e-1',
    site_code: 'rig102',
    amount: 1450,
    description: 'مستهلكات ومهمات تشغيل يومية',
    tx_date: '2026-08-03',
  },
  {
    id: 'e-2',
    site_code: 'rig103',
    amount: 920,
    description: 'مستلزمات صيانة ومستهلكات موقع',
    tx_date: '2026-08-05',
  },
];

export default function SitesPage() {
  const [selectedSite, setSelectedSite] = useState<SiteCode>('rig102');
  const [selectedMonth, setSelectedMonth] = useState<string>('اغسطس');

  const [siteSettings, setSiteSettings] = useState<
    Record<SiteCode, SiteMonthlySettings>
  >({
    rig102: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
    rig103: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
    rig104: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
    office: { subsistenceRate: 0, subsistenceTransport: 0, deficit: 0 },
  });

  const [custodyList, setCustodyList] = useState<CustodyRecord[]>(INITIAL_CUSTODY);
  const [expensesList, setExpensesList] =
    useState<SiteExpenseRecord[]>(INITIAL_EXPENSES);

  const [modalType, setModalType] = useState<'CUSTODY' | 'EXPENSE' | null>(null);
  const [amountInput, setAmountInput] = useState<number>(0);
  const [personOrDescInput, setPersonOrDescInput] = useState<string>('');
  const [dateInput, setDateInput] = useState<string>('2026-08-01');
  const [notesInput, setNotesInput] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const siteSummaries = useMemo(() => {
    return SITES.map((site) => {
      const days = INITIAL_ATTENDANCE_DAYS[site.code] || 0;
      const settings = siteSettings[site.code];
      const subsistenceTotal =
        days * settings.subsistenceRate +
        settings.subsistenceTransport +
        settings.deficit;

      const siteCustodyTotal = custodyList
        .filter((c) => c.site_code === site.code)
        .reduce((sum, c) => sum + c.amount, 0);

      const siteExpensesTotal = expensesList
        .filter((e) => e.site_code === site.code)
        .reduce((sum, e) => sum + e.amount, 0);

      const siteLoansTotal = INITIAL_SITE_LOANS[site.code] || 0;

      const totalSpent = subsistenceTotal + siteExpensesTotal + siteLoansTotal;
      const remainingCustody = siteCustodyTotal - totalSpent;

      return {
        site,
        days,
        settings,
        subsistenceTotal,
        siteCustodyTotal,
        siteExpensesTotal,
        siteLoansTotal,
        totalSpent,
        remainingCustody,
      };
    });
  }, [siteSettings, custodyList, expensesList]);

  const currentSummary =
    siteSummaries.find((s) => s.site.code === selectedSite) || siteSummaries[0];

  const grandTotals = useMemo(() => {
    return siteSummaries.reduce(
      (acc, item) => ({
        custody: acc.custody + item.siteCustodyTotal,
        expenses: acc.expenses + item.siteExpensesTotal,
        subsistence: acc.subsistence + item.subsistenceTotal,
        remaining: acc.remaining + item.remainingCustody,
      }),
      { custody: 0, expenses: 0, subsistence: 0, remaining: 0 }
    );
  }, [siteSummaries]);

  const updateCurrentSetting = (
    field: keyof SiteMonthlySettings,
    value: number
  ) => {
    setSiteSettings((prev) => ({
      ...prev,
      [selectedSite]: {
        ...prev[selectedSite],
        [field]: Math.max(0, Number(value) || 0),
      },
    }));
  };

  const handleOpenModal = (type: 'CUSTODY' | 'EXPENSE') => {
    setModalType(type);
    setAmountInput(0);
    setPersonOrDescInput('');
    setNotesInput('');
    setDateInput(new Date().toISOString().slice(0, 10));
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amountInput);
    if (!val || val <= 0 || !modalType) return;

    if (modalType === 'CUSTODY') {
      const record: CustodyRecord = {
        id: `c-${Date.now()}`,
        site_code: selectedSite,
        amount: val,
        recipient_name: personOrDescInput.trim() || 'غير محدد',
        tx_date: dateInput,
        notes: notesInput.trim() || undefined,
      };
      setCustodyList((prev) => [record, ...prev]);
      showToast(
        `تم تسجيل عهدة بقيمة ${val.toLocaleString()} ج.م لموقع ${selectedSite}`
      );
    } else {
      const exp: SiteExpenseRecord = {
        id: `e-${Date.now()}`,
        site_code: selectedSite,
        amount: val,
        description: personOrDescInput.trim() || 'مصاريف موقع',
        tx_date: dateInput,
      };
      setExpensesList((prev) => [exp, ...prev]);
      showToast(
        `تم تسجيل مصروف بقيمة ${val.toLocaleString()} ج.م على موقع ${selectedSite}`
      );
    }

    setModalType(null);
  };

  const currentCustodyRecords = custodyList.filter(
    (c) => c.site_code === selectedSite
  );
  const currentExpenseRecords = expensesList.filter(
    (e) => e.site_code === selectedSite
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            إدارة المواقع والعُهد والإعاشات
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            متابعة rig102 و rig103 و rig104 و office (الإعاشة، العُهد، والمصاريف)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-sm font-semibold text-slate-700"
          >
            {[
              'يناير',
              'فبراير',
              'مارس',
              'ابريل',
              'مايو',
              'يونيو',
              'يوليو',
              'اغسطس',
              'سبتمبر',
              'اكتوبر',
              'نوفمبر',
              'ديسمبر',
            ].map((m) => (
              <option key={m} value={m}>
                {m} 2026
              </option>
            ))}
          </select>

          <button
            onClick={() => handleOpenModal('CUSTODY')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة عهدة</span>
          </button>

          <button
            onClick={() => handleOpenModal('EXPENSE')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مصروف موقع</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>إجمالي عُهد المواقع</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-800 mt-2">
            {grandTotals.custody.toLocaleString()} ج.م
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>إجمالي الإعاشات</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-800 mt-2">
            {grandTotals.subsistence.toLocaleString()} ج.م
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>إجمالي مصاريف المواقع</span>
            <Receipt className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-800 mt-2">
            {grandTotals.expenses.toLocaleString()} ج.م
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>صافي المتبقي من العُهد</span>
            <AlertCircle className="w-4 h-4 text-slate-500" />
          </div>
          <p
            className={`text-2xl font-bold mt-2 ${
              grandTotals.remaining >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {grandTotals.remaining.toLocaleString()} ج.م
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {siteSummaries.map((item) => {
          const active = item.site.code === selectedSite;
          return (
            <button
              key={item.site.code}
              onClick={() => setSelectedSite(item.site.code)}
              className={`text-right p-4 rounded-xl border transition-all ${
                active
                  ? 'bg-blue-50/80 border-blue-500 ring-1 ring-blue-500'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-slate-800">
                  {item.site.label}
                </span>
                <Building2
                  className={`w-4 h-4 ${
                    active ? 'text-blue-600' : 'text-slate-400'
                  }`}
                />
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {item.site.subtitle} • {item.days} يوم حضور
              </p>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">المتبقي من العهدة:</span>
                <span
                  className={`font-bold ${
                    item.remainingCustody >= 0
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}
                >
                  {item.remainingCustody.toLocaleString()} ج.م
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-3">
            تصفية موقع {currentSummary.site.label} ({selectedMonth})
          </h3>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                سعر الإعاشة/يوم
              </label>
              <input
                type="number"
                min={0}
                value={currentSummary.settings.subsistenceRate}
                onChange={(e) =>
                  updateCurrentSetting('subsistenceRate', Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                مواصلات الإعاشة
              </label>
              <input
                type="number"
                min={0}
                value={currentSummary.settings.subsistenceTransport}
                onChange={(e) =>
                  updateCurrentSetting(
                    'subsistenceTransport',
                    Number(e.target.value)
                  )
                }
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                عجز
              </label>
              <input
                type="number"
                min={0}
                value={currentSummary.settings.deficit}
                onChange={(e) =>
                  updateCurrentSetting('deficit', Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">إجمالي أيام الحضور بالموقع:</span>
              <span className="font-bold text-slate-800">
                {currentSummary.days} يوم
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">إجمالي الإعاشة:</span>
              <span className="font-bold text-slate-800">
                {currentSummary.subsistenceTotal.toLocaleString()} ج.م
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">مصاريف الموقع:</span>
              <span className="font-bold text-slate-800">
                {currentSummary.siteExpensesTotal.toLocaleString()} ج.م
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">سلف عاملين من الموقع:</span>
              <span className="font-bold text-slate-800">
                {currentSummary.siteLoansTotal.toLocaleString()} ج.م
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-semibold text-slate-700">
                إجمالي المصروف على الموقع:
              </span>
              <span className="font-bold text-blue-700">
                {currentSummary.totalSpent.toLocaleString()} ج.م
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold text-slate-700">إجمالي العُهدة:</span>
              <span className="font-bold text-emerald-700">
                {currentSummary.siteCustodyTotal.toLocaleString()} ج.م
              </span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-slate-200 text-base">
              <span className="font-bold text-slate-800">المتبقي من العهدة:</span>
              <span
                className={`font-extrabold ${
                  currentSummary.remainingCustody >= 0
                    ? 'text-emerald-600'
                    : 'text-rose-600'
                }`}
              >
                {currentSummary.remainingCustody.toLocaleString()} ج.م
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-slate-800">
                سجل عُهد موقع {currentSummary.site.label}
              </h4>
              <button
                onClick={() => handleOpenModal('CUSTODY')}
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                + إضافة عهدة
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">التاريخ</th>
                    <th className="py-2.5 px-4 font-bold">المبلغ</th>
                    <th className="py-2.5 px-4 font-bold">اسم المستلم</th>
                    <th className="py-2.5 px-4 font-bold">ملاحظات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentCustodyRecords.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        لا توجد عُهد مسجلة لهذا الموقع.
                      </td>
                    </tr>
                  ) : (
                    currentCustodyRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {rec.tx_date}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-bold text-emerald-700">
                          {rec.amount.toLocaleString()} ج.م
                        </td>
                        <td className="py-2.5 px-4 text-slate-800">
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                            {rec.recipient_name}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-500">
                          {rec.notes || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-slate-800">
                سجل مصاريف ومستهلكات موقع {currentSummary.site.label}
              </h4>
              <button
                onClick={() => handleOpenModal('EXPENSE')}
                className="text-xs font-bold text-blue-700 hover:underline"
              >
                + إضافة مصروف
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">التاريخ</th>
                    <th className="py-2.5 px-4 font-bold">المبلغ</th>
                    <th className="py-2.5 px-4 font-bold">وصف المستهلكات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentExpenseRecords.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-slate-400">
                        لا توجد مصاريف مسجلة لهذا الموقع.
                      </td>
                    </tr>
                  ) : (
                    currentExpenseRecords.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 text-slate-600">
                          {exp.tx_date}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-slate-800">
                          {exp.amount.toLocaleString()} ج.م
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">
                          {exp.description}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {modalType && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRecord}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-800">
              {modalType === 'CUSTODY'
                ? `إضافة عهدة لموقع ${selectedSite}`
                : `إضافة مصروف لموقع ${selectedSite}`}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  المبلغ (ج.م)
                </label>
                <input
                  type="number"
                  min={1}
                  value={amountInput}
                  onChange={(e) => setAmountInput(Number(e.target.value))}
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
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {modalType === 'CUSTODY' ? 'اسم المستلم' : 'وصف المستهلكات'}
              </label>
              <input
                type="text"
                value={personOrDescInput}
                onChange={(e) => setPersonOrDescInput(e.target.value)}
                placeholder={
                  modalType === 'CUSTODY'
                    ? 'مثال: يوسف'
                    : 'مثال: زيوت وفلاتر أو مستلزمات موقع'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>

            {modalType === 'CUSTODY' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ملاحظات
                </label>
                <input
                  type="text"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="اختياري..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg text-sm font-bold text-white ${
                  modalType === 'CUSTODY'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                حفظ
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}