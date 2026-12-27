'use client';

import React, { useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import {
  ALL_LOCATIONS,
  InventoryItemDetailed,
  LOCATION_LABELS,
  LocationCode,
  StockTxType,
} from '@/lib/inventory-schema';

interface Props {
  items: InventoryItemDetailed[];
  preselectedItem?: InventoryItemDetailed | null;
  defaultType?: StockTxType;
  onExecute: (payload: {
    itemId: string;
    type: StockTxType;
    quantity: number;
    unitCost: number | null;
    fromLoc: LocationCode;
    toLoc: LocationCode;
    notes: string;
  }) => string | null; // ترجع رسالة خطأ أو null عند النجاح
  onClose: () => void;
}

export default function StockMoveModal({
  items,
  preselectedItem,
  defaultType = 'TRANSFER',
  onExecute,
  onClose,
}: Props) {
  const [itemId, setItemId] = useState(
    preselectedItem?.id ?? items[0]?.id ?? ''
  );
  const [type, setType] = useState<StockTxType>(defaultType);
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState('');
  const [fromLoc, setFromLoc] = useState<LocationCode>('warehouse');
  const [toLoc, setToLoc] = useState<LocationCode>('rig102');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const selectedItem = items.find((i) => i.id === itemId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsedQty = Number(qty);
    if (!itemId || !parsedQty || parsedQty <= 0) {
      setError('اختر الصنف وأدخل كمية صحيحة أكبر من صفر.');
      return;
    }

    const parsedCost =
      cost.trim() !== '' ? Math.max(0, Number(cost) || 0) : null;

    const err = onExecute({
      itemId,
      type,
      quantity: parsedQty,
      unitCost: parsedCost,
      fromLoc,
      toLoc,
      notes: notes.trim(),
    });

    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-extrabold text-slate-900 inline-flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-emerald-600" />
            <span>حركة مخزون سريعة</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-800"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* أزرار نوع الحركة */}
        <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-xl">
          {(
            [
              { id: 'IN', label: 'توريد' },
              { id: 'ISSUE', label: 'صرف' },
              { id: 'TRANSFER', label: 'ترحيل' },
              { id: 'ADJUST', label: 'جرد' },
            ] as { id: StockTxType; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setType(tab.id)}
              className={`py-2 rounded-lg text-xs font-extrabold transition-colors ${
                type === tab.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* اختيار الصنف */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            الصنف
          </label>
          <select
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold"
          >
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.sku ? `[${it.sku}] ` : ''}
                {it.name} ({it.category})
              </option>
            ))}
          </select>

          {/* شريط أرصدة الصنف المختار */}
          {selectedItem && (
            <div className="grid grid-cols-5 gap-1 mt-2 text-center">
              {ALL_LOCATIONS.map((loc) => (
                <div
                  key={loc}
                  className="bg-slate-50 border border-slate-200/80 rounded-lg py-1 px-1"
                >
                  <div className="text-[10px] text-slate-500">
                    {loc === 'warehouse' ? 'مخزن' : loc}
                  </div>
                  <div className="text-xs font-extrabold text-slate-900">
                    {selectedItem.balances?.[loc] ?? 0}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* المواقع */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(type === 'ISSUE' || type === 'TRANSFER') && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                من موقع
              </label>
              <select
                value={fromLoc}
                onChange={(e) => setFromLoc(e.target.value as LocationCode)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
              >
                {ALL_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {LOCATION_LABELS[loc]} (
                    {selectedItem?.balances?.[loc] ?? 0})
                  </option>
                ))}
              </select>
            </div>
          )}

          {(type === 'IN' || type === 'TRANSFER' || type === 'ADJUST') && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {type === 'ADJUST' ? 'الموقع المُعدّل' : 'إلى موقع'}
              </label>
              <select
                value={toLoc}
                onChange={(e) => setToLoc(e.target.value as LocationCode)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
              >
                {ALL_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {LOCATION_LABELS[loc]} (
                    {selectedItem?.balances?.[loc] ?? 0})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* الكمية والسعر */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {type === 'ADJUST'
                ? 'الرصيد الفعلي الجديد'
                : `الكمية (${selectedItem?.unit ?? ''})`}
            </label>
            <input
              type="number"
              min={type === 'ADJUST' ? 0 : 0.01}
              step="any"
              required
              placeholder="0"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              سعر الوحدة (اختياري)
            </label>
            <input
              type="number"
              min={0}
              step="any"
              placeholder="بدون سعر"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            />
          </div>
        </div>

        <input
          placeholder="ملاحظة / رقم إذن / اسم المستلم (اختياري)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm"
        />

        {error && (
          <div className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            تأكيد الحركة
          </button>
        </div>
      </form>
    </div>
  );
}