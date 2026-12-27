'use client';

import React, { useState } from 'react';
import { Camera, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import {
  ALL_LOCATIONS,
  InventoryItemDetailed,
  ItemRequirementField,
  LOCATION_LABELS,
  LocationCode,
  buildDefaultRequirements,
} from '@/lib/inventory-schema';

interface Props {
  initial?: InventoryItemDetailed | null;
  categories: string[];
  onSave: (item: InventoryItemDetailed) => void;
  onClose: () => void;
}

function compressImageToDataUrl(file: File, maxSide = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = String(reader.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ItemFormModal({
  initial,
  categories,
  onSave,
  onClose,
}: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(
    initial?.category ?? categories[0] ?? 'البلي'
  );
  const [customCategory, setCustomCategory] = useState('');
  const [unit, setUnit] = useState(initial?.unit ?? 'قطعة');
  const [minStock, setMinStock] = useState(String(initial?.min_stock ?? 0));
  const [imageUrl, setImageUrl] = useState<string>(initial?.image_url ?? '');

  const [hasPrice, setHasPrice] = useState(
    initial?.unit_cost !== undefined && initial?.unit_cost !== null
  );
  const [unitCost, setUnitCost] = useState(
    initial?.unit_cost != null ? String(initial.unit_cost) : ''
  );

  const [balances, setBalances] = useState<Record<LocationCode, number>>(
    initial?.balances ?? {
      warehouse: 0,
      rig102: 0,
      rig103: 0,
      rig104: 0,
      office: 0,
    }
  );

  const [requirements, setRequirements] = useState<ItemRequirementField[]>(
    initial?.requirements?.length
      ? initial.requirements
      : buildDefaultRequirements(initial?.category ?? categories[0] ?? 'البلي', '')
  );

  const [newReqLabel, setNewReqLabel] = useState('');
  const [newReqValue, setNewReqValue] = useState('');

  const handleCategoryChange = (nextCat: string) => {
    setCategory(nextCat);
    if (!initial) {
      setRequirements(buildDefaultRequirements(nextCat, name));
    }
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageUrl(compressed);
    } catch {
      // تجاهل
    }
  };

  const addRequirementField = () => {
    const label = newReqLabel.trim();
    if (!label) return;
    setRequirements((prev) => [
      ...prev,
      {
        key: `req-${Date.now()}`,
        label,
        value: newReqValue.trim(),
      },
    ]);
    setNewReqLabel('');
    setNewReqValue('');
  };

  const updateReqValue = (idx: number, value: string) => {
    setRequirements((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, value } : r))
    );
  };

  const removeReqField = (idx: number) => {
    setRequirements((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const finalCategory = (customCategory.trim() || category).trim();
    const parsedCost =
      hasPrice && unitCost.trim() !== ''
        ? Math.max(0, Number(unitCost) || 0)
        : null;

    onSave({
      id: initial?.id ?? `inv-${Date.now()}`,
      sku: initial?.sku,
      category: finalCategory,
      name: name.trim(),
      unit: unit.trim() || 'قطعة',
      min_stock: Math.max(0, Number(minStock) || 0),
      unit_cost: parsedCost,
      image_url: imageUrl.trim() || null,
      is_pinned: initial?.is_pinned ?? false,
      requirements: requirements.filter((r) => r.label.trim() !== ''),
      balances,
      updated_at: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-extrabold text-slate-900">
            {initial ? 'تعديل صنف ومواصفاته' : 'إضافة صنف جديد للمخزون'}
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

        {/* صورة البلية / الصنف */}
        <div className="flex items-center gap-3 p-3 rounded-2xl border border-slate-200/80 bg-slate-50/70">
          {imageUrl ? (
            <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0">
              <img
                src={imageUrl}
                alt={name || 'صورة الصنف'}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setImageUrl('')}
                className="absolute top-0.5 left-0.5 p-0.5 rounded-md bg-rose-600 text-white"
                title="حذف الصورة"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400 shrink-0">
              <Camera className="w-6 h-6" />
            </div>
          )}

          <div className="flex-1 space-y-1.5">
            <div className="text-xs font-extrabold text-slate-800">
              صورة الصنف / البلية (اختياري)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-400 text-xs font-bold text-slate-700 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 text-emerald-600" />
                <span>اختر صورة أو صوّر بالكاميرا</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="اسم الصنف (مثال: بلية رولمان بلي 6308)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
          />
          <input
            placeholder="الوحدة (قطعة / لتر / طن / باكو)"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />

          <select
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            placeholder="أو اكتب تصنيفاً جديداً"
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />

          <input
            type="number"
            min={0}
            placeholder="الحد الأدنى للتنبيه"
            value={minStock}
            onChange={(e) => setMinStock(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />

          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50">
            <input
              id="inv-has-price"
              type="checkbox"
              checked={hasPrice}
              onChange={(e) => setHasPrice(e.target.checked)}
              className="w-4 h-4 accent-emerald-600"
            />
            <label
              htmlFor="inv-has-price"
              className="text-xs font-bold text-slate-700"
            >
              سعر اختياري
            </label>
            {hasPrice && (
              <input
                type="number"
                min={0}
                placeholder="السعر"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                className="mr-auto w-28 px-2 py-1 rounded-lg border border-slate-200 bg-white text-sm font-bold"
              />
            )}
          </div>
        </div>

        {/* المواصفات والمتطلبات الخاصة بالصنف */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="text-xs font-bold text-slate-800">
            رقم ومقاس ومواصفات الصنف
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {requirements.map((req, idx) => (
              <div
                key={req.key + idx}
                className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-200/80"
              >
                <span className="text-[11px] font-bold text-slate-600 shrink-0">
                  {req.label}:
                </span>
                <input
                  value={req.value}
                  onChange={(e) => updateReqValue(idx, e.target.value)}
                  placeholder="أدخل القيمة"
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeReqField(idx)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                  aria-label="حذف متطلب"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              placeholder="اسم متطلب إضافي (مثال: مكان التركيب)"
              value={newReqLabel}
              onChange={(e) => setNewReqLabel(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
            />
            <input
              placeholder="قيمة المتطلب"
              value={newReqValue}
              onChange={(e) => setNewReqValue(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
            />
            <button
              type="button"
              onClick={addRequirementField}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة</span>
            </button>
          </div>
        </div>

        {/* أرصدة المواقع */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="text-xs font-bold text-slate-800">
            أرصدة المواقع والمخزن
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {ALL_LOCATIONS.map((loc) => (
              <div
                key={loc}
                className="bg-slate-50 p-2 rounded-xl border border-slate-200/80"
              >
                <label className="block text-[11px] font-bold text-slate-600 mb-1 truncate">
                  {LOCATION_LABELS[loc]}
                </label>
                <input
                  type="number"
                  min={0}
                  value={balances[loc] ?? 0}
                  onChange={(e) =>
                    setBalances((prev) => ({
                      ...prev,
                      [loc]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-bold"
                />
              </div>
            ))}
          </div>
        </div>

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
            حفظ الصنف
          </button>
        </div>
      </form>
    </div>
  );
}