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

const CLEAN_WORKERS: WorkerRecord[] = [
  { id: 'w-1', name: 'مينا', daily_rate: 600, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-2', name: 'فادي', daily_rate: 400, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-3', name: 'منتصر', daily_rate: 600, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-4', name: 'جرجس', daily_rate: 400, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-5', name: 'باسم', daily_rate: 400, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-6', name: 'يوسف', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-7', name: 'جورج', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-8', name: 'علي', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-9', name: 'اشرف', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-10', name: 'سامح', daily_rate: 500, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-11', name: 'ابانوب', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-12', name: 'بيشوي', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
  { id: 'w-13', name: 'احمد', daily_rate: 375, bonus: 0, eid_bonus: 0, transport_allowance: 0, insurance_installment: 0, debt_installment: 0, penalty: 0, is_settled: true, paid_amount: 0 },
];

export const CLEAN_ERP_STATE: ErpState = {
  workers: CLEAN_WORKERS,
  loans: [],
  attendanceByPeriod: {},
  siteSettingsByPeriod: {},
  custodyList: [],
  expensesList: [],
  incomingList: [],
  outflowsByPeriod: {},
  inventory: [],
};

const STORAGE_KEY = 'sites_erp_state_v1';
const FIRESTORE_DOC_PATH = ['erp_workspaces', 'main_workspace'] as const;

interface ErpContextValue {
  state: ErpState;
  isHydrated: boolean;
  cloudConnected: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  updateState: (updater: (prev: ErpState) => ErpState) => void;
  resetWorkspace: (keepWorkers?: boolean) => Promise<void>;
  getPeriodSettings: (periodKey: string) => Record<SiteCode, SiteMonthlySettings>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ErpState>(CLEAN_ERP_STATE);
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
      // استبدال المستند بالكامل (بدون merge) لضمان حذف البيانات القديمة نهائياً
      await setDoc(
        doc(db, FIRESTORE_DOC_PATH[0], FIRESTORE_DOC_PATH[1]),
        nextState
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

  // تصفير جميع بيانات التجربة من localStorage و Firestore
  const resetWorkspace = useCallback(
    async (keepWorkers = true) => {
      const cleanState: ErpState = {
        ...CLEAN_ERP_STATE,
        workers: keepWorkers ? CLEAN_WORKERS : [],
      };
      setState(cleanState);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanState));
      } catch {
        // تجاهل
      }
      await persistToCloud(cleanState);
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
      resetWorkspace,
      getPeriodSettings,
    }),
    [
      state,
      isHydrated,
      cloudConnected,
      syncStatus,
      updateState,
      resetWorkspace,
      getPeriodSettings,
    ]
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