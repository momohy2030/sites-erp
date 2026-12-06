'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getDb, isFirebaseConfigured } from './firebase';
import { MONTHS, MonthName, toPeriodKey } from './period';

export type SiteCode = 'rig102' | 'rig103' | 'rig104' | 'office';
export type AttendanceValue = SiteCode | null;
export type PaymentMethod = 'نقدي' | 'تحويل بنكي' | 'انستا' | 'محفظة';

export interface WorkerRecord {
  id: string;
  name: string;
  daily_rate: number;
  bonus: number;
  eid_bonus?: number;
  transport_allowance?: number;
  insurance_installment?: number;
  debt_installment?: number;
  penalty: number;
  is_settled: boolean;
  paid_amount?: number;
}

export interface WorkerLoan {
  id: string;
  period_key: string;
  worker_id: string;
  loan_type: 'OFFICE_LOAN' | 'SITE_LOAN';
  site_code?: SiteCode;
  amount: number;
  loan_date: string;
  notes?: string;
}

export interface SiteMonthlySettings {
  subsistenceRate: number;
  subsistenceTransport: number;
  deficit: number;
}

export interface CustodyRecord {
  id: string;
  period_key: string;
  site_code: SiteCode;
  amount: number;
  recipient_name: string;
  tx_date: string;
  notes?: string;
}

export interface SiteExpenseRecord {
  id: string;
  period_key: string;
  site_code: SiteCode;
  amount: number;
  description: string;
  tx_date: string;
}

export interface TreasuryIncomingRecord {
  id: string;
  period_key: string;
  month: MonthName;
  year: number;
  tx_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_no?: string;
  accountant_name?: string;
  notes?: string;
}

export interface PeriodOutflowSummary {
  paidSalaries: number;
  sitesCustody: number;
  prevMonthDebt: number;
}

export interface InventoryItem {
  id: string;
  category: 'كوتش' | 'بلي';
  name: string;
  quantity: number;
  min_stock: number;
  unit: string;
  unit_cost: number;
}

export interface ErpState {
  workers: WorkerRecord[];
  loans: WorkerLoan[];
  attendanceByPeriod: Record<
    string,
    Record<string, Record<number, AttendanceValue>>
  >;
  siteSettingsByPeriod: Record<string, Record<SiteCode, SiteMonthlySettings>>;
  custodyList: CustodyRecord[];
  expensesList: SiteExpenseRecord[];
  incomingList: TreasuryIncomingRecord[];
  outflowsByPeriod: Record<string, PeriodOutflowSummary>;
  inventory: InventoryItem[];
}

const DEFAULT_SITE_SETTINGS: Record<SiteCode, SiteMonthlySettings> = {
  rig102: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
  rig103: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
  rig104: { subsistenceRate: 90, subsistenceTransport: 0, deficit: 0 },
  office: { subsistenceRate: 0, subsistenceTransport: 0, deficit: 0 },
};

