export type SiteCode = 'rig102' | 'rig103' | 'rig104' | 'office';

export type TransactionType =
  | 'TREASURY_IN'      // وارد للخزينة
  | 'PREV_MONTH_DEBT'  // ديون مرتبات الشهر السابق
  | 'SITE_CUSTODY'     // عهدة موقع
  | 'SITE_EXPENSE'     // مصاريف موقع
  | 'OFFICE_LOAN'      // سلفة مكتب
  | 'SITE_LOAN';       // سلفة موقع

export interface Site {
  id: string;
  code: SiteCode;
  name: string;
  daily_subsistence_rate: number;
}

export interface Worker {
  id: string;
  full_name: string;
  daily_rate: number;
  is_active: boolean;
}

export interface AttendanceRecord {
  id: string;
  worker_id: string;
  site_code: SiteCode;
  work_date: string; // YYYY-MM-DD
}

export interface MonthlyPayrollAdjustment {
  worker_id: string;
  month: number;
  year: number;
  daily_rate_snapshot: number;
  eid_bonus: number;
  reward: number;
  transport: number;
  penalty: number;
  insurance: number;
  debt_installment: number;
  is_settled: boolean; // خالص = true
  paid_date?: string;
}

export interface FinancialTransaction {
  id: string;
  tx_type: TransactionType;
  amount: number;
  tx_date: string;
  site_code?: SiteCode;
  worker_id?: string;
  person_name?: string;
  payment_method?: 'نقدي' | 'تحويل بنكي' | 'انستا' | 'محفظة';
  reference_no?: string;
  description?: string;
}

export interface InventoryItem {
  id: string;
  category: 'TIRES' | 'BEARINGS'; // كوتش | بلي
  name: string;
  unit: string;
  min_stock: number;
  current_stock: number;
}

export interface InventoryMovement {
  id: string;
  item_id: string;
  movement_type: 'IN' | 'OUT';
  quantity: number;
  unit_price?: number;
  site_code?: SiteCode;
  recipient_name?: string;
  movement_date: string;
  notes?: string;
}