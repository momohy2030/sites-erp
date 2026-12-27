export type LocationCode =
  | 'warehouse'
  | 'rig102'
  | 'rig103'
  | 'rig104'
  | 'office';

export type StockTxType = 'IN' | 'ISSUE' | 'TRANSFER' | 'ADJUST';

export type MegaGroupId =
  | 'all'
  | 'operations'
  | 'spare_parts'
  | 'workshop'
  | 'camp_admin';

export interface ItemRequirementField {
  key: string;
  label: string;
  value: string;
}

export interface InventoryItemDetailed {
  id: string;
  sku?: string;
  category: string;
  name: string;
  unit: string;
  min_stock: number;
  unit_cost?: number | null;
  image_url?: string | null; // صورة الصنف / البلية (Base64 مضغوط أو رابط)
  is_pinned?: boolean;
  requirements: ItemRequirementField[];
  balances: Record<LocationCode, number>;
  updated_at: string;
}

export interface StockMovementDetailed {
  id: string;
  period_key: string;
  tx_date: string;
  item_id: string;
  item_name: string;
  category: string;
  type: StockTxType;
  quantity: number;
  unit_cost?: number | null;
  total_cost?: number | null;
  from_location?: LocationCode;
  to_location?: LocationCode;
  notes?: string;
}

export const LOCATION_LABELS: Record<LocationCode, string> = {
  warehouse: 'المخزن الرئيسي',
  rig102: 'rig102',
  rig103: 'rig103',
  rig104: 'rig104',
  office: 'office',
};

export const ALL_LOCATIONS: LocationCode[] = [
  'warehouse',
  'rig102',
  'rig103',
  'rig104',
  'office',
];

export const MEGA_GROUPS: {
  id: Exclude<MegaGroupId, 'all'>;
  label: string;
  categories: string[];
}[] = [
  {
    id: 'operations',
    label: 'تشغيل ومستهلكات',
    categories: ['وقود', 'الزيوت', 'طفله', 'زلط الابار', 'مواد البناء'],
  },
  {
    id: 'spare_parts',
    label: 'قطع غيار وميكانيكا',
    categories: [
      'البلي',
      'طلمبه الطفله',
      'سيور',
      'خراطيم وافزان',
      'وايرات',
      'كاوتش لعجل الحفاره',
    ],
  },
  {
    id: 'workshop',
    label: 'ورشة وعدة وكهرباء',
    categories: [
      'حدايد وبويات',
      'مكن كهرباء وكبوتا',
      'اللحام',
      'كهرباء واناره',
      'بطاريات',
      'حديد كريتال',
    ],
  },
  {
    id: 'camp_admin',
    label: 'إعاشة وعهد ومهندسين',
    categories: ['براميل وخزانات', 'خيام ومفروشات', 'انابيب', 'المهندس'],
  },
];

const CATEGORY_PREFIXES: Record<string, string> = {
  البلي: 'BRG',
  وقود: 'FUEL',
  طفله: 'MUD',
  الزيوت: 'OIL',
  'حدايد وبويات': 'HDW',
  'مكن كهرباء وكبوتا': 'MCH',
  اللحام: 'WLD',
  'خراطيم وافزان': 'HOS',
  'كهرباء واناره': 'ELC',
  سيور: 'BLT',
  'طلمبه الطفله': 'PMP',
  بطاريات: 'BAT',
  'كاوتش لعجل الحفاره': 'TIR',
  'خيام ومفروشات': 'CMP',
  وايرات: 'WIR',
  'براميل وخزانات': 'TNK',
  'حديد كريتال': 'STL',
  المهندس: 'ENG',
  انابيب: 'CYL',
  'زلط الابار': 'GRV',
  'مواد البناء': 'BLD',
};

export function generateItemSku(category: string, index: number): string {
  const prefix = CATEGORY_PREFIXES[category.trim()] || 'ITM';
  return `${prefix}-${String(index + 1).padStart(2, '0')}`;
}

export function getMegaGroupForCategory(
  category: string
): Exclude<MegaGroupId, 'all'> {
  const found = MEGA_GROUPS.find((g) => g.categories.includes(category.trim()));
  return found ? found.id : 'workshop';
}

