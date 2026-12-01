// src/admin/AdminDashboard.tsx
// WINGO! Restaurant Operations & POS Command Center (Warm Commercial Palette, Arabic RTL)

import React, { useState, useEffect, useRef } from 'react';
import { ReactLenis, type LenisRef } from 'lenis/react';
import 'lenis/dist/lenis.css';
import { supabase } from '../lib/supabase';
import { Toaster, toast } from 'sonner';
import {
  ShoppingBag,
  Package,
  TrendingUp,
  Settings,
  LogOut,
  ExternalLink,
  Volume2,
  VolumeX,
  Printer,
  RefreshCw,
  AlertTriangle,
  Lock,
  User,
  ChevronLeft,
  ChevronRight,
  UtensilsCrossed,
  Check,
  Database,
  Tag,
  Eye,
  EyeOff,
} from 'lucide-react';
import { gsap, useGSAP } from '../lib/gsap';
import { createDemoOrders } from '../lib/demo-data';
import {
  PromoCode,
  DEFAULT_PROMO_CODES,
  parsePromoFromMenuItem,
  serializePromoToMenuItem,
} from '../lib/pricing';

import { LiveOrdersCenter } from './components/LiveOrdersCenter';
import { MenuManager, MenuItem } from './components/MenuManager';
import { PromoCodesManager } from './components/PromoCodesManager';
import { SalesAnalytics } from './components/SalesAnalytics';
import { StoreSettings, StoreSettingsData } from './components/StoreSettings';
import {
  generateReceiptHtml,
  printWithRawBT,
  printThermalReceipt,
  playOrderChime,
  getSampleOrderForTestPrint,
} from './receiptPrinterHelper';

type DashboardTab = 'orders' | 'menu' | 'promos' | 'analytics' | 'settings';

