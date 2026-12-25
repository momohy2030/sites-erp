'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Edit3,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ALL_LOCATIONS,
  InventoryItemDetailed,
  LOCATION_LABELS,
  LocationCode,
  REQUIREMENTS_TREE,
  StockMovementDetailed,
  StockTxType,
  buildDefaultRequirements,
  inferUnitFromName,
} from '@/lib/inventory-schema';
import ItemFormModal from '@/components/inventory/ItemFormModal';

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

  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [locationFilter, setLocationFilter] = useState<'all' | LocationCode>(
    'all'
  );
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItemDetailed | null>(
    null
  );

  // نموذج الحركة السريعة (توريد / صرف / ترحيل / تسوية)
  const [txItemId, setTxItemId] = useState('');
  const [txType, setTxType] = useState<StockTxType>('TRANSFER');
  const [txQty, setTxQty] = useState('');
  const [txCost, setTxCost] = useState('');
  const [fromLoc, setFromLoc] = useState<LocationCode>('rig102');
  const [toLoc, setToLoc] = useState<LocationCode>('rig103');
  const [txNotes, setTxNotes] = useState('');
  const [txError, setTxError] = useState('');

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
          category: group.category,
          name: itemName,
          unit: inferUnitFromName(itemName),
          min_stock: 0,
          unit_cost: null,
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
    const next = exists
      ? items.map((i) => (i.id === saved.id ? saved : i))
      : [saved, ...items];
    persistItems(next);
    setEditingItem(null);
  };

  const handleDeleteItem = (id: string) => {
    persistItems(items.filter((i) => i.id !== id));
    if (txItemId === id) setTxItemId('');
  };

  const handleMovement = (e: React.FormEvent) => {
    e.preventDefault();
    setTxError('');

    const targetId = txItemId || items[0]?.id;
    const qty = Number(txQty);
    const item = items.find((i) => i.id === targetId);
    if (!item || !qty || qty <= 0) {
      setTxError('اختر الصنف وأدخل كمية صحيحة.');
      return;
    }

    const balances: Record<LocationCode, number> = {
      warehouse: item.balances?.warehouse ?? 0,
      rig102: item.balances?.rig102 ?? 0,
      rig103: item.balances?.rig103 ?? 0,
      rig104: item.balances?.rig104 ?? 0,
      office: item.balances?.office ?? 0,
    };

    if (txType === 'IN') {
      balances[toLoc] += qty;
    } else if (txType === 'ISSUE') {
      if (balances[fromLoc] < qty) {
        setTxError(`الرصيد في ${LOCATION_LABELS[fromLoc]} غير كافٍ.`);
        return;
      }
      balances[fromLoc] -= qty;
    } else if (txType === 'TRANSFER') {
      if (fromLoc === toLoc) {
        setTxError('اختر موقعين مختلفين للترحيل.');
        return;
      }
      if (balances[fromLoc] < qty) {
        setTxError(`الرصيد في ${LOCATION_LABELS[fromLoc]} غير كافٍ للترحيل.`);
        return;
      }
      balances[fromLoc] -= qty;
      balances[toLoc] += qty;
    } else if (txType === 'ADJUST') {
      balances[toLoc] = qty;
    }

    const parsedCost =
      txCost.trim() !== '' ? Math.max(0, Number(txCost) || 0) : item.unit_cost;

    const nextItem: InventoryItemDetailed = {
      ...item,
      unit_cost: parsedCost ?? null,
      balances,
      updated_at: new Date().toISOString(),
    };

    persistItems(items.map((i) => (i.id === item.id ? nextItem : i)));

    const moveCost =
      txCost.trim() !== '' ? Math.max(0, Number(txCost) || 0) : null;

    const move: StockMovementDetailed = {
      id: `mv-${Date.now()}`,
      period_key: new Date().toISOString().slice(0, 7),
      tx_date: new Date().toISOString().slice(0, 10),
      item_id: item.id,
      item_name: item.name,
      category: item.category,
      type: txType,
      quantity: qty,
      unit_cost: moveCost,
      total_cost: moveCost != null ? moveCost * qty : null,
      from_location:
        txType === 'ISSUE' || txType === 'TRANSFER' ? fromLoc : undefined,
      to_location:
        txType === 'IN' || txType === 'TRANSFER' || txType === 'ADJUST'
          ? toLoc
          : undefined,
      notes: txNotes.trim() || undefined,
    };

    persistMovements([move, ...movements].slice(0, 80));
    setTxQty('');
    setTxCost('');
    setTxNotes('');
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (selectedCategory !== 'الكل' && it.category !== selectedCategory) {
        return false;
      }
      if (locationFilter !== 'all' && (it.balances?.[locationFilter] ?? 0) <= 0) {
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
          reqMatch
        );
      }
      return true;
    });
  }, [items, selectedCategory, locationFilter, search]);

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
    <div className="space-y-5">
      {/* رأس الصفحة */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            المخزون وتوزيع المواقع
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            مقسم حسب ملف المتطلبات مع أرصدة لكل موقع، ترحيل بين المواقع، ومتطلبات خاصة لكل صنف
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadExcelTemplates}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            <span>تحميل قوالب الملف (20 فئة)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة صنف</span>
          </button>
        </div>
      </div>

      {/* نموذج الحركة: توريد / صرف / ترحيل / تسوية */}
      <form
        onSubmit={handleMovement}
        className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 inline-flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-emerald-700" />
            <span>حركة مخزون (توريد / صرف / ترحيل بين المواقع)</span>
          </h2>
          {txError && (
            <span className="text-xs font-bold text-rose-600">{txError}</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <select
            aria-label="الصنف"
            value={txItemId || items[0]?.id || ''}
            onChange={(e) => setTxItemId(e.target.value)}
            className="lg:col-span-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold"
          >
            {items.length === 0 ? (
              <option value="">حمّل القوالب أو أضف صنفاً</option>
            ) : (
              items.map((it) => (
                <option key={it.id} value={it.id}>
                  [{it.category}] {it.name} (إجمالي: {totalBalance(it)})
                </option>
              ))
            )}
          </select>

          <select
            aria-label="نوع الحركة"
            value={txType}
            onChange={(e) => setTxType(e.target.value as StockTxType)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold"
          >
            <option value="TRANSFER">ترحيل بين موقعين</option>
            <option value="ISSUE">صرف لموقع</option>
            <option value="IN">توريد للمخزن</option>
            <option value="ADJUST">تسوية رصيد موقع</option>
          </select>

          {(txType === 'ISSUE' || txType === 'TRANSFER') && (
            <select
              aria-label="من موقع"
              value={fromLoc}
              onChange={(e) => setFromLoc(e.target.value as LocationCode)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold"
            >
              {ALL_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  من: {LOCATION_LABELS[loc]}
                </option>
              ))}
            </select>
          )}

          {(txType === 'IN' || txType === 'TRANSFER' || txType === 'ADJUST') && (
            <select
              aria-label="إلى موقع"
              value={toLoc}
              onChange={(e) => setToLoc(e.target.value as LocationCode)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold"
            >
              {ALL_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  إلى: {LOCATION_LABELS[loc]}
                </option>
              ))}
            </select>
          )}

          <input
            type="number"
            min={0.01}
            step="any"
            placeholder={txType === 'ADJUST' ? 'الرصيد الجديد' : 'الكمية'}
            value={txQty}
            onChange={(e) => setTxQty(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold"
          />

          <input
            type="number"
            min={0}
            step="any"
            placeholder="سعر اختياري"
            value={txCost}
            onChange={(e) => setTxCost(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            placeholder="ملاحظة / رقم إذن الترحيل (اختياري)"
            value={txNotes}
            onChange={(e) => setTxNotes(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm"
          />
          <button
            type="submit"
            disabled={items.length === 0}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shrink-0"
          >
            تنفيذ الحركة
          </button>
        </div>
      </form>

      {/* البحث والفلاتر */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            <input
              placeholder="ابحث باسم الصنف أو الفئة أو متطلب خاص..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <select
            aria-label="تصفية حسب الموقع"
            value={locationFilter}
            onChange={(e) =>
              setLocationFilter(e.target.value as 'all' | LocationCode)
            }
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
          >
            <option value="all">كل المواقع</option>
            {ALL_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                متوفر في: {LOCATION_LABELS[loc]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['الكل', ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border ${
                selectedCategory === cat
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* الأصناف مقسمة حسب التصنيف */}
      {groupedFiltered.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200/90 text-center space-y-2">
          <Package className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-600">
            لا توجد أصناف مطابقة. اضغط «تحميل قوالب الملف» أو «إضافة صنف».
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedFiltered.map(([category, catItems]) => (
            <section
              key={category}
              className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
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
                      <div>
                        <div className="font-extrabold text-sm text-slate-900">
                          {it.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          الإجمالي: {totalBalance(it)} {it.unit}
                          {it.unit_cost != null
                            ? ` • سعر: ${formatMoney(it.unit_cost)}`
                            : ' • بدون سعر محدد'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(it);
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-emerald-700"
                          aria-label="تعديل الصنف"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(it.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-rose-600"
                          aria-label="حذف الصنف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* أرصدة المواقع */}
                    <div className="grid grid-cols-5 gap-1 text-center">
                      {ALL_LOCATIONS.map((loc) => (
                        <div
                          key={loc}
                          className="bg-white rounded-lg border border-slate-200/70 py-1 px-1"
                        >
                          <div className="text-[9px] text-slate-500 truncate">
                            {loc === 'warehouse' ? 'مخزن' : loc}
                          </div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {it.balances?.[loc] ?? 0}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* المتطلبات الخاصة */}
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

      {/* سجل الحركات الأخيرة */}
      {movements.length > 0 && (
        <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 space-y-2.5">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            سجل حركات التوريد والصرف والترحيل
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
                      : `تسوية ${m.to_location}`}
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

      {modalOpen && (
        <ItemFormModal
          initial={editingItem}
          categories={categories}
          onSave={handleSaveItem}
          onClose={() => {
            setModalOpen(false);
            setEditingItem(null);
          }}
        />
      )}
    </div>
  );
}