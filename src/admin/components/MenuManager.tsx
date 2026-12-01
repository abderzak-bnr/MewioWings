// src/admin/components/MenuManager.tsx
// Module 2: Menu & Availability Manager (Commercial POS Style, Arabic RTL)

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useLenis } from 'lenis/react';
import {
  Package,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Search,
  Upload,
  X,
  Layers,
  Image as ImageIcon,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { compressImageToWebP } from '../receiptPrinterHelper';

export interface MenuItem {
  id: string | number;
  name_ar: string;
  name?: string;
  price: number;
  category: string;
  image_url?: string | null;
  is_available: boolean;
  description?: string | null;
  sort_order?: number;
}

export interface MenuManagerProps {
  menuItems: MenuItem[];
  loading?: boolean;
  onToggleAvailability: (item: MenuItem) => Promise<void> | void;
  onSaveItem: (itemData: Partial<MenuItem>, isNew: boolean) => Promise<void> | void;
  onDeleteItem: (itemId: string | number) => Promise<void> | void;
  onSeedMenu?: () => Promise<void> | void;
}

export const MENU_CATEGORIES = [
  { key: 'all', label: 'كل الأصناف' },
  { key: 'wing_size', label: 'أحجام الأجنحة', legacyKeys: ['wings_count'] },
  { key: 'coating_sauce', label: 'صوصات الأجنحة' },
  { key: 'dip', label: 'الصوصات الجانبية', legacyKeys: ['dips'] },
  { key: 'side', label: 'الإضافات', legacyKeys: ['sides'] },
  { key: 'ready_box', label: 'الوجبات الجاهزة', legacyKeys: ['ready_boxes'] },
];

export const MenuManager: React.FC<MenuManagerProps> = ({
  menuItems,
  loading = false,
  onToggleAvailability,
  onSaveItem,
  onDeleteItem,
  onSeedMenu,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const [formNameAr, setFormNameAr] = useState('');
  const [formCategory, setFormCategory] = useState('wing_size');
  const [formPrice, setFormPrice] = useState<number | string>(0);
  const [formDescription, setFormDescription] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lenis = useLenis();

  useEffect(() => {
    if (isModalOpen || deleteConfirmId) {
      lenis?.stop();
    } else {
      lenis?.start();
    }
    return () => {
      lenis?.start();
    };
  }, [isModalOpen, deleteConfirmId, lenis]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: menuItems.length };
    MENU_CATEGORIES.forEach((cat) => {
      if (cat.key === 'all') return;
      const count = menuItems.filter(
        (it) => it.category === cat.key || (cat.legacyKeys && cat.legacyKeys.includes(it.category))
      ).length;
      counts[cat.key] = count;
    });
    return counts;
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      if (selectedCategory !== 'all') {
        const catConfig = MENU_CATEGORIES.find((c) => c.key === selectedCategory);
        const matchesCategory =
          item.category === selectedCategory ||
          (catConfig?.legacyKeys && catConfig.legacyKeys.includes(item.category));
        if (!matchesCategory) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const nameMatch = (item.name_ar || item.name || '').toLowerCase().includes(q);
        const catMatch = (item.category || '').toLowerCase().includes(q);
        if (!nameMatch && !catMatch) return false;
      }

      return true;
    });
  }, [menuItems, selectedCategory, searchQuery]);

  const handleOpenAddModal = (presetCategory?: string) => {
    setEditingItem(null);
    setFormNameAr('');
    setFormCategory(presetCategory && presetCategory !== 'all' ? presetCategory : 'wing_size');
    setFormPrice(0);
    setFormDescription('');
    setFormImageUrl('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setFormNameAr(item.name_ar || item.name || '');
    setFormCategory(item.category || 'wing_size');
    setFormPrice(item.price || 0);
    setFormDescription(item.description || '');
    setFormImageUrl(item.image_url || '');
    setIsModalOpen(true);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!file.type.startsWith('image/')) {
      alert('يرجى اختيار ملف صورة صالح (PNG, JPG, WebP)');
      return;
    }

    setIsUploadingImage(true);
    try {
      const webpBlob = await compressImageToWebP(file);
      const fileName = `menu_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.webp`;

      const { error } = await supabase.storage
        .from('menu-images')
        .upload(fileName, webpBlob, {
          contentType: 'image/webp',
          upsert: true,
        });

      if (error) {
        throw error;
      }

      const { data: publicUrlData } = supabase.storage
        .from('menu-images')
        .getPublicUrl(fileName);

      if (publicUrlData?.publicUrl) {
        setFormImageUrl(publicUrlData.publicUrl);
      }
    } catch (err: any) {
      console.warn('Supabase storage upload error:', err);
      try {
        const previewUrl = URL.createObjectURL(file);
        setFormImageUrl(previewUrl);
        alert('تم تعيين المعاينة المحلية للصورة (تعذر رفعها إلى Supabase Storage)');
      } catch {
        alert('تعذر معالجة الصورة: ' + (err.message || String(err)));
      }
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNameAr.trim()) {
      alert('يرجى إدخال اسم الصنف باللغة العربية');
      return;
    }

    setFormSubmitting(true);
    try {
      const payload: Partial<MenuItem> = {
        name_ar: formNameAr.trim(),
        category: formCategory,
        price: Number(formPrice) || 0,
        description: formDescription.trim() || null,
        image_url: formImageUrl.trim() || null,
      };

      if (editingItem) {
        payload.id = editingItem.id;
        await onSaveItem(payload, false);
      } else {
        payload.id = `${formCategory}_${Date.now()}`;
        payload.is_available = true;
        await onSaveItem(payload, true);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      console.error('Error saving item:', err);
      alert('تعذر حفظ الصنف: ' + (err.message || String(err)));
    } finally {
      setFormSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-4" dir="rtl">
      {/* Header Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Package strokeWidth={1.75} className="w-5 h-5 text-slate-700" />
            <span>إدارة القائمة وتوفر الأصناف</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تحديث فوري للأسعار والصور وحالة التوفر على المتجر.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onSeedMenu && menuItems.length === 0 && (
            <button
              type="button"
              onClick={onSeedMenu}
              disabled={loading}
              className="min-h-[44px] px-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs rounded-lg flex items-center gap-2 transition-colors"
            >
              <RefreshCw strokeWidth={1.75} className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>مزامنة القائمة الأولية</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              handleOpenAddModal(selectedCategory !== 'all' ? selectedCategory : 'wing_size')
            }
            className="min-h-[44px] px-4 bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <Plus strokeWidth={1.75} className="w-4 h-4" />
            <span>إضافة صنف</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs & Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {MENU_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.key;
            const count = categoryCounts[cat.key] || 0;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-2 border transition-colors ${
                  isActive
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`tabular-nums px-1.5 py-0.5 rounded text-[11px] font-extrabold ${
                    isActive ? 'bg-red-700 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            strokeWidth={1.75}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في أصناف القائمة..."
            className="w-full min-h-[44px] pr-10 pl-9 rounded-lg bg-white border border-slate-200 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 w-7 h-7 flex items-center justify-center rounded-md"
            >
              <X strokeWidth={1.75} className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Menu Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-slate-200 rounded-lg" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              </div>
              <div className="h-10 bg-slate-100 rounded-lg" />
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mb-3">
            <Layers strokeWidth={1.75} className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 mb-1">لا توجد أصناف مطابقة</h3>
          <p className="text-xs text-slate-500 mb-4">
            {searchQuery
              ? 'لم يتم العثور على أصناف تطابق البحث المحدد.'
              : 'هذا القسم لا يحتوي على أي أصناف حالياً.'}
          </p>
          <button
            type="button"
            onClick={() =>
              handleOpenAddModal(selectedCategory !== 'all' ? selectedCategory : 'wing_size')
            }
            className="min-h-[44px] px-4 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg transition-colors"
          >
            إضافة صنف جديد
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredItems.map((item) => {
            const isAvailable = item.is_available !== false;
            return (
              <div
                key={item.id}
                className={`bg-white border rounded-xl p-4 flex flex-col justify-between transition-colors ${
                  isAvailable ? 'border-slate-200' : 'border-slate-200 bg-slate-50/70 opacity-80'
                }`}
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="relative w-14 h-14 rounded-lg bg-slate-50 border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name_ar}
                        className="w-full h-full object-contain"
                        onError={(e: any) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    ) : (
                      <Package strokeWidth={1.75} className="w-6 h-6 text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {item.name_ar || item.name}
                    </h3>
                    <div className="tabular-nums text-sm font-extrabold text-slate-900 mt-0.5">
                      {item.price > 0 ? (
                        <>
                          {item.price.toLocaleString('fr-DZ')}{' '}
                          <span className="text-xs font-semibold text-slate-500">دج</span>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-emerald-700">مشمول / مجاني</span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Controls */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isAvailable}
                    onClick={() => onToggleAvailability(item)}
                    className={`min-h-[44px] px-3 rounded-lg border text-xs font-bold flex items-center gap-2 transition-colors ${
                      isAvailable
                        ? 'bg-[#ECFDF5] border-emerald-200 text-[#047857] hover:bg-emerald-100/70'
                        : 'bg-[#FEF2F2] border-red-200 text-[#DC2626] hover:bg-red-100/70'
                    }`}
                  >
                    <span
                      className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                        isAvailable ? 'bg-emerald-600 justify-start' : 'bg-red-500 justify-end'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full bg-white block" />
                    </span>
                    <span>{isAvailable ? 'متوفر' : 'غير متوفر'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(item)}
                      aria-label="تعديل الصنف"
                      title="تعديل الصنف"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 rounded-lg border border-slate-200 transition-colors"
                    >
                      <Pencil strokeWidth={1.75} className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(item.id)}
                      aria-label="حذف الصنف"
                      title="حذف الصنف"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-white hover:bg-red-50 text-slate-500 hover:text-red-600 rounded-lg border border-slate-200 hover:border-red-200 transition-colors"
                    >
                      <Trash2 strokeWidth={1.75} className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit / Add Item Modal */}
      {isModalOpen && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 my-8 shadow-lg"
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingItem ? 'تعديل الصنف' : 'إضافة صنف جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="إغلاق"
                className="min-h-[36px] min-w-[36px] text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 flex items-center justify-center"
              >
                <X strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  اسم الصنف بالعربية <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formNameAr}
                  onChange={(e) => setFormNameAr(e.target.value)}
                  placeholder="مثال: 9 قطع أجنحة بافالو"
                  className="w-full min-h-[44px] px-3.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-sm focus:bg-white focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">القسم</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-sm focus:bg-white focus:border-red-600 focus:outline-none"
                  >
                    <option value="wing_size">أحجام الأجنحة</option>
                    <option value="coating_sauce">صوصات الأجنحة</option>
                    <option value="dip">الصوصات الجانبية</option>
                    <option value="side">الإضافات</option>
                    <option value="ready_box">الوجبات الجاهزة</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">السعر (دج)</label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-sm tabular-nums focus:bg-white focus:border-red-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  الوصف أو الملاحظات (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="محتويات الوجبة أو مكونات الصوص..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-sm focus:bg-white focus:border-red-600 focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">صورة الصنف</label>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {formImageUrl ? (
                      <img
                        src={formImageUrl}
                        alt="معاينة الصورة"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <ImageIcon strokeWidth={1.75} className="w-6 h-6 text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full min-h-[44px] px-3 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-lg border border-slate-200 flex items-center justify-center gap-2 transition-colors"
                    >
                      <Upload strokeWidth={1.75} className="w-4 h-4 text-slate-500" />
                      <span>
                        {isUploadingImage ? 'جارٍ المعالجة والرفع...' : 'رفع صورة مضغوطة (WebP)'}
                      </span>
                    </button>

                    <input
                      type="text"
                      value={formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      dir="ltr"
                      placeholder="/images/wings-crispy-6.png"
                      className="w-full min-h-[38px] px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs font-mono focus:bg-white focus:border-red-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="flex-1 min-h-[44px] bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-lg transition-colors"
                >
                  {formSubmitting ? 'جارٍ الحفظ...' : editingItem ? 'حفظ التعديلات' : 'إضافة الصنف'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm rounded-lg transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overscroll-contain"
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 space-y-4 text-right shadow-lg"
            dir="rtl"
          >
            <div className="w-11 h-11 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 strokeWidth={1.75} className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="text-base font-bold text-slate-900">تأكيد حذف الصنف</h4>
              <p className="text-xs text-slate-500">
                سيتم حذف هذا الصنف نهائياً من قاعدة بيانات المتجر.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const id = deleteConfirmId;
                  setDeleteConfirmId(null);
                  if (id) await onDeleteItem(id);
                }}
                className="flex-1 min-h-[44px] bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm rounded-lg transition-colors"
              >
                حذف الصنف
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 min-h-[44px] bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm rounded-lg transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MenuManager;