export default function AdminDashboard() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>('orders');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  // Authentication State (Server-side JWT HttpOnly Cookie)
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Live Orders State & Demo Preview Mode (never overwrites real DB orders)
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [demoOrders, setDemoOrders] = useState<any[]>(() => createDemoOrders());
  const userToggledDemoRef = useRef<boolean>(false);

  // Menu & Promo Codes State
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>(() => {
    try {
      const saved = localStorage.getItem('wingo_admin_promo_codes');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_PROMO_CODES;
  });
  const [menuLoading, setMenuLoading] = useState<boolean>(false);

  // Store Settings State
  const [settings, setSettings] = useState<StoreSettingsData>({
    id: 1,
    is_open: true,
    delivery_fee: 200,
    min_order_amount: 0,
    telegram_bot_token: '',
    telegram_chat_id: '',
  });
  const [settingsLoading, setSettingsLoading] = useState<boolean>(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string>('');
  const [telegramTestMsg, setTelegramTestMsg] = useState<string>('');
  const [statusToggling, setStatusToggling] = useState<boolean>(false);

  const [soundChimeEnabled, setSoundChimeEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('wingo_admin_sound_chime') !== 'false';
    } catch {
      return true;
    }
  });
  const soundRef = useRef(soundChimeEnabled);
  useEffect(() => {
    soundRef.current = soundChimeEnabled;
  }, [soundChimeEnabled]);

  const [rawbtDirectPrint, setRawbtDirectPrint] = useState<boolean>(() => {
    try {
      return localStorage.getItem('wingo_admin_rawbt_print') === 'true';
    } catch {
      return false;
    }
  });

  const [autoPrintOnAccept, setAutoPrintOnAccept] = useState<boolean>(() => {
    try {
      return localStorage.getItem('wingo_admin_auto_print_accept') === 'true';
    } catch {
      return false;
    }
  });

  const lenisRef = useRef<LenisRef>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const tabPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const update = (time: number) => {
      lenisRef.current?.lenis?.raf(time * 1000);
    };

    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(update);
    };
  }, []);

  // Reset scroll cleanly on tab switch for both bounded desktop <main> and mobile window
  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
    lenisRef.current?.lenis?.scrollTo(0, { immediate: true });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0 });
    }
  }, [activeTab]);

  // Subtle 60fps GSAP tab entrance (respects prefers-reduced-motion)
  useGSAP(
    () => {
      if (!tabPanelRef.current) return;
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { reduceMotion } = context.conditions || {};
          if (reduceMotion) {
            gsap.set(tabPanelRef.current, { autoAlpha: 1, clearProps: 'transform' });
            return;
          }
          gsap.fromTo(
            tabPanelRef.current,
            { autoAlpha: 0, y: 8 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.22,
              ease: 'power3.out',
              clearProps: 'transform,opacity,visibility',
            }
          );
        }
      );
      return () => mm.revert();
    },
    { scope: tabPanelRef, dependencies: [activeTab] }
  );

  // Check Server-Side JWT Cookie Session on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'include' });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          if (data?.authenticated) {
            setSession({ role: data.role || 'admin' });
            if (window.location.pathname === '/admin/login') {
              window.history.replaceState({}, '', '/admin');
            }
          } else {
            setSession(null);
            if (window.location.pathname !== '/admin/login') {
              window.history.replaceState({}, '', '/admin/login');
            }
          }
        } else {
          setSession(null);
          if (window.location.pathname !== '/admin/login') {
            window.history.replaceState({}, '', '/admin/login');
          }
        }
      } catch {
        if (active) {
          setSession(null);
          if (window.location.pathname !== '/admin/login') {
            window.history.replaceState({}, '', '/admin/login');
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleUnauthorizedSession = () => {
    setSession(null);
    if (typeof window !== 'undefined' && window.location.pathname !== '/admin/login') {
      window.history.replaceState({}, '', '/admin/login');
    }
    toast.error('انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً');
  };

  // Fetch initial data & Realtime subscriptions
  useEffect(() => {
    if (!session) return;

    fetchOrders();
    fetchMenuItems();
    fetchPromos();
    fetchSettings();

    const channel = supabase
      .channel('admin-live-orders-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            if (soundRef.current) {
              playOrderChime();
            }
            const orderNum = payload.new.order_number || payload.new.id || '';
            const customerName = payload.new.customer_name || 'زبون';
            const totalVal = payload.new.total || 0;
            toast.success(`طلب جديد #${orderNum}`, {
              description: `${customerName} • ${Number(totalVal).toLocaleString('fr-DZ')} دج`,
              duration: 8000,
            });
            setOrders((prev) => [payload.new, ...prev]);
            if (!userToggledDemoRef.current) {
              setDemoMode(false);
            }
          } else if (payload.eventType === 'UPDATE') {
            setOrders((prev) =>
              prev.map((o) => (o.id === payload.new.id ? payload.new : o))
            );
          } else if (payload.eventType === 'DELETE') {
            setOrders((prev) => prev.filter((o) => o.id === payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session]);

  // Auth Handlers (HttpOnly JWT Cookie)
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.authenticated) {
        throw new Error(data?.error || 'كلمة المرور غير صحيحة');
      }
      setSession({ role: data.role || 'admin' });
      setPassword('');
      if (window.location.pathname !== '/admin') {
        window.history.replaceState({}, '', '/admin');
      }
      toast.success('تم تسجيل الدخول بنجاح');
    } catch (err: any) {
      setAuthError(err.message || 'تعذر تسجيل الدخول. يرجى التحقق من كلمة المرور.');
      toast.error('فشل تسجيل الدخول');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      setSession(null);
      if (window.location.pathname !== '/admin/login') {
        window.history.replaceState({}, '', '/admin/login');
      }
      toast.info('تم تسجيل الخروج');
    } catch (err: any) {
      console.error('Logout error:', err);
    }
  };

  const handleToggleDemoMode = () => {
    userToggledDemoRef.current = true;
    const next = !demoMode;
    if (next) {
      setDemoOrders(createDemoOrders());
      toast.info('تم تفعيل وضع البيانات التجريبية للمعاينة');
    } else {
      toast.info('تم الرجوع إلى الطلبات الحية من قاعدة البيانات');
    }
    setDemoMode(next);
  };

  // Sound Toggle Handler
  const handleToggleSound = (enabled?: boolean) => {
    const nextVal = enabled !== undefined ? enabled : !soundChimeEnabled;
    setSoundChimeEnabled(nextVal);
    try {
      localStorage.setItem('wingo_admin_sound_chime', String(nextVal));
    } catch {}
    if (nextVal) {
      playOrderChime();
      toast.success('تم تفعيل صوت التنبيه');
    } else {
      toast.info('تم كتم صوت التنبيه');
    }
  };

  // RawBT Toggle Handler
  const handleToggleRawbt = (enabled: boolean) => {
    setRawbtDirectPrint(enabled);
    try {
      localStorage.setItem('wingo_admin_rawbt_print', String(enabled));
    } catch {}
    if (enabled) {
      toast.success('تم تفعيل الطباعة المباشرة عبر RawBT');
    } else {
      toast.info('تم تفعيل طباعة المتصفح 80mm');
    }
  };

  // Auto-Print on Accept Toggle Handler
  const handleToggleAutoPrint = (enabled?: boolean) => {
    const nextVal = enabled !== undefined ? enabled : !autoPrintOnAccept;
    setAutoPrintOnAccept(nextVal);
    try {
      localStorage.setItem('wingo_admin_auto_print_accept', String(nextVal));
    } catch {}
    if (nextVal) {
      toast.success('تم تفعيل الطباعة التلقائية عند قبول الطلب');
    } else {
      toast.info('تم إيقاف الطباعة التلقائية عند القبول');
    }
  };

  // Isolated Hidden-Iframe Thermal Receipt Printing (never alters main dashboard viewport)
  const handlePrintOrder = (order: any) => {
    if (!order) return;

    if (rawbtDirectPrint) {
      const receiptHtml = generateReceiptHtml(order, menuItems);
      printWithRawBT(receiptHtml);
      toast.info('تم إرسال الوصل إلى تطبيق RawBT');
      return;
    }

    printThermalReceipt(order, menuItems);
  };

  const handleTestPrint = () => {
    const sampleOrder = getSampleOrderForTestPrint();
    handlePrintOrder(sampleOrder);
    toast.success('تم إرسال وصل تجريبي للطباعة (80mm)');
  };

  // Orders Actions (Protected via JWT Cookie API)
  const fetchOrders = async () => {
    setOrdersLoading(true);
    try {
      const res = await fetch('/api/orders', { credentials: 'include' });
      if (res.status === 401) {
        handleUnauthorizedSession();
        return;
      }
      const data = await res.json();
      if (res.ok && Array.isArray(data?.orders)) {
        setOrders(data.orders);
        if (data.orders.length === 0 && !userToggledDemoRef.current) {
          setDemoMode(true);
        }
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number | string, newStatus: string) => {
    const statusMap: Record<string, string> = {
      new: 'طلب جديد',
      preparing: 'قيد التحضير',
      completed: 'مكتمل',
      cancelled: 'ملغى',
    };

    if (demoMode || String(orderId).startsWith('demo-')) {
      setDemoOrders((prev) =>
        prev.map((o) => (String(o.id) === String(orderId) ? { ...o, status: newStatus } : o))
      );
      toast.success(`(معاينة) تم تحديث الحالة: ${statusMap[newStatus] || newStatus}`);
      return;
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: orderId, status: newStatus }),
      });
      if (res.status === 401) {
        handleUnauthorizedSession();
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (String(o.id) === String(orderId) ? { ...o, status: newStatus } : o))
        );
        toast.success(`تم تحديث حالة الطلب: ${statusMap[newStatus] || newStatus}`);
      } else {
        toast.error('تعذر تحديث حالة الطلب: ' + (data?.error || 'خطأ غير متوقع'));
      }
    } catch (err: any) {
      console.error('Error updating order status:', err);
      toast.error('خطأ في الاتصال بالخادم');
    }
  };

  // Menu & Promo Actions (Protected via JWT Cookie API)
  const fetchPromos = async () => {
    try {
      const res = await fetch('/api/promos', { credentials: 'include' });
      if (res.status === 401) {
        handleUnauthorizedSession();
        return;
      }
      const data = await res.json();
      if (res.ok && Array.isArray(data?.promos)) {
        setPromoCodes(data.promos);
        try {
          localStorage.setItem('wingo_admin_promo_codes', JSON.stringify(data.promos));
        } catch {}
      }
    } catch (err) {
      console.error('Error fetching promos:', err);
    }
  };

  const fetchMenuItems = async () => {
    setMenuLoading(true);
    try {
      const res = await fetch('/api/menu', { credentials: 'include' });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.items)) {
        setMenuItems(data.items as MenuItem[]);
      }
    } catch (err) {
      console.error('Error fetching menu items:', err);
    } finally {
      setMenuLoading(false);
    }
  };

  const syncPromoCache = (nextPromos: PromoCode[]) => {
    setPromoCodes(nextPromos);
    try {
      localStorage.setItem('wingo_admin_promo_codes', JSON.stringify(nextPromos));
    } catch {}
  };

  const handleSavePromo = async (promo: PromoCode, previousId?: string) => {
    const res = await fetch('/api/promos', {
      method: previousId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ ...promo, previousId }),
    });
    if (res.status === 401) {
      handleUnauthorizedSession();
      throw new Error('انتهت صلاحية الجلسة');
    }
    const data = await res.json();
    if (!res.ok) {
      const msg = data?.error || 'تعذر حفظ كود الخصم';
      toast.error(msg);
      throw new Error(msg);
    }

    const savedPromo = data?.promo || promo;
    const filtered = promoCodes.filter((p) => p.id !== previousId && p.id !== savedPromo.id);
    const nextList = [savedPromo, ...filtered];
    syncPromoCache(nextList);
    toast.success(previousId ? `تم تحديث كود الخصم ${savedPromo.code}` : `تم إنشاء كود الخصم ${savedPromo.code}`);
  };

  const handleTogglePromoActive = async (promo: PromoCode) => {
    const nextPromo: PromoCode = { ...promo, isActive: !promo.isActive };
    const res = await fetch('/api/promos', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(nextPromo),
    });
    if (res.status === 401) {
      handleUnauthorizedSession();
      return;
    }
    const data = await res.json();
    if (!res.ok) {
      toast.error('تعذر تحديث حالة الكود: ' + (data?.error || 'خطأ'));
      return;
    }
    const nextList = promoCodes.map((p) => (p.id === promo.id ? nextPromo : p));
    syncPromoCache(nextList);
    toast.success(
      nextPromo.isActive ? `تم تفعيل الكود ${promo.code}` : `تم إيقاف الكود ${promo.code}`
    );
  };

  const handleDeletePromo = async (promo: PromoCode) => {
    const res = await fetch(`/api/promos?id=${encodeURIComponent(promo.id)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id: promo.id }),
    });
    if (res.status === 401) {
      handleUnauthorizedSession();
      return;
    }
    const data = await res.json();
    if (!res.ok) {
      toast.error('تعذر حذف كود الخصم: ' + (data?.error || 'خطأ'));
      return;
    }
    const nextList = promoCodes.filter((p) => p.id !== promo.id);
    syncPromoCache(nextList);
    toast.success(`تم حذف كود الخصم ${promo.code}`);
  };

  const handleToggleItemAvailability = async (item: MenuItem) => {
    const updatedVal = !item.is_available;
    try {
      const res = await fetch('/api/menu', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: item.id, is_available: updatedVal }),
      });
      if (res.status === 401) {
        handleUnauthorizedSession();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر تعديل التوفر: ' + (data?.error || 'خطأ'));
      } else {
        setMenuItems((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, is_available: updatedVal } : i))
        );
        toast.success(
          updatedVal ? `متاح الآن: ${item.name_ar}` : `غير متاح حالياً: ${item.name_ar}`
        );
      }
    } catch (err: any) {
      console.error('Error toggling availability:', err);
      toast.error('خطأ في تعديل التوفر');
    }
  };

  const handleSaveItem = async (itemData: Partial<MenuItem>, isNew: boolean) => {
    const res = await fetch('/api/menu', {
      method: isNew ? 'POST' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(itemData),
    });
    if (res.status === 401) {
      handleUnauthorizedSession();
      throw new Error('انتهت صلاحية الجلسة');
    }
    const data = await res.json();
    if (!res.ok) {
      const msg = data?.error || 'تعذر حفظ بيانات الصنف';
      toast.error(msg);
      throw new Error(msg);
    }

    if (isNew) {
      toast.success('تمت إضافة الصنف بنجاح');
      await fetchMenuItems();
    } else {
      const { id, ...updates } = itemData;
      toast.success('تم تحديث الصنف بنجاح');
      setMenuItems((prev) =>
        prev.map((i) => (i.id === id ? ({ ...i, ...updates } as MenuItem) : i))
      );
    }
  };

  const handleDeleteItem = async (itemId: string | number) => {
    try {
      const res = await fetch(`/api/menu?id=${encodeURIComponent(String(itemId))}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: itemId }),
      });
      if (res.status === 401) {
        handleUnauthorizedSession();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر حذف الصنف: ' + (data?.error || 'خطأ'));
      } else {
        toast.success('تم حذف الصنف');
        setMenuItems((prev) => prev.filter((i) => i.id !== itemId));
      }
    } catch (err: any) {
      console.error('Error deleting menu item:', err);
      toast.error('خطأ: ' + err.message);
    }
  };

  const handleSeedMenu = async () => {
    setMenuLoading(true);
    try {
      const defaultItems = [
        { id: 'wing_3', category: 'wing_size', name_ar: '3 قطع أجنحة', price: 350, image_url: '/images/wings-crispy-3.png', is_available: true, sort_order: 1 },
        { id: 'wing_6', category: 'wing_size', name_ar: '6 قطع أجنحة', price: 650, image_url: '/images/wings-crispy-6.png', is_available: true, sort_order: 2 },
        { id: 'wing_9', category: 'wing_size', name_ar: '9 قطع أجنحة', price: 950, image_url: '/images/wings-crispy-9.png', is_available: true, sort_order: 3 },
        { id: 'wing_12', category: 'wing_size', name_ar: '12 قطعة أجنحة', price: 1250, image_url: '/images/wings-crispy-12.png', is_available: true, sort_order: 4 },
        { id: 'wing_20', category: 'wing_size', name_ar: '20 قطعة أجنحة (دلو عائلي)', price: 1950, image_url: '/images/wings-crispy-20.png', is_available: true, sort_order: 5 },

        { id: 'sauce_crispy', category: 'coating_sauce', name_ar: 'كريسبي (بدون صوص)', price: 0, image_url: '/images/wings-crispy-6.png', is_available: true, sort_order: 10 },
        { id: 'sauce_algeria', category: 'coating_sauce', name_ar: 'الصوص الجزائرية', price: 0, image_url: '/images/wings-algeria-6.png', is_available: true, sort_order: 11 },
        { id: 'sauce_bbq', category: 'coating_sauce', name_ar: 'باربكيو', price: 0, image_url: '/images/wings-bbq-6.png', is_available: true, sort_order: 12 },
        { id: 'sauce_buffalo', category: 'coating_sauce', name_ar: 'بافالو', price: 0, image_url: '/images/wings-buffalo-6.png', is_available: true, sort_order: 13 },

        { id: 'dip_buffalo', category: 'dip', name_ar: 'بافالو', price: 30, image_url: '/images/dip-buffalo.png', is_available: true, sort_order: 20 },
        { id: 'dip_honey_mustard', category: 'dip', name_ar: 'هوني ماسترد', price: 30, image_url: '/images/dip-honey-mustard.png', is_available: true, sort_order: 21 },
        { id: 'dip_ranch', category: 'dip', name_ar: 'رانش', price: 30, image_url: '/images/dip-ranch.png', is_available: true, sort_order: 22 },
        { id: 'dip_cheese', category: 'dip', name_ar: 'صوص الجبن', price: 30, image_url: '/images/dip-cheese.png', is_available: true, sort_order: 23 },
        { id: 'dip_bbq', category: 'dip', name_ar: 'باربكيو', price: 30, image_url: '/images/dip-bbq.png', is_available: true, sort_order: 24 },
        { id: 'dip_ketchup', category: 'dip', name_ar: 'كاتشب', price: 30, image_url: '/images/dip-ketchup.png', is_available: true, sort_order: 25 },

        { id: 'side_fries', category: 'side', name_ar: 'بطاطا مقلية', price: 200, image_url: '/images/side-fries.png?v=2', is_available: true, sort_order: 30 },
        { id: 'side_coleslaw', category: 'side', name_ar: 'سلطة الكرنب', price: 220, image_url: '/images/side-coleslaw.png', is_available: true, sort_order: 31 },

        { id: 'box_solo', category: 'ready_box', name_ar: 'سولو بوكس (SOLO BOX)', price: 850, image_url: '/images/wings-crispy-6.png', is_available: true, sort_order: 40 },
        { id: 'box_double', category: 'ready_box', name_ar: 'دابل بوكس (DOUBLE BOX)', price: 1450, image_url: '/images/wings-bbq-12.png', is_available: true, sort_order: 41 },
        { id: 'box_friends', category: 'ready_box', name_ar: 'فريندز بوكس (FRIENDS BOX)', price: 2150, image_url: '/images/wings-buffalo-12.png', is_available: true, sort_order: 42 },
        { id: 'box_party', category: 'ready_box', name_ar: 'بارتي بوكس (PARTY BOX)', price: 2750, image_url: '/images/wings-algeria-20.png', is_available: true, sort_order: 43 },
      ];

      const res = await fetch('/api/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ seedItems: defaultItems }),
      });
      if (res.status === 401) {
        handleUnauthorizedSession();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر استيراد القائمة: ' + (data?.error || 'خطأ'));
      } else {
        toast.success('تم استيراد القائمة الافتراضية بنجاح');
        await fetchMenuItems();
      }
    } catch (err: any) {
      toast.error('خطأ أثناء الاستيراد: ' + err.message);
    } finally {
      setMenuLoading(false);
    }
  };

  // Settings Actions (Protected via JWT Cookie API)
  const fetchSettings = async () => {
    setSettingsLoading(true);
    try {
      const res = await fetch('/api/settings', { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data?.settings) {
        setSettings(data.settings);
      }
    } catch (err) {
      console.error('Error fetching settings:', err);
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleToggleStoreStatus = async () => {
    if (statusToggling) return;
    setStatusToggling(true);
    const prevStatus = settings.is_open !== false;
    const nextStatus = !prevStatus;

    setSettings((s) => ({ ...s, is_open: nextStatus }));

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ is_open: nextStatus }),
      });
      if (res.status === 401) {
        handleUnauthorizedSession();
        return;
      }
      if (!res.ok) {
        setSettings((s) => ({ ...s, is_open: prevStatus }));
        toast.error('فشل حفظ حالة المطعم: تحقق من صلاحيات الحساب');
      } else {
        const msg = nextStatus ? 'المطعم مفتوح الآن لاستقبال الطلبات' : 'المطعم مغلق حالياً';
        setSettingsSavedMsg(msg);
        toast.success(nextStatus ? 'تم فتح المطعم' : 'تم إغلاق المطعم');
        setTimeout(() => setSettingsSavedMsg(''), 3000);
      }
    } catch {
      setSettings((s) => ({ ...s, is_open: prevStatus }));
      toast.error('فشل حفظ حالة المطعم');
    } finally {
      setStatusToggling(false);
    }
  };

  const handleSaveSettings = async (updated: StoreSettingsData) => {
    setSettingsSavedMsg('');
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(updated),
      });
      if (res.status === 401) {
        handleUnauthorizedSession();
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setSettings(data?.settings || updated);
        setSettingsSavedMsg('تم حفظ الإعدادات بنجاح');
        toast.success('تم حفظ إعدادات المتجر بنجاح');
        setTimeout(() => setSettingsSavedMsg(''), 3000);
      } else {
        toast.error('خطأ في حفظ الإعدادات: ' + (data?.error || 'خطأ'));
      }
    } catch (err: any) {
      toast.error('خطأ في حفظ الإعدادات: ' + err.message);
    }
  };

  const handleTestTelegram = async () => {
    if (!settings.telegram_bot_token || !settings.telegram_chat_id) {
      toast.error('يرجى كتابة توكن البوت ومعرف المحادثة أولاً');
      return;
    }
    setTelegramTestMsg('جارٍ الإرسال...');
    try {
      const text = `تجربة تنبيهات مطعم WINGO! (المدية)\nاتصال ناجح بنظام الإشعارات الفورية للطلبات.`;
      const res = await fetch(
        `https://api.telegram.org/bot${settings.telegram_bot_token}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: settings.telegram_chat_id,
            text,
          }),
        }
      );
      const data = await res.json();
      if (data.ok) {
        setTelegramTestMsg('تم إرسال الرسالة التجريبية إلى تيليجرام بنجاح');
        toast.success('تم إرسال إشعار تجريبي إلى تيليجرام');
      } else {
        const errDesc = data.description || 'تأكد من صحة التوكن ومعرف المحادثة';
        setTelegramTestMsg('فشل الإرسال: ' + errDesc);
        toast.error('فشل الإرسال: ' + errDesc);
      }
    } catch (err: any) {
      setTelegramTestMsg('خطأ في الاتصال بتيليجرام: ' + err.message);
      toast.error('خطأ في الاتصال بتيليجرام');
    }
  };

  const effectiveOrders = demoMode ? demoOrders : orders;
  const newOrdersCount = effectiveOrders.filter((o) => o.status === 'new').length;
  const activeOrdersCount = effectiveOrders.filter(
    (o) => o.status === 'new' || o.status === 'preparing'
  ).length;
  const isStoreOpen = settings.is_open !== false;

  const toasterThemeOptions = {
    style: {
      background: '#FFFFFF',
      border: '1.5px solid #D6D3CD',
      color: '#121721',
      fontFamily: 'Cairo, sans-serif',
    },
  };

  // 1. Initial Loading Screen
  if (loading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#F8F7F4] flex flex-col items-center justify-center p-4 text-[#121721] font-['Cairo'] select-none"
      >
        <div className="flex flex-col items-center gap-3">
          <RefreshCw strokeWidth={1.75} className="w-6 h-6 text-[#C2410C] animate-spin" />
          <div className="text-sm font-bold text-[#121721]">جارٍ تحميل لوحة التحكم...</div>
        </div>
      </div>
    );
  }

  // 2. Authentication Screen (Warm-Neutral Canvas #F8F7F4 + Elevated #FFFFFF Card)
  if (!session) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-4 font-['Cairo'] text-[#121721] overflow-x-clip max-w-[100vw] w-full box-border"
      >
        <Toaster position="top-center" dir="rtl" toastOptions={toasterThemeOptions} />

        <div className="w-full max-w-md bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] rounded-xl p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#1F2937] text-[#FFFFFF] mb-3">
              <UtensilsCrossed strokeWidth={1.75} className="w-6 h-6 text-[#C2410C]" />
            </div>
            <h1 className="text-xl font-extrabold text-[#121721] tracking-tight">
              WINGO! <span className="text-[#C2410C] font-bold text-base">POS</span>
            </h1>
            <p className="text-xs text-[#4B5563] mt-1">
              لوحة إدارة الطلبات والعمليات — المدية
            </p>
          </div>

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[#B91C1C] text-xs flex items-center gap-2 font-bold">
              <AlertTriangle strokeWidth={1.75} className="w-4 h-4 shrink-0 text-[#DC2626]" />
              <span className="leading-relaxed">{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="adminPasswordInput"
                className="block text-xs font-bold text-[#121721] mb-1.5 flex items-center gap-1.5"
              >
                <Lock strokeWidth={1.75} className="w-3.5 h-3.5 text-[#4B5563]" />
                <span>كلمة مرور الإدارة</span>
              </label>
              <div className="relative flex items-center">
                <input
                  id="adminPasswordInput"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  autoComplete="current-password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] pl-3.5 pr-12 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] text-sm placeholder:text-[#4B5563]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute right-1.5 min-h-[36px] min-w-[36px] rounded-md text-[#4B5563] hover:text-[#121721] hover:bg-[#E5E7EB]/60 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff strokeWidth={1.75} className="w-4 h-4" />
                  ) : (
                    <Eye strokeWidth={1.75} className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[#4B5563] mt-1.5">
                محمي بجلسة خادم مشفرة (HttpOnly JWT).
              </p>
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[48px] mt-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 text-[#FFFFFF] font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {authLoading ? (
                <>
                  <RefreshCw strokeWidth={1.75} className="w-4 h-4 animate-spin" />
                  <span>جارٍ التحقق...</span>
                </>
              ) : (
                <>
                  <span>تسجيل الدخول</span>
                  <ChevronLeft strokeWidth={1.75} className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[#E5E7EB] text-center">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4B5563] hover:text-[#121721] transition-colors"
            >
              <ExternalLink strokeWidth={1.75} className="w-3.5 h-3.5" />
              <span>معاينة المتجر</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  const activePromosCount = promoCodes.filter((p) => p.isActive !== false).length;

  const navItems: {
    id: DashboardTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<any>;
    badge?: number;
    urgent?: boolean;
  }[] = [
    {
      id: 'orders',
      label: 'الطلبات الحية',
      mobileLabel: 'الطلبات',
      icon: ShoppingBag,
      badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
      urgent: newOrdersCount > 0,
    },
    {
      id: 'menu',
      label: 'القائمة والأصناف',
      mobileLabel: 'القائمة',
      icon: Package,
      badge: menuItems.length > 0 ? menuItems.length : undefined,
    },
    {
      id: 'promos',
      label: 'أكواد الخصم',
      mobileLabel: 'الخصومات',
      icon: Tag,
      badge: activePromosCount > 0 ? activePromosCount : undefined,
    },
    {
      id: 'analytics',
      label: 'الإحصائيات والمبيعات',
      mobileLabel: 'الإحصائيات',
      icon: TrendingUp,
    },
    {
      id: 'settings',
      label: 'الإعدادات',
      mobileLabel: 'الإعدادات',
      icon: Settings,
    },
  ];

  // 3. Bounded Desktop Shell (h-[100dvh] flex overflow-hidden on lg:) + Native Scrollable <main>
  return (
    <ReactLenis
      ref={lenisRef}
      root
      options={{
        autoRaf: false,
        lerp: 0.1,
        smoothWheel: true,
        syncTouch: false,
      }}
    >
      <div
        dir="rtl"
        className="min-h-screen lg:h-[100dvh] lg:max-h-[100dvh] lg:overflow-hidden bg-[#F8F7F4] text-[#121721] font-['Cairo'] flex flex-col lg:flex-row overflow-x-clip max-w-[100vw] w-full box-border selection:bg-[#C2410C] selection:text-[#FFFFFF]"
      >
        <Toaster position="top-center" dir="rtl" toastOptions={toasterThemeOptions} />

        {/* ======================================================== */}
        {/* MOBILE / TABLET TOP BAR (< 1024px)                       */}
        {/* ======================================================== */}
        <header className="lg:hidden sticky top-0 z-40 bg-[#1F2937] text-[#F9FAFB] border-b border-[#374151] px-3 sm:px-4 py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#C2410C] flex items-center justify-center text-[#FFFFFF] shrink-0">
              <UtensilsCrossed strokeWidth={1.75} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm text-[#FFFFFF]">WINGO!</span>
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#374151] text-[#D1D5DB]">
                  POS
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleStoreStatus}
                disabled={statusToggling}
                className="flex items-center gap-1.5 text-[11px] font-bold text-[#D1D5DB] hover:text-[#FFFFFF]"
              >
                {isStoreOpen ? (
                  <Check strokeWidth={2} className="w-3 h-3 text-[#16A34A]" />
                ) : (
                  <AlertTriangle strokeWidth={1.75} className="w-3 h-3 text-[#DC2626]" />
                )}
                <span>{isStoreOpen ? 'المطعم مفتوح' : 'المطعم مغلق'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleDemoMode}
              aria-label="تبديل البيانات التجريبية"
              title="تبديل البيانات التجريبية"
              className={`min-h-[44px] min-w-[44px] rounded-lg border flex items-center justify-center transition-colors ${
                demoMode
                  ? 'bg-[#C2410C] border-[#C2410C] text-[#FFFFFF]'
                  : 'bg-[#374151] border-[#4B5563] text-[#D1D5DB]'
              }`}
            >
              <Database strokeWidth={1.75} className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleToggleSound()}
              aria-label={soundChimeEnabled ? 'كتم صوت التنبيه' : 'تشغيل صوت التنبيه'}
              title={soundChimeEnabled ? 'كتم صوت التنبيه' : 'تشغيل صوت التنبيه'}
              className={`min-h-[44px] min-w-[44px] rounded-lg border flex items-center justify-center transition-colors ${
                soundChimeEnabled
                  ? 'bg-[#3F6F5A] border-[#3F6F5A] text-[#FFFFFF]'
                  : 'bg-[#374151] border-[#4B5563] text-[#D1D5DB]'
              }`}
            >
              {soundChimeEnabled ? (
                <Volume2 strokeWidth={1.75} className="w-4 h-4" />
              ) : (
                <VolumeX strokeWidth={1.75} className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleToggleRawbt(!rawbtDirectPrint)}
              aria-label={rawbtDirectPrint ? 'الطباعة المباشرة RawBT مفعلة' : 'تفعيل طباعة RawBT'}
              title={rawbtDirectPrint ? 'طباعة مباشرة عبر RawBT مفعلة' : 'طباعة المتصفح 80mm مفعلة'}
              className={`min-h-[44px] min-w-[44px] rounded-lg border flex items-center justify-center transition-colors ${
                rawbtDirectPrint
                  ? 'bg-[#3F6F5A] border-[#3F6F5A] text-[#FFFFFF]'
                  : 'bg-[#374151] border-[#4B5563] text-[#D1D5DB]'
              }`}
            >
              <Printer strokeWidth={1.75} className="w-4 h-4" />
            </button>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="معاينة المتجر"
              title="معاينة المتجر"
              className="min-h-[44px] min-w-[44px] rounded-lg bg-[#374151] border border-[#4B5563] text-[#D1D5DB] hover:text-[#FFFFFF] flex items-center justify-center transition-colors"
            >
              <ExternalLink strokeWidth={1.75} className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="min-h-[44px] min-w-[44px] rounded-lg bg-[#374151] border border-[#4B5563] text-[#D1D5DB] hover:text-[#FCA5A5] flex items-center justify-center transition-colors"
            >
              <LogOut strokeWidth={1.75} className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* ======================================================== */}
        {/* DESKTOP CHARCOAL SIDEBAR (#1F2937, >= 1024px)            */}
        {/* ======================================================== */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 bg-[#1F2937] text-[#F9FAFB] border-l border-[#374151] transition-all duration-200 z-30 lg:h-full ${
            isSidebarCollapsed ? 'w-20' : 'w-64'
          }`}
        >
          {/* Brand Header */}
          <div className="p-4 border-b border-[#374151] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-9 h-9 rounded-lg bg-[#C2410C] flex items-center justify-center text-[#FFFFFF] shrink-0">
                <UtensilsCrossed strokeWidth={1.75} className="w-5 h-5" />
              </div>
              {!isSidebarCollapsed && (
                <div className="truncate">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-base text-[#FFFFFF]">WINGO!</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#374151] text-[#D1D5DB]">
                      POS
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9CA3AF] truncate">إدارة المطعم — المدية</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              aria-label={isSidebarCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
              className="w-8 h-8 rounded-lg bg-[#374151] hover:bg-[#4B5563] text-[#D1D5DB] hover:text-[#FFFFFF] flex items-center justify-center transition-colors shrink-0"
              title={isSidebarCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
            >
              {isSidebarCollapsed ? (
                <ChevronLeft strokeWidth={1.75} className="w-4 h-4" />
              ) : (
                <ChevronRight strokeWidth={1.75} className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Store Status Toggle Banner */}
          <div className="p-3 border-b border-[#374151] shrink-0">
            <div
              className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                isStoreOpen
                  ? 'bg-[#DCFCE7]/10 border-[#16A34A]/40 text-[#86EFAC]'
                  : 'bg-[#FEE2E2]/10 border-[#DC2626]/40 text-[#FCA5A5]'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                {isStoreOpen ? (
                  <Check strokeWidth={2} className="w-4 h-4 text-[#16A34A] shrink-0" />
                ) : (
                  <AlertTriangle strokeWidth={1.75} className="w-4 h-4 text-[#DC2626] shrink-0" />
                )}
                {!isSidebarCollapsed && (
                  <span className="text-xs font-bold truncate">
                    {isStoreOpen ? 'المطعم مفتوح' : 'المطعم مغلق'}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleToggleStoreStatus}
                disabled={statusToggling}
                className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-[#374151] hover:bg-[#4B5563] text-[#FFFFFF] transition-colors shrink-0"
              >
                {statusToggling ? '...' : isStoreOpen ? 'إغلاق' : 'فتح'}
              </button>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav
            data-lenis-prevent
            className="p-3 space-y-1.5 flex-1 min-h-0 overflow-y-auto overscroll-contain"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg font-bold text-xs sm:text-sm transition-colors ${
                    isActive
                      ? 'bg-[#C2410C] text-[#FFFFFF]'
                      : 'text-[#D1D5DB] hover:text-[#FFFFFF] hover:bg-[#374151]'
                  }`}
                >
                  <Icon strokeWidth={1.75} className="w-4 h-4 shrink-0" />
                  {!isSidebarCollapsed && (
                    <span className="flex-1 text-right truncate">{item.label}</span>
                  )}
                  {!isSidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`tabular-nums px-2 py-0.5 rounded-md text-[11px] font-extrabold shrink-0 ${
                        isActive
                          ? 'bg-[#9A3412] text-[#FFFFFF]'
                          : item.urgent
                          ? 'bg-[#C2410C] text-[#FFFFFF]'
                          : 'bg-[#374151] text-[#E5E7EB]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {!isSidebarCollapsed && (
              <div className="pt-4 mt-4 border-t border-[#374151] space-y-1.5">
                <div className="text-[11px] font-bold text-[#9CA3AF] px-2 pb-1">
                  أدوات الكاشير
                </div>

                <button
                  type="button"
                  onClick={handleToggleDemoMode}
                  className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                    demoMode
                      ? 'bg-[#C2410C]/20 border border-[#C2410C] text-[#FDBA74]'
                      : 'bg-[#374151]/60 hover:bg-[#374151] text-[#D1D5DB]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Database strokeWidth={1.75} className="w-4 h-4" />
                    <span>بيانات تجريبية</span>
                  </div>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded ${
                      demoMode ? 'bg-[#C2410C] text-[#FFFFFF]' : 'bg-[#1F2937] text-[#9CA3AF]'
                    }`}
                  >
                    {demoMode ? 'مفعّل' : 'معطل'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleSound()}
                  className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg bg-[#374151]/60 hover:bg-[#374151] text-[#D1D5DB] text-xs font-bold transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {soundChimeEnabled ? (
                      <Volume2 strokeWidth={1.75} className="w-4 h-4 text-[#86EFAC]" />
                    ) : (
                      <VolumeX strokeWidth={1.75} className="w-4 h-4 text-[#9CA3AF]" />
                    )}
                    <span>صوت الطلبات</span>
                  </div>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded ${
                      soundChimeEnabled
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#1F2937] text-[#9CA3AF]'
                    }`}
                  >
                    {soundChimeEnabled ? 'نشط' : 'مكتوم'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleRawbt(!rawbtDirectPrint)}
                  className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg bg-[#374151]/60 hover:bg-[#374151] text-[#D1D5DB] text-xs font-bold transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Printer
                      strokeWidth={1.75}
                      className={`w-4 h-4 ${
                        rawbtDirectPrint ? 'text-[#86EFAC]' : 'text-[#9CA3AF]'
                      }`}
                    />
                    <span>RawBT (أندرويد)</span>
                  </div>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded ${
                      rawbtDirectPrint
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#1F2937] text-[#9CA3AF]'
                    }`}
                  >
                    {rawbtDirectPrint ? 'مفعّل' : 'معطل'}
                  </span>
                </button>

                <a
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg bg-[#374151]/60 hover:bg-[#374151] text-[#D1D5DB] hover:text-[#FFFFFF] text-xs font-bold transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <ExternalLink strokeWidth={1.75} className="w-4 h-4 text-[#FDBA74]" />
                    <span>معاينة المتجر</span>
                  </div>
                </a>
              </div>
            )}
          </nav>

          {/* Cashier Profile Footer */}
          <div className="p-3 border-t border-[#374151] bg-[#111827] shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-9 h-9 rounded-lg bg-[#374151] flex items-center justify-center text-[#F9FAFB] shrink-0">
                  <User strokeWidth={1.75} className="w-4 h-4" />
                </div>
                {!isSidebarCollapsed && (
                  <div className="truncate">
                    <p className="text-xs font-bold text-[#FFFFFF] truncate">
                      {session.user?.email || 'admin@wingo.dz'}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF]">مدير النظام</p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#374151] hover:bg-[#DC2626] text-[#D1D5DB] hover:text-[#FFFFFF] flex items-center justify-center transition-colors shrink-0"
              >
                <LogOut strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* ======================================================== */}
        {/* MAIN WORKSPACE (Native Scrollable <main> with visible 8px scrollbar) */}
        {/* ======================================================== */}
        <main
          ref={mainScrollRef}
          data-lenis-prevent
          className="flex-1 min-w-0 min-h-0 lg:overflow-y-auto overscroll-contain pb-24 lg:pb-10 p-4 sm:p-6 lg:p-7"
        >
          <div ref={tabPanelRef} className="max-w-7xl mx-auto">
            {activeTab === 'orders' && (
              <LiveOrdersCenter
                orders={effectiveOrders}
                menuItems={menuItems}
                loading={ordersLoading && !demoMode}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onPrintOrder={handlePrintOrder}
                isSoundMuted={!soundChimeEnabled}
                onToggleSound={() => handleToggleSound()}
                autoPrintOnAccept={autoPrintOnAccept}
                onToggleAutoPrint={() => handleToggleAutoPrint()}
                isDemoMode={demoMode}
                onToggleDemoMode={handleToggleDemoMode}
                onRefresh={fetchOrders}
              />
            )}

            {activeTab === 'menu' && (
              <MenuManager
                menuItems={menuItems}
                loading={menuLoading}
                onToggleAvailability={handleToggleItemAvailability}
                onSaveItem={handleSaveItem}
                onDeleteItem={handleDeleteItem}
                onSeedMenu={handleSeedMenu}
              />
            )}

            {activeTab === 'promos' && (
              <PromoCodesManager
                promoCodes={promoCodes}
                orders={effectiveOrders}
                loading={menuLoading}
                onSavePromo={handleSavePromo}
                onTogglePromoActive={handleTogglePromoActive}
                onDeletePromo={handleDeletePromo}
              />
            )}

            {activeTab === 'analytics' && (
              <SalesAnalytics
                orders={effectiveOrders}
                menuItems={menuItems}
                isDemoMode={demoMode}
                onToggleDemoMode={handleToggleDemoMode}
              />
            )}

            {activeTab === 'settings' && (
              <StoreSettings
                settings={settings}
                onSaveSettings={handleSaveSettings}
                onToggleStoreStatus={handleToggleStoreStatus}
                onTestTelegram={handleTestTelegram}
                onTestPrint={handleTestPrint}
                rawbtDirectPrint={rawbtDirectPrint}
                onToggleRawbt={handleToggleRawbt}
                soundChimeEnabled={soundChimeEnabled}
                onToggleSoundChime={handleToggleSound}
                autoPrintOnAccept={autoPrintOnAccept}
                onToggleAutoPrint={handleToggleAutoPrint}
                loading={settingsLoading}
                statusToggling={statusToggling}
                savedMessage={settingsSavedMsg}
                telegramTestMessage={telegramTestMsg}
              />
            )}
          </div>
        </main>

        {/* ======================================================== */}
        {/* MOBILE / TABLET BOTTOM NAVIGATION BAR (< 1024px)         */}
        {/* ======================================================== */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#1F2937] text-[#F9FAFB] border-t border-[#374151] px-2 py-1.5 flex items-center justify-around safe-bottom">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex-1 min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 rounded-lg transition-colors relative ${
                  isActive ? 'text-[#FFFFFF]' : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                }`}
              >
                <div className="relative">
                  <Icon
                    strokeWidth={1.75}
                    className={`w-5 h-5 ${isActive ? 'text-[#FDBA74]' : ''}`}
                  />
                  {item.id === 'orders' && activeOrdersCount > 0 && (
                    <span className="tabular-nums absolute -top-1.5 -right-2.5 px-1.5 py-0.5 leading-none rounded-full text-[10px] font-extrabold bg-[#C2410C] text-[#FFFFFF]">
                      {activeOrdersCount}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold">{item.mobileLabel}</span>
                {isActive && (
                  <span className="w-6 h-0.5 rounded-full bg-[#C2410C] absolute bottom-0.5" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </ReactLenis>
  );
}
