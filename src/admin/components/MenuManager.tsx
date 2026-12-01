// src/admin/components/MenuManager.tsx
// Module 2: Menu & Availability Manager (Warm Commercial Palette, Arabic RTL)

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
  Check,
  AlertTriangle,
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

  const visibleMenuItems = useMemo(
    () => menuItems.filter((it) => it.category !== 'promo_code'),
    [menuItems]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: visibleMenuItems.length };
    MENU_CATEGORIES.forEach((cat) => {
      if (cat.key === 'all') return;
      const count = visibleMenuItems.filter(
        (it) => it.category === cat.key || (cat.legacyKeys && cat.legacyKeys.includes(it.category))
      ).length;
      counts[cat.key] = count;
    });
    return counts;
  }, [visibleMenuItems]);

  const filteredItems = useMemo(() => {
    return visibleMenuItems.filter((item) => {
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
    <div className="w-full space-y-5" dir="rtl">
      {/* Header Strip */}
      <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#121721] flex items-center gap-2">
            <Package strokeWidth={1.75} className="w-5 h-5 text-[#C2410C]" />
            <span>إدارة القائمة وتوفر الأصناف</span>
          </h2>
          <p className="text-xs text-[#4B5563] mt-0.5">
            تحديث فوري للأسعار والصور وحالة التوفر على المتجر.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onSeedMenu && menuItems.length === 0 && (
            <button
              type="button"
              onClick={onSeedMenu}
              disabled={loading}
              className="min-h-[44px] px-3.5 bg-[#FFFFFF] hover:bg-[#F8F7F4] border-[1.5px] border-[#D6D3CD] text-[#121721] font-bold text-xs rounded-lg flex items-center gap-2 transition-colors"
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
            className="min-h-[44px] px-4 bg-[#C2410C] hover:bg-[#9A3412] text-[#FFFFFF] font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <Plus strokeWidth={1.75} className="w-4 h-4" />
            <span>إضافة صنف</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs & Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {MENU_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.key;
            const count = categoryCounts[cat.key] || 0;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-2 border-[1.5px] transition-colors ${
                  isActive
                    ? 'bg-[#C2410C] border-[#C2410C] text-[#FFFFFF]'
                    : 'bg-[#FFFFFF] hover:bg-[#F8F7F4] text-[#4B5563] hover:text-[#121721] border-[#D6D3CD]'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`tabular-nums px-1.5 py-0.5 rounded text-[11px] font-extrabold ${
                    isActive
                      ? 'bg-[#9A3412] text-[#FFFFFF]'
                      : 'bg-[#F8F7F4] text-[#121721] border border-[#D6D3CD]'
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
            className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5563] pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في أصناف القائمة..."
            className="w-full min-h-[44px] pr-10 pl-9 rounded-lg bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] text-[#121721] text-sm placeholder:text-[#4B5563]/70 focus:outline-none focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#4B5563] hover:text-[#121721] w-7 h-7 flex items-center justify-center rounded-md"
            >
              <X strokeWidth={1.75} className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Menu Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl p-4 animate-pulse space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[#E5E7EB] rounded-lg" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 bg-[#E5E7EB] rounded w-3/4" />
                  <div className="h-3 bg-[#F3F4F6] rounded w-1/2" />
                </div>
              </div>
              <div className="h-10 bg-[#F8F7F4] rounded-lg" />
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-xl bg-[#F8F7F4] border border-[#D6D3CD] flex items-center justify-center text-[#4B5563] mb-3">
            <Layers strokeWidth={1.75} className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#121721] mb-1">لا توجد أصناف مطابقة</h3>
          <p className="text-xs text-[#4B5563] mb-4">
            {searchQuery
              ? 'لم يتم العثور على أصناف تطابق البحث المحدد.'
              : 'هذا القسم لا يحتوي على أي أصناف حالياً.'}
          </p>
          <button
            type="button"
            onClick={() =>
              handleOpenAddModal(selectedCategory !== 'all' ? selectedCategory : 'wing_size')
            }
            className="min-h-[44px] px-4 bg-[#C2410C] hover:bg-[#9A3412] text-[#FFFFFF] font-bold text-xs rounded-lg transition-colors"
          >
            إضافة صنف جديد
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredItems.map((item) => {
            const isAvailable = item.is_available !== false;
            return (
              <div
                key={item.id}
                className={`bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] hover:shadow-[0_6px_16px_rgba(18,23,33,0.11)] rounded-xl p-4 flex flex-col justify-between transition-shadow ${
                  isAvailable ? '' : 'opacity-80'
                }`}
              >
                <div className="flex items-start gap-3 pb-3 border-b border-[#E5E7EB]">
                  <div className="relative w-14 h-14 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] p-1 flex items-center justify-center shrink-0 overflow-hidden">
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
                      <Package strokeWidth={1.75} className="w-6 h-6 text-[#4B5563]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-[#121721] truncate">
                      {item.name_ar || item.name}
                    </h3>
                    <div className="tabular-nums text-sm font-extrabold text-[#121721] mt-0.5">
                      {item.price > 0 ? (
                        <>
                          {item.price.toLocaleString('fr-DZ')}{' '}
                          <span className="text-xs font-semibold text-[#4B5563]">دج</span>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-[#15803D]">مشمول / مجاني</span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-xs text-[#4B5563] line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Controls */}
                <div className="pt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isAvailable}
                    onClick={() => onToggleAvailability(item)}
                    className={`min-h-[44px] px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      isAvailable
                        ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D] hover:bg-[#BBF7D0]'
                        : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FECACA]'
                    }`}
                  >
                    {isAvailable ? (
                      <Check strokeWidth={2} className="w-3.5 h-3.5 text-[#16A34A]" />
                    ) : (
                      <AlertTriangle strokeWidth={1.75} className="w-3.5 h-3.5 text-[#DC2626]" />
                    )}
                    <span>{isAvailable ? 'متوفر' : 'غير متوفر'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(item)}
                      aria-label="تعديل الصنف"
                      title="تعديل الصنف"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#FFFFFF] hover:bg-[#F8F7F4] text-[#4B5563] hover:text-[#121721] rounded-lg border-[1.5px] border-[#D6D3CD] transition-colors"
                    >
                      <Pencil strokeWidth={1.75} className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(item.id)}
                      aria-label="حذف الصنف"
                      title="حذف الصنف"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#FFFFFF] hover:bg-[#FEE2E2] text-[#4B5563] hover:text-[#DC2626] rounded-lg border-[1.5px] border-[#D6D3CD] hover:border-[#FCA5A5] transition-colors"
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
          className="fixed inset-0 z-50 bg-[#121721]/50 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div
            className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 my-8 shadow-xl"
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-base font-bold text-[#121721]">
                {editingItem ? 'تعديل الصنف' : 'إضافة صنف جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="إغلاق"
                className="min-h-[36px] min-w-[36px] text-[#4B5563] hover:text-[#121721] rounded-lg hover:bg-[#F8F7F4] flex items-center justify-center"
              >
                <X strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#121721] mb-1.5">
                  اسم الصنف بالعربية <span className="text-[#C2410C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formNameAr}
                  onChange={(e) => setFormNameAr(e.target.value)}
                  placeholder="مثال: 9 قطع أجنحة بافالو"
                  className="w-full min-h-[44px] px-3.5 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] text-sm focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#121721] mb-1.5">القسم</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] text-sm focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none"
                  >
                    <option value="wing_size">أحجام الأجنحة</option>
                    <option value="coating_sauce">صوصات الأجنحة</option>
                    <option value="dip">الصوصات الجانبية</option>
                    <option value="side">الإضافات</option>
                    <option value="ready_box">الوجبات الجاهزة</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#121721] mb-1.5">السعر (دج)</label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] text-sm tabular-nums focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#121721] mb-1.5">
                  الوصف أو الملاحظات (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="محتويات الوجبة أو مكونات الصوص..."
                  className="w-full p-3 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] text-sm focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#121721] mb-1.5">صورة الصنف</label>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] flex items-center justify-center overflow-hidden shrink-0">
                    {formImageUrl ? (
                      <img
                        src={formImageUrl}
                        alt="معاينة الصورة"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <ImageIcon strokeWidth={1.75} className="w-6 h-6 text-[#4B5563]" />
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
                      className="w-full min-h-[44px] px-3 bg-[#FFFFFF] hover:bg-[#F8F7F4] text-[#121721] text-xs font-bold rounded-lg border border-[#D6D3CD] flex items-center justify-center gap-2 transition-colors"
                    >
                      <Upload strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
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
                      className="w-full min-h-[38px] px-2.5 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] text-xs font-mono focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="flex-1 min-h-[44px] bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 text-[#FFFFFF] font-bold text-xs sm:text-sm rounded-lg transition-colors"
                >
                  {formSubmitting ? 'جارٍ الحفظ...' : editingItem ? 'حفظ التعديلات' : 'إضافة الصنف'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-5 bg-[#FFFFFF] hover:bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] font-bold text-xs sm:text-sm rounded-lg transition-colors"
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
          className="fixed inset-0 z-50 bg-[#121721]/50 flex items-center justify-center p-4 overscroll-contain"
        >
          <div
            className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl max-w-sm w-full p-6 space-y-4 text-right shadow-xl"
            dir="rtl"
          >
            <div className="w-11 h-11 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] flex items-center justify-center mx-auto">
              <Trash2 strokeWidth={1.75} className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="text-base font-bold text-[#121721]">تأكيد حذف الصنف</h4>
              <p className="text-xs text-[#4B5563]">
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
                className="flex-1 min-h-[44px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FFFFFF] font-bold text-xs sm:text-sm rounded-lg transition-colors"
              >
                حذف الصنف
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 min-h-[44px] bg-[#FFFFFF] hover:bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] font-bold text-xs sm:text-sm rounded-lg transition-colors"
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