const INITIAL_WORKERS: WorkerRecord[] = [
  { id: 'w-1', name: 'مينا', daily_rate: 600, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-2', name: 'فادي', daily_rate: 400, bonus: 500, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-3', name: 'منتصر', daily_rate: 600, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-4', name: 'جرجس', daily_rate: 400, bonus: 500, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-5', name: 'باسم', daily_rate: 400, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-6', name: 'يوسف', daily_rate: 375, bonus: 500, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-7', name: 'جورج', daily_rate: 375, bonus: 600, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-8', name: 'علي', daily_rate: 375, bonus: 600, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-9', name: 'اشرف', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-10', name: 'سامح', daily_rate: 500, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-11', name: 'ابانوب', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-12', name: 'بيشوي', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-13', name: 'احمد', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
];

const buildAugAttendance = (): Record<string, Record<number, AttendanceValue>> => {
  const map: Record<string, Record<number, AttendanceValue>> = {};
  INITIAL_WORKERS.forEach((w) => {
    map[w.id] = {};
  });
  for (let d = 1; d <= 5; d++) {
    map['w-1'][d] = 'rig102';
    map['w-2'][d] = 'rig102';
    map['w-4'][d] = 'rig102';
    map['w-5'][d] = 'rig103';
    map['w-6'][d] = 'rig103';
    map['w-12'][d] = 'rig103';
  }
  return map;
};

export const INITIAL_ERP_STATE: ErpState = {
  workers: INITIAL_WORKERS,
  loans: [
    { id: 'l-1', period_key: '2026-08', worker_id: 'w-1', loan_type: 'OFFICE_LOAN', amount: 4000, loan_date: '2026-08-05', notes: 'سلفة مكتب' },
    { id: 'l-2', period_key: '2026-08', worker_id: 'w-1', loan_type: 'SITE_LOAN', site_code: 'rig102', amount: 200, loan_date: '2026-08-10', notes: 'سلفة موقع' },
    { id: 'l-3', period_key: '2026-08', worker_id: 'w-2', loan_type: 'SITE_LOAN', site_code: 'rig102', amount: 575, loan_date: '2026-08-04', notes: 'سلفة موقع' },
    { id: 'l-4', period_key: '2026-08', worker_id: 'w-12', loan_type: 'OFFICE_LOAN', amount: 1000, loan_date: '2026-08-01', notes: 'سلفة مكتب' },
    { id: 'l-5', period_key: '2026-08', worker_id: 'w-12', loan_type: 'SITE_LOAN', site_code: 'rig103', amount: 1075, loan_date: '2026-08-12', notes: 'سلفة موقع' },
  ],
  attendanceByPeriod: {
    '2026-08': buildAugAttendance(),
  },
  siteSettingsByPeriod: {
    '2026-08': { ...DEFAULT_SITE_SETTINGS },
  },
  custodyList: [
    { id: 'c-1', period_key: '2026-08', site_code: 'rig102', amount: 17000, recipient_name: 'يوسف', tx_date: '2026-08-01', notes: 'عهدة تشغيل' },
    { id: 'c-2', period_key: '2026-08', site_code: 'rig103', amount: 17000, recipient_name: 'يوسف', tx_date: '2026-08-01', notes: 'عهدة تشغيل' },
  ],
  expensesList: [
    { id: 'e-1', period_key: '2026-08', site_code: 'rig102', amount: 1450, description: 'مستهلكات ومهمات تشغيل يومية', tx_date: '2026-08-03' },
    { id: 'e-2', period_key: '2026-08', site_code: 'rig103', amount: 920, description: 'مستلزمات صيانة ومستهلكات موقع', tx_date: '2026-08-05' },
  ],
  incomingList: [
    { id: 'tr-1', period_key: '2026-08', month: 'اغسطس', year: 2026, tx_date: '2026-08-01', amount: 23000, payment_method: 'نقدي', reference_no: 'REF-801', accountant_name: 'محمد محي', notes: 'دفعة بداية الشهر' },
    { id: 'tr-2', period_key: '2026-08', month: 'اغسطس', year: 2026, tx_date: '2026-08-02', amount: 12000, payment_method: 'تحويل بنكي', reference_no: 'BNK-4410', accountant_name: 'محمد محي', notes: 'تحويل عهد ومرتبات' },
    { id: 'tr-3', period_key: '2026-08', month: 'اغسطس', year: 2026, tx_date: '2026-08-03', amount: 3000, payment_method: 'انستا', reference_no: 'INSTA-902', accountant_name: 'محمد محي' },
    { id: 'tr-4', period_key: '2026-08', month: 'اغسطس', year: 2026, tx_date: '2026-08-04', amount: 7750, payment_method: 'نقدي', accountant_name: 'محمد محي' },
    { id: 'tr-5', period_key: '2026-08', month: 'اغسطس', year: 2026, tx_date: '2026-08-05', amount: 10730, payment_method: 'محفظة', reference_no: 'WLT-118', accountant_name: 'محمد محي' },
    { id: 'tr-6', period_key: '2026-08', month: 'اغسطس', year: 2026, tx_date: '2026-08-06', amount: 2000, payment_method: 'نقدي', accountant_name: 'محمد محي' },
  ],
  outflowsByPeriod: {
    '2026-08': { paidSalaries: 89875, sitesCustody: 34000, prevMonthDebt: 0 },
    '2026-09': { paidSalaries: 42550, sitesCustody: 0, prevMonthDebt: 0 },
    '2026-10': { paidSalaries: 43930, sitesCustody: 0, prevMonthDebt: 0 },
  },
  inventory: [
    { id: 'inv-1', category: 'كوتش', name: 'كوتش مقاس 12.00R24 خلفي حفار', quantity: 3, min_stock: 4, unit: 'فردة', unit_cost: 8500 },
    { id: 'inv-2', category: 'كوتش', name: 'كوتش مقاس 315/80R22.5 قلاب', quantity: 8, min_stock: 4, unit: 'فردة', unit_cost: 7200 },
    { id: 'inv-3', category: 'بلي', name: 'بلية رقم 32210 مخروطية', quantity: 2, min_stock: 5, unit: 'قطعة', unit_cost: 950 },
    { id: 'inv-4', category: 'بلي', name: 'بلية رقم 6308 محرك/مضخة', quantity: 10, min_stock: 4, unit: 'قطعة', unit_cost: 420 },
  ],
};

const STORAGE_KEY = 'sites_erp_state_v1';
const FIRESTORE_DOC_PATH = ['erp_workspaces', 'main_workspace'] as const;

interface ErpContextValue {
  state: ErpState;
  isHydrated: boolean;
  cloudConnected: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  updateState: (updater: (prev: ErpState) => ErpState) => void;
  getPeriodSettings: (periodKey: string) => Record<SiteCode, SiteMonthlySettings>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ErpState>(INITIAL_ERP_STATE);
  const [isHydrated, setIsHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<
    'idle' | 'syncing' | 'synced' | 'offline'
  >('idle');

  const cloudConnected = isFirebaseConfigured();

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const rawLocal = window.localStorage.getItem(STORAGE_KEY);
        if (rawLocal && active) {
          const parsed = JSON.parse(rawLocal) as Partial<ErpState>;
          setState((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // تجاهل أخطاء التخزين المحلي
      }

      const db = getDb();
      if (db) {
        try {
          setSyncStatus('syncing');
          const snap = await getDoc(
            doc(db, FIRESTORE_DOC_PATH[0], FIRESTORE_DOC_PATH[1])
          );
          if (snap.exists() && active) {
            const remoteData = snap.data() as Partial<ErpState>;
            setState((prev) => {
              const merged = { ...prev, ...remoteData };
              try {
                window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
              } catch {
                // تجاهل
              }
              return merged;
            });
          }
          if (active) setSyncStatus('synced');
        } catch {
          if (active) setSyncStatus('offline');
        }
      } else if (active) {
        setSyncStatus('offline');
      }

      if (active) setIsHydrated(true);
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const persistToCloud = useCallback(async (nextState: ErpState) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // تجاهل
    }

    const db = getDb();
    if (!db) {
      setSyncStatus('offline');
      return;
    }

    try {
      setSyncStatus('syncing');
      await setDoc(
        doc(db, FIRESTORE_DOC_PATH[0], FIRESTORE_DOC_PATH[1]),
        nextState,
        { merge: true }
      );
      setSyncStatus('synced');
    } catch {
      setSyncStatus('offline');
    }
  }, []);

  const updateState = useCallback(
    (updater: (prev: ErpState) => ErpState) => {
      setState((prev) => {
        const next = updater(prev);
        void persistToCloud(next);
        return next;
      });
    },
    [persistToCloud]
  );

  const getPeriodSettings = useCallback(
    (periodKey: string): Record<SiteCode, SiteMonthlySettings> => {
      return state.siteSettingsByPeriod[periodKey] || DEFAULT_SITE_SETTINGS;
    },
    [state.siteSettingsByPeriod]
  );

  const value = useMemo(
    () => ({
      state,
      isHydrated,
      cloudConnected,
      syncStatus,
      updateState,
      getPeriodSettings,
    }),
    [state, isHydrated, cloudConnected, syncStatus, updateState, getPeriodSettings]
  );

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErpStore(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) {
    throw new Error('useErpStore must be used inside ErpProvider');
  }
  return ctx;
}

export function getPeriodKeyFromDate(
  dateStr: string,
  fallbackMonth: MonthName,
  fallbackYear: number
): { periodKey: string; month: MonthName; year: number } {
  const parts = dateStr.split('-');
  const y = Number(parts[0]) || fallbackYear;
  const mIdx = (Number(parts[1]) || 1) - 1;
  const m: MonthName = MONTHS[mIdx] || fallbackMonth;
  return { periodKey: toPeriodKey(m, y), month: m, year: y };
}