'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Edit3,
  LayoutGrid,
  List,
  Package,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  ALL_LOCATIONS,
  InventoryItemDetailed,
  LOCATION_LABELS,
  LocationCode,
  MEGA_GROUPS,
  MegaGroupId,
  REQUIREMENTS_TREE,
  StockMovementDetailed,
  StockTxType,
  buildDefaultRequirements,
  generateItemSku,
  getMegaGroupForCategory,
  inferUnitFromName,
} from '@/lib/inventory-schema';
import ItemFormModal from '@/components/inventory/ItemFormModal';
import StockMoveModal from '@/components/inventory/StockMoveModal';

const ITEMS_KEY = 'sites_erp_inventory_v2_items';
const MOVES_KEY = 'sites_erp_inventory_v2_moves';

function totalBalance(item: InventoryItemDetailed): number {
  return ALL_LOCATIONS.reduce(
    (sum, loc) => sum + (Number(item.balances?.[loc]) || 0),
    0
  );
}

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ج.م`;
}

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItemDetailed[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(ITEMS_KEY);
      return raw ? (JSON.parse(raw) as InventoryItemDetailed[]) : [];
    } catch {
      return [];
    }
  });

  const [movements, setMovements] = useState<StockMovementDetailed[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(MOVES_KEY);
      return raw ? (JSON.parse(raw) as StockMovementDetailed[]) : [];
    } catch {
      return [];
    }
  });

  // فلاتر التنظيم
  const [megaGroup, setMegaGroup] = useState<MegaGroupId>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [locationFilter, setLocationFilter] = useState<'all' | LocationCode>(
    'all'
  );
  const [stockFilter, setStockFilter] = useState<'active' | 'all' | 'low'>(
    'all'
  );
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [search, setSearch] = useState('');

  // المودالات ومعاينة الصور
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItemDetailed | null>(
    null
  );
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [moveTargetItem, setMoveTargetItem] =
    useState<InventoryItemDetailed | null>(null);
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    title: string;
  } | null>(null);

  const persistItems = (next: InventoryItemDetailed[]) => {
    setItems(next);
    try {
      window.localStorage.setItem(ITEMS_KEY, JSON.stringify(next));
    } catch {
      // تجاهل
    }
  };

  const persistMovements = (next: StockMovementDetailed[]) => {
    setMovements(next);
    try {
      window.localStorage.setItem(MOVES_KEY, JSON.stringify(next));
    } catch {
      // تجاهل
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>(REQUIREMENTS_TREE.map((g) => g.category));
    items.forEach((it) => set.add(it.category));
    return Array.from(set);
  }, [items]);

  const visibleSubCategories = useMemo(() => {
    if (megaGroup === 'all') return categories;
    const grp = MEGA_GROUPS.find((g) => g.id === megaGroup);
    if (!grp) return categories;
    return categories.filter((c) => grp.categories.includes(c));
  }, [categories, megaGroup]);

  const handleLoadExcelTemplates = () => {
    const existingNames = new Set(
      items.map((i) => `${i.category}::${i.name}`)
    );
    const now = new Date().toISOString();
    const seeded: InventoryItemDetailed[] = [];

    REQUIREMENTS_TREE.forEach((group, gIdx) => {
      group.items.forEach((itemName, iIdx) => {
        const key = `${group.category}::${itemName}`;
        if (existingNames.has(key)) return;
        seeded.push({
          id: `tpl-${gIdx}-${iIdx}-${Date.now()}`,
          sku: generateItemSku(group.category, iIdx),
          category: group.category,
          name: itemName,
          unit: inferUnitFromName(itemName),
          min_stock: 0,
          unit_cost: null,
          image_url: null,
          is_pinned: false,
          requirements: buildDefaultRequirements(group.category, itemName),
          balances: {
            warehouse: 0,
            rig102: 0,
            rig103: 0,
            rig104: 0,
            office: 0,
          },
          updated_at: now,
        });
      });
    });

    if (seeded.length > 0) {
      persistItems([...items, ...seeded]);
    }
  };

  const handleSaveItem = (saved: InventoryItemDetailed) => {
    const exists = items.some((i) => i.id === saved.id);
    const withSku: InventoryItemDetailed = {
      ...saved,
      sku:
        saved.sku ||
        generateItemSku(
          saved.category,
          items.filter((i) => i.category === saved.category).length
        ),
    };
    const next = exists
      ? items.map((i) => (i.id === withSku.id ? withSku : i))
      : [withSku, ...items];
    persistItems(next);
    setEditingItem(null);
  };

  const handleTogglePin = (id: string) => {
    persistItems(
      items.map((it) =>
        it.id === id ? { ...it, is_pinned: !it.is_pinned } : it
      )
    );
  };

  const handleDeleteItem = (id: string) => {
    persistItems(items.filter((i) => i.id !== id));
  };

  const executeStockMove = (payload: {
    itemId: string;
    type: StockTxType;
    quantity: number;
    unitCost: number | null;
    fromLoc: LocationCode;
    toLoc: LocationCode;
    notes: string;
  }): string | null => {
    const item = items.find((i) => i.id === payload.itemId);
    if (!item) return 'الصنف غير موجود.';

    const balances: Record<LocationCode, number> = {
      warehouse: item.balances?.warehouse ?? 0,
      rig102: item.balances?.rig102 ?? 0,
      rig103: item.balances?.rig103 ?? 0,
      rig104: item.balances?.rig104 ?? 0,
      office: item.balances?.office ?? 0,
    };

    if (payload.type === 'IN') {
      balances[payload.toLoc] += payload.quantity;
    } else if (payload.type === 'ISSUE') {
      if (balances[payload.fromLoc] < payload.quantity) {
        return `الرصيد في ${LOCATION_LABELS[payload.fromLoc]} غير كافٍ (${balances[payload.fromLoc]}).`;
      }
      balances[payload.fromLoc] -= payload.quantity;
    } else if (payload.type === 'TRANSFER') {
      if (payload.fromLoc === payload.toLoc) {
        return 'اختر موقعين مختلفين للترحيل.';
      }
      if (balances[payload.fromLoc] < payload.quantity) {
        return `الرصيد في ${LOCATION_LABELS[payload.fromLoc]} غير كافٍ للترحيل (${balances[payload.fromLoc]}).`;
      }
      balances[payload.fromLoc] -= payload.quantity;
      balances[payload.toLoc] += payload.quantity;
    } else if (payload.type === 'ADJUST') {
      balances[payload.toLoc] = payload.quantity;
    }

    const nextCost =
      payload.unitCost !== null ? payload.unitCost : item.unit_cost ?? null;

    const nextItem: InventoryItemDetailed = {
      ...item,
      unit_cost: nextCost,
      balances,
      updated_at: new Date().toISOString(),
    };

    persistItems(items.map((i) => (i.id === item.id ? nextItem : i)));

    const move: StockMovementDetailed = {
      id: `mv-${Date.now()}`,
      period_key: new Date().toISOString().slice(0, 7),
      tx_date: new Date().toISOString().slice(0, 10),
      item_id: item.id,
      item_name: item.name,
      category: item.category,
      type: payload.type,
      quantity: payload.quantity,
      unit_cost: payload.unitCost,
      total_cost:
        payload.unitCost !== null ? payload.unitCost * payload.quantity : null,
      from_location:
        payload.type === 'ISSUE' || payload.type === 'TRANSFER'
          ? payload.fromLoc
          : undefined,
      to_location:
        payload.type === 'IN' ||
        payload.type === 'TRANSFER' ||
        payload.type === 'ADJUST'
          ? payload.toLoc
          : undefined,
      notes: payload.notes || undefined,
    };

    persistMovements([move, ...movements].slice(0, 100));
    return null;
  };

  // الإحصائيات العلوية (KPIs)
  const stats = useMemo(() => {
    let availableCount = 0;
    let lowCount = 0;
    let pricedValue = 0;

    items.forEach((it) => {
      const tot = totalBalance(it);
      if (tot > 0) availableCount += 1;
      if (it.min_stock > 0 && tot <= it.min_stock) lowCount += 1;
      if (it.unit_cost != null && tot > 0) {
        pricedValue += tot * it.unit_cost;
      }
    });

    return {
      totalTemplates: items.length,
      availableCount,
      lowCount,
      pricedValue,
    };
  }, [items]);

  const pinnedItems = useMemo(
    () => items.filter((it) => it.is_pinned),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (
        megaGroup !== 'all' &&
        getMegaGroupForCategory(it.category) !== megaGroup
      ) {
        return false;
      }
      if (selectedCategory !== 'الكل' && it.category !== selectedCategory) {
        return false;
      }
      if (
        locationFilter !== 'all' &&
        (it.balances?.[locationFilter] ?? 0) <= 0
      ) {
        return false;
      }
      const tot = totalBalance(it);
      if (stockFilter === 'active' && tot <= 0) return false;
      if (stockFilter === 'low' && !(it.min_stock > 0 && tot <= it.min_stock)) {
        return false;
      }
      if (q) {
        const reqMatch = (it.requirements || []).some(
          (r) =>
            r.label.toLowerCase().includes(q) || r.value.toLowerCase().includes(q)
        );
        return (
          it.name.toLowerCase().includes(q) ||
          it.category.toLowerCase().includes(q) ||
          (it.sku || '').toLowerCase().includes(q) ||
          reqMatch
        );
      }
      return true;
    });
  }, [
    items,
    megaGroup,
    selectedCategory,
    locationFilter,
    stockFilter,
    search,
  ]);

  const groupedFiltered = useMemo(() => {
    const map = new Map<string, InventoryItemDetailed[]>();
    filteredItems.forEach((it) => {
      const arr = map.get(it.category) || [];
      arr.push(it);
      map.set(it.category, arr);
    });
    return Array.from(map.entries());
  }, [filteredItems]);

  return (
    <div className="space-y-4">
      {/* 1. رأس الصفحة */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            إدارة المخزون والمواقع
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            تنظيم هرمي لملف المتطلبات • أرصدة الحفارات • ترحيل سريع بين المواقع
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {items.length === 0 && (
            <button
              type="button"
              onClick={handleLoadExcelTemplates}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>تحميل قوالب الملف (101 صنف)</span>
            </button>
          )}

          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => {
              setMoveTargetItem(null);
              setMoveModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>حركة / ترحيل</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>صنف جديد</span>
          </button>
        </div>
      </div>

      {/* 2. بطاقات الملخص الـ 4 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90">
          <div className="text-[11px] font-bold text-slate-500">
            إجمالي البنود المُعرّفة
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">
            {stats.totalTemplates}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setStockFilter((prev) => (prev === 'active' ? 'all' : 'active'))
          }
          className={`text-right p-3.5 rounded-2xl border transition-colors ${
            stockFilter === 'active'
              ? 'bg-emerald-50 border-emerald-500'
              : 'bg-white border-slate-200/90 hover:border-emerald-300'
          }`}
        >
          <div className="text-[11px] font-bold text-emerald-700">
            أصناف بها رصيد فعلي
          </div>
          <div className="text-xl font-extrabold text-emerald-800 mt-1">
            {stats.availableCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStockFilter((prev) => (prev === 'low' ? 'all' : 'low'))
          }
          className={`text-right p-3.5 rounded-2xl border transition-colors ${
            stockFilter === 'low'
              ? 'bg-amber-50 border-amber-500'
              : 'bg-white border-slate-200/90 hover:border-amber-300'
          }`}
        >
          <div className="text-[11px] font-bold text-amber-700">
            نواقص تحت الحد الأدنى
          </div>
          <div className="text-xl font-extrabold text-amber-800 mt-1">
            {stats.lowCount}
          </div>
        </button>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90">
          <div className="text-[11px] font-bold text-slate-500">
            قيمة المخزون المُسعّر
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1">
            {formatMoney(stats.pricedValue)}
          </div>
        </div>
      </div>

      {/* 3. شريط المفضلة (الأصناف المثبتة يومياً) */}
      {pinnedItems.length > 0 && (
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 space-y-2">
          <div className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            <span>الأصناف المثبتة (الأكثر حركة)</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {pinnedItems.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => {
                  setMoveTargetItem(it);
                  setMoveModalOpen(true);
                }}
                className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-right transition-colors"
              >
                <div className="text-xs font-extrabold text-slate-900">
                  {it.name}
                </div>
                <div className="text-[10px] text-emerald-700 font-bold">
                  إجمالي: {totalBalance(it)} {it.unit} • اضغط للحركة
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4. شريط التنظيم: المجموعات الـ 4 + الفئات الفرعية + البحث + وضع العرض */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-3">
        {/* المجموعات الكبرى الـ 4 */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setMegaGroup('all');
              setSelectedCategory('الكل');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap border ${
              megaGroup === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            كل المجموعات ({items.length})
          </button>

          {MEGA_GROUPS.map((grp) => (
            <button
              key={grp.id}
              type="button"
              onClick={() => {
                setMegaGroup(grp.id);
                setSelectedCategory('الكل');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap border ${
                megaGroup === grp.id
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {grp.label}
            </button>
          ))}
        </div>

        {/* الفئات الفرعية التابعة للمجموعة المختارة */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-t border-slate-100 pt-2.5">
          {['الكل', ...visibleSubCategories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap border ${
                selectedCategory === cat
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* البحث + فلتر الموقع + فلتر الرصيد + زر تبديل العرض */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
          <div className="relative sm:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
            <input
              placeholder="ابحث بالاسم أو الكود (BRG-01) أو رقم البلية والمقاس..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm"
            />
          </div>

          <select
            aria-label="تصفية حسب الموقع"
            value={locationFilter}
            onChange={(e) =>
              setLocationFilter(e.target.value as 'all' | LocationCode)
            }
            className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold"
          >
            <option value="all">كل المواقع</option>
            {ALL_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                رصيد في: {LOCATION_LABELS[loc]}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب حالة الرصيد"
            value={stockFilter}
            onChange={(e) =>
              setStockFilter(e.target.value as 'active' | 'all' | 'low')
            }
            className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold"
          >
            <option value="all">كل الأصناف ({items.length})</option>
            <option value="active">المتوفر فقط ({stats.availableCount})</option>
            <option value="low">النواقص ({stats.lowCount})</option>
          </select>

          <div className="sm:col-span-2 flex items-center justify-end gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`flex-1 py-1.5 rounded-lg inline-flex items-center justify-center gap-1 text-[11px] font-bold ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500'
              }`}
              title="عرض جدول مضغوط"
            >
              <List className="w-3.5 h-3.5" />
              <span>جدول</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`flex-1 py-1.5 rounded-lg inline-flex items-center justify-center gap-1 text-[11px] font-bold ${
                viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500'
              }`}
              title="عرض بطاقات تفصيلية"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>بطاقات</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5. عرض الأصناف */}
      {groupedFiltered.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200/90 text-center space-y-2">
          <Package className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-600">
            لا توجد أصناف مطابقة للفلتر الحالي.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* الوضع الجدولي المضغوط (بدون توهان) */
        <div className="space-y-3">
          {groupedFiltered.map(([category, catItems]) => (
            <section
              key={category}
              className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between">
                <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {category}
                </h2>
                <span className="text-[11px] font-bold text-emerald-700">
                  {catItems.length} بند
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                      <th className="py-2 px-3 font-bold">الصنف</th>
                      <th className="py-2 px-2 text-center font-bold">مخزن</th>
                      <th className="py-2 px-2 text-center font-bold">102</th>
                      <th className="py-2 px-2 text-center font-bold">103</th>
                      <th className="py-2 px-2 text-center font-bold">104</th>
                      <th className="py-2 px-2 text-center font-bold">office</th>
                      <th className="py-2 px-2 text-center font-extrabold text-slate-800">
                        الإجمالي
                      </th>
                      <th className="py-2 px-3 text-left font-bold">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {catItems.map((it) => {
                      const tot = totalBalance(it);
                      return (
                        <tr key={it.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleTogglePin(it.id)}
                                className="text-slate-300 hover:text-amber-500 shrink-0"
                                title="تثبيت في المفضلة"
                              >
                                <Star
                                  className={`w-3.5 h-3.5 ${
                                    it.is_pinned
                                      ? 'text-amber-500 fill-amber-400'
                                      : ''
                                  }`}
                                />
                              </button>

                              {it.image_url && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewImage({
                                      src: it.image_url!,
                                      title: it.name,
                                    })
                                  }
                                  className="w-9 h-9 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0"
                                  title="تكبير الصورة"
                                >
                                  <img
                                    src={it.image_url}
                                    alt={it.name}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              )}

                              <div>
                                <div className="font-bold text-slate-900">
                                  {it.sku && (
                                    <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                                      {it.sku}
                                    </span>
                                  )}
                                  {it.name}
                                </div>
                                {(it.requirements || []).some((r) =>
                                  r.value.trim()
                                ) && (
                                  <div className="text-[10px] text-slate-500">
                                    {it.requirements
                                      .filter((r) => r.value.trim())
                                      .map((r) => `${r.label}: ${r.value}`)
                                      .join(' • ')}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          {ALL_LOCATIONS.map((loc) => (
                            <td
                              key={loc}
                              className="py-2.5 px-2 text-center font-bold text-slate-700"
                            >
                              {it.balances?.[loc] ?? 0}
                            </td>
                          ))}
                          <td className="py-2.5 px-2 text-center font-extrabold text-emerald-700">
                            {tot} {it.unit}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setMoveTargetItem(it);
                                  setMoveModalOpen(true);
                                }}
                                className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold"
                              >
                                حركة
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(it);
                                  setFormModalOpen(true);
                                }}
                                className="p-1 text-slate-400 hover:text-slate-800"
                                title="تعديل"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(it.id)}
                                className="p-1 text-slate-400 hover:text-rose-600"
                                title="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* وضع البطاقات التفصيلية */
        <div className="space-y-4">
          {groupedFiltered.map(([category, catItems]) => (
            <section
              key={category}
              className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h2 className="text-sm font-extrabold text-slate-900">
                  {category}
                </h2>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg">
                  {catItems.length} صنف
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {catItems.map((it) => (
                  <div
                    key={it.id}
                    className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(it.id)}
                          className="mt-0.5 text-slate-300 hover:text-amber-500"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              it.is_pinned
                                ? 'text-amber-500 fill-amber-400'
                                : ''
                            }`}
                          />
                        </button>

                        {it.image_url && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({
                                src: it.image_url!,
                                title: it.name,
                              })
                            }
                            className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0"
                            title="تكبير الصورة"
                          >
                            <img
                              src={it.image_url}
                              alt={it.name}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        )}

                        <div>
                          <div className="font-extrabold text-sm text-slate-900">
                            {it.sku && (
                              <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                                {it.sku}
                              </span>
                            )}
                            {it.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            الإجمالي: {totalBalance(it)} {it.unit}
                            {it.unit_cost != null
                              ? ` • سعر: ${formatMoney(it.unit_cost)}`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMoveTargetItem(it);
                            setMoveModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                        >
                          حركة
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(it);
                            setFormModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-white"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(it.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-1 text-center">
                      {ALL_LOCATIONS.map((loc) => (
                        <div
                          key={loc}
                          className="bg-white rounded-lg border border-slate-200/70 py-1 px-1"
                        >
                          <div className="text-[9px] text-slate-500">
                            {loc === 'warehouse' ? 'مخزن' : loc}
                          </div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {it.balances?.[loc] ?? 0}
                          </div>
                        </div>
                      ))}
                    </div>

                    {(it.requirements || []).some((r) => r.value.trim()) && (
                      <div className="flex flex-wrap gap-1.5">
                        {it.requirements
                          .filter((r) => r.value.trim())
                          .map((r, i) => (
                            <span
                              key={r.key + i}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700"
                            >
                              {r.label}: {r.value}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 6. سجل الحركات الأخيرة */}
      {movements.length > 0 && (
        <section className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-2.5">
          <h2 className="text-sm font-extrabold text-slate-900">
            سجل الحركات الأخيرة
          </h2>
          <div className="divide-y divide-slate-100">
            {movements.slice(0, 15).map((m) => (
              <div
                key={m.id}
                className="py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-bold text-slate-900">{m.item_name}</span>
                  <span className="mr-2 text-emerald-700 font-bold">
                    {m.type === 'TRANSFER'
                      ? `ترحيل (${m.from_location} → ${m.to_location})`
                      : m.type === 'ISSUE'
                      ? `صرف من ${m.from_location}`
                      : m.type === 'IN'
                      ? `توريد إلى ${m.to_location}`
                      : `جرد ${m.to_location}`}
                  </span>
                  {m.notes && (
                    <span className="mr-2 text-slate-500">— {m.notes}</span>
                  )}
                </div>
                <div className="font-extrabold text-slate-900 shrink-0">
                  {m.quantity}
                  {m.total_cost != null ? ` (${formatMoney(m.total_cost)})` : ''}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* المودالات */}
      {formModalOpen && (
        <ItemFormModal
          initial={editingItem}
          categories={categories}
          onSave={handleSaveItem}
          onClose={() => {
            setFormModalOpen(false);
            setEditingItem(null);
          }}
        />
      )}

      {moveModalOpen && items.length > 0 && (
        <StockMoveModal
          items={items}
          preselectedItem={moveTargetItem}
          onExecute={executeStockMove}
          onClose={() => {
            setMoveModalOpen(false);
            setMoveTargetItem(null);
          }}
        />
      )}

      {/* نافذة تكبير صورة الصنف / البلية */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white p-3 rounded-2xl max-w-md w-full space-y-2"
          >
            <img
              src={previewImage.src}
              alt={previewImage.title}
              className="w-full max-h-[70vh] object-contain rounded-xl bg-slate-50"
            />
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold text-slate-900">
                {previewImage.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}