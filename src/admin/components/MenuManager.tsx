// src/admin/components/MenuManager.tsx
// Module 2: Menu & Availability Manager for WINGO! POS

import React, { useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Package,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Search,
  Upload,
  Check,
  X,
  Layers,
  Image as ImageIcon,
  DollarSign,
  Tag,
  AlertCircle,
  Eye,
  EyeOff,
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

  // Item Add/Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  // Form Fields
  const [formNameAr, setFormNameAr] = useState('');
  const [formCategory, setFormCategory] = useState('wing_size');
  const [formPrice, setFormPrice] = useState<number | string>(0);
  const [formDescription, setFormDescription] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Category items counting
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

  // Filtered Items
  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      // Category filter
      if (selectedCategory !== 'all') {
        const catConfig = MENU_CATEGORIES.find((c) => c.key === selectedCategory);
        const matchesCategory =
          item.category === selectedCategory ||
          (catConfig?.legacyKeys && catConfig.legacyKeys.includes(item.category));
        if (!matchesCategory) return false;
      }

      // Search filter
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
    setFormCategory(
      presetCategory && presetCategory !== 'all' ? presetCategory : 'wing_size'
    );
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
      // Compress to WebP via HTML5 Canvas (max 800px, 0.8 quality)
      const webpBlob = await compressImageToWebP(file);
      const fileName = `menu_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.webp`;

      const { data, error } = await supabase.storage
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
      // Fallback: create object URL or direct base64 for instant preview
      try {
        const previewUrl = URL.createObjectURL(file);
        setFormImageUrl(previewUrl);
        alert('تم تعيين المعاينة المحلية للصورة (تعذر رفعها إلى Supabase Storage)');
      } catch (e) {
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
      {/* Top Header & Action Strip */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-900/90 border border-zinc-800/80 p-4 rounded-2xl shadow-lg backdrop-blur-md">
        <div>
          <h2 className="text-base sm:text-lg font-black text-white font-cairo flex items-center gap-2">
            <Package className="w-5 h-5 text-orange-500" />
            <span>إدارة المنيو وتوفر الأصناف</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            تحديث فوري لأسعار الوجبات، الصوصات، والصور مع التبديل اللحظي للتوفر.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onSeedMenu && menuItems.length === 0 && (
            <button
              type="button"
              onClick={onSeedMenu}
              disabled={loading}
              className="h-11 px-3.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>مزامنة المنيو الأولي</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleOpenAddModal(selectedCategory !== 'all' ? selectedCategory : 'wing_size')}
            className="h-11 px-4 bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-500 hover:to-orange-400 text-white font-black text-xs sm:text-sm rounded-xl flex items-center gap-2 transition-all shadow-md shadow-orange-600/25 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>صنف جديد</span>
          </button>
        </div>
      </div>

      {/* Categories Filter Tabs & Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {MENU_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.key;
            const count = categoryCounts[cat.key] || 0;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all ${
                  isActive
                    ? 'bg-orange-600 text-white shadow-sm border border-orange-500'
                    : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    isActive ? 'bg-black/25 text-white' : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-72">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في أصناف المنيو..."
            className="w-full h-10 pr-9 pl-8 rounded-xl bg-zinc-900 border border-zinc-800 text-white text-xs placeholder-zinc-500 focus:outline-none focus:border-orange-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs w-4 h-4"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Menu Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 animate-pulse space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-zinc-800 rounded-xl" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 bg-zinc-800 rounded w-3/4" />
                  <div className="h-3 bg-zinc-800 rounded w-1/2" />
                </div>
              </div>
              <div className="h-9 bg-zinc-950/60 rounded-xl" />
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-14 h-14 rounded-2xl bg-zinc-800/80 flex items-center justify-center text-zinc-500 mb-3">
            <Layers className="w-7 h-7 opacity-60" />
          </div>
          <h3 className="text-sm font-black text-white mb-1">لا توجد أصناف مطابقة</h3>
          <p className="text-xs text-zinc-400 mb-4">
            {searchQuery
              ? 'لم نعثر على أصناف تطابق البحث المحدد في هذا القسم.'
              : 'هذا القسم لا يحتوي على أي صنف حالياً، اضغط على صنف جديد لإضافته.'}
          </p>
          <button
            type="button"
            onClick={() => handleOpenAddModal(selectedCategory !== 'all' ? selectedCategory : 'wing_size')}
            className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs rounded-xl"
          >
            إضافة صنف الآن
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredItems.map((item) => {
            const isAvailable = item.is_available !== false;
            return (
              <div
                key={item.id}
                className={`bg-zinc-900 border rounded-2xl p-4 flex flex-col justify-between shadow-md transition-all ${
                  isAvailable
                    ? 'border-zinc-800 hover:border-zinc-700'
                    : 'border-zinc-800/50 opacity-70 bg-zinc-900/40'
                }`}
              >
                {/* Item Top: Image & Info */}
                <div className="flex items-start gap-3 mb-3">
                  {/* Item Image with Fallback */}
                  <div className="relative w-14 h-14 rounded-xl bg-zinc-950 border border-zinc-800 p-1 flex items-center justify-center shrink-0 overflow-hidden">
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
                      <Package className="w-6 h-6 text-orange-500/70" />
                    )}
                  </div>

                  {/* Title & Price */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-black text-white truncate font-cairo">
                      {item.name_ar || item.name}
                    </h3>
                    <div className="text-sm font-black text-orange-500 font-cairo mt-0.5">
                      {item.price > 0 ? (
                        <>
                          {item.price.toLocaleString('fr-DZ')}{' '}
                          <span className="text-[11px] font-bold text-orange-400">دج</span>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-emerald-400">مشمول / مجاني</span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Controls: Availability Switch & Actions */}
                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  {/* Instant 1-tap availability Switch */}
                  <button
                    type="button"
                    onClick={() => onToggleAvailability(item)}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-all ${
                      isAvailable
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25'
                        : 'bg-rose-500/15 border-rose-500/30 text-rose-400 hover:bg-rose-500/25'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isAvailable ? 'bg-emerald-400' : 'bg-rose-400'
                      }`}
                    />
                    <span>{isAvailable ? 'متوفر' : 'غير متوفر'}</span>
                  </button>

                  {/* Action Buttons: Edit, Delete */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(item)}
                      title="تعديل الصنف"
                      className="min-h-[38px] w-9 flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl border border-zinc-700/60 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(item.id)}
                      title="حذف الصنف"
                      className="min-h-[38px] w-9 flex items-center justify-center bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl border border-rose-500/20 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 my-8"
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white font-cairo">
                {editingItem ? 'تعديل الصنف في المنيو' : 'إضافة صنف جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-400 hover:text-white text-sm p-1 rounded-lg hover:bg-zinc-800"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4">
              {/* Name (Arabic) */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  اسم الصنف بالعربية <span className="text-orange-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formNameAr}
                  onChange={(e) => setFormNameAr(e.target.value)}
                  placeholder="مثال: 9 قطع أجنحة بافالو"
                  className="w-full h-11 px-3.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>

              {/* Category & Price in 2 Columns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Category */}
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">القسم</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full h-11 px-3 bg-zinc-950 border border-zinc-800 rounded-xl text-white text-xs sm:text-sm focus:border-orange-500 focus:outline-none"
                  >
                    <option value="wing_size">أحجام الأجنحة</option>
                    <option value="coating_sauce">صوصات الأجنحة</option>
                    <option value="dip">الصوصات الجانبية</option>
                    <option value="side">الإضافات</option>
                    <option value="ready_box">الوجبات الجاهزة</option>
                  </select>
                </div>

                {/* Price */}
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">السعر (دج)</label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full h-11 px-3.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white text-sm font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  الوصف أو الملاحظات (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="محتويات الوجبة أو مكونات الصوص..."
                  className="w-full p-3 bg-zinc-950 border border-zinc-800 rounded-xl text-white text-xs focus:border-orange-500 focus:outline-none resize-none"
                />
              </div>

              {/* Image Upload & Preview with Canvas WebP compression */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">صورة الصنف</label>
                <div className="flex items-center gap-3">
                  {/* Preview Box */}
                  <div className="w-16 h-16 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
                    {formImageUrl ? (
                      <img
                        src={formImageUrl}
                        alt="Preview"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-zinc-600" />
                    )}
                  </div>

                  {/* Upload Button */}
                  <div className="flex-1 space-y-1.5">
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
                      className="w-full h-10 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold rounded-xl border border-zinc-700 flex items-center justify-center gap-2 transition-colors"
                    >
                      <Upload className={`w-4 h-4 ${isUploadingImage ? 'animate-bounce' : ''}`} />
                      <span>{isUploadingImage ? 'جارٍ الضغط والرفع...' : 'رفع صورة مضغوطة (WebP)'}</span>
                    </button>

                    <input
                      type="text"
                      value={formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      placeholder="أو أدخل رابط الصورة مباشرة (URL)"
                      className="w-full h-8 px-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-white text-[11px] font-mono focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="flex items-center gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="flex-1 min-h-[44px] bg-orange-600 hover:bg-orange-500 text-white font-black text-xs sm:text-sm rounded-xl transition-all shadow-md shadow-orange-600/20 active:scale-95"
                >
                  {formSubmitting ? 'جارٍ الحفظ...' : editingItem ? 'تحديث الصنف' : 'إضافة الصنف للمنيو'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs rounded-xl transition-all"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Delete Item Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-right"
            dir="rtl"
          >
            <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="text-base font-black text-white">تأكيد حذف الصنف من المنيو</h4>
              <p className="text-xs text-zinc-400">
                هل أنت متأكد من حذف هذا الصنف نهائياً من قاعدة بيانات المتجر؟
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
                className="flex-1 min-h-[44px] bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl transition-all"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 min-h-[44px] bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs rounded-xl transition-all"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default MenuManager;