export const REQUIREMENTS_TREE: { category: string; items: string[] }[] = [
  { category: 'البلي', items: ['بلية رولمان بلي'] },
  { category: 'وقود', items: ['الجاز بالتر', 'البنزين بالتر'] },
  { category: 'طفله', items: ['الطفله بالطن'] },
  {
    category: 'الزيوت',
    items: [
      'زيت موتور 20 ك',
      'زيت موتور 5 ك',
      'مركب تشيحم 16 ك',
      'زيت هيروليك 16 ك',
      'صفيحه شحم',
      'زيت تروس 16ك',
      'زيت تروس 5ك',
    ],
  },
  {
    category: 'حدايد وبويات',
    items: [
      'ادوات سباكه',
      'بكره خلايص',
      'معجون حديد 2*1',
      'انبوبه سيلكون حراري',
      'فرشه سلك',
      'فرشه دهان',
      'محبس 2 بوصه حديد',
      'معجون استوك',
      'حبال بالكيلو',
      'مفارش',
      'حجاره جلخ وقطعيه وفرشه سلك',
      'بنط شنيور',
      'مفاتيح عده',
      'مسامير وصواميل بالكيلو',
      'كواريك وفؤوس وحجاري',
      'شواكيش ومرزبات',
      'اقفال بالرزه',
      'براويطه ومستلزمتها',
      'جالونات دهان',
    ],
  },
  {
    category: 'مكن كهرباء وكبوتا',
    items: [
      'مشحمه',
      'صاروخ',
      'هيلتي',
      'شنيور',
      'كبوتا بنزين',
      'دريل رباط',
    ],
  },
  {
    category: 'اللحام',
    items: [
      'ترنس لحام كارته',
      'ترنس لحام ملفات',
      'سلك لحام استانلس بالباكو',
      'سلك لحام صلب 7018 بالباكو',
      'سلك لحام 6013 بالباكو',
      'بنسه لحام',
      'كابل نحاس للحام',
    ],
  },
  {
    category: 'خراطيم وافزان',
    items: [
      'خراطيم جاز',
      'خراطيم ضغط لطلمبه الطفله',
      'خراطيم سحب لطلمبه الطفله',
      'خراطيم ضغط صغيره',
      'خراطيم للكبوتا',
      'افزان حديد',
    ],
  },
  {
    category: 'كهرباء واناره',
    items: [
      'سلك نحاس بالمتر',
      'لمبات ودويان',
      'شاحن وولاعه',
      'شريط لحام شيكارتون',
      'كشافات ليد 12 و24',
    ],
  },
  { category: 'سيور', items: ['سيور لطلمبه الطفله', 'سيور عامه'] },
  {
    category: 'طلمبه الطفله',
    items: [
      'كاوتش بودي بستم',
      'كاوتش حشو اكس',
      'كاوتش غطاء بلف',
      'كاوتش وش طلمبه',
      'كاوتش بلف',
      'كاوتش حشو سويفل',
      'بلوف زهر',
      'سوست بلوف',
      'شميز للطلمبه حديد',
      'قاعده بلف حديد',
      'اكسات حديد',
      'بودي بستم حديد',
    ],
  },
  {
    category: 'بطاريات',
    items: [
      'بطاريه 150 امبير',
      'كابلات للبطاريات',
      'اواطيش للبطاريه',
      'بطاريه 90 امبير',
    ],
  },
  {
    category: 'كاوتش لعجل الحفاره',
    items: ['كاوتش للحفاره', 'شرايط وشنابر', 'جنوط للحفاره'],
  },
  { category: 'خيام ومفروشات', items: ['خيمه', 'بطانيه', 'مرتبه'] },
  {
    category: 'وايرات',
    items: ['واير لونش البريما', 'واير دبرياج وجاز وفرادي', 'اقفال واير'],
  },
  {
    category: 'براميل وخزانات',
    items: [
      'برميل صاج',
      'برميل بلاستيك',
      'برميل بلاستيك للجاز',
      'خزان واحد متر مكعب',
      'صيانه الكبوتا ومكن الري',
      'بوتاجاز ومشتملاته',
      'علاج',
      'صابون للغسيل',
    ],
  },
  {
    category: 'حديد كريتال',
    items: ['حديد كريتال جديد', 'حديد كريتال قديم', 'مصاريف عامه'],
  },
  { category: 'المهندس', items: ['نقدي م.ماجد', 'نقدي م.امجد'] },
  { category: 'انابيب', items: ['انبوبه غاز', 'انبوبه اكسجين'] },
  { category: 'زلط الابار', items: ['زلط الابار من 3:  7 بالمتر المكعب'] },
  {
    category: 'مواد البناء',
    items: [
      'بلوك ابيض بالواحده',
      'اسمنت بالطن',
      'زلط خرسانه بالمتر المكعب',
      'رمل بالمتر المكعب',
    ],
  },
];

export function buildDefaultRequirements(
  category: string,
  name: string
): ItemRequirementField[] {
  const c = category.trim();
  const n = name.trim();

  if (c === 'البلي') {
    return [
      { key: 'bearing_no', label: 'رقم البلية', value: '' },
      { key: 'dimensions', label: 'المقاس (داخلي × خارجي × عرض)', value: '' },
      { key: 'brand', label: 'النوع / الماركة', value: '' },
    ];
  }
  if (c === 'وقود' || c === 'الزيوت') {
    return [
      { key: 'grade', label: 'النوع / اللزوجة', value: '' },
      { key: 'pack', label: 'السعة / العبوة', value: '' },
      { key: 'rig_ref', label: 'رقم البريمة / العداد', value: '' },
    ];
  }
  if (c === 'طلمبه الطفله') {
    return [
      { key: 'size', label: 'المقاس / الموديل', value: '' },
      { key: 'material', label: 'الخامة', value: '' },
      { key: 'pump_no', label: 'رقم الطلمبة', value: '' },
    ];
  }
  if (c === 'اللحام' || c === 'مكن كهرباء وكبوتا') {
    return [
      { key: 'spec', label: 'الأمبير / القطر / النوع', value: '' },
      { key: 'condition', label: 'الحالة', value: 'جديد' },
      { key: 'serial', label: 'كود / سيريال', value: '' },
    ];
  }
  if (c === 'المهندس') {
    return [
      { key: 'engineer', label: 'اسم المهندس', value: n },
      { key: 'voucher', label: 'رقم الإيصال / المرجع', value: '' },
    ];
  }
  return [
    { key: 'spec', label: 'المواصفة / المقاس', value: '' },
    { key: 'notes', label: 'ملاحظات فنية', value: '' },
  ];
}

export function inferUnitFromName(name: string): string {
  if (name.includes('بالتر')) return 'لتر';
  if (name.includes('بالطن')) return 'طن';
  if (name.includes('بالمتر المكعب')) return 'م³';
  if (name.includes('بالمتر')) return 'متر';
  if (name.includes('بالكيلو')) return 'كجم';
  if (name.includes('بالباكو')) return 'باكو';
  if (name.includes('بالواحده')) return 'وحدة';
  return 'قطعة';
}