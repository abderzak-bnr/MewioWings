// src/admin/AdminDashboard.tsx
// WINGO! Restaurant Operations Command Center & POS System (Arabic RTL)

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  Store,
  Flame,
  AlertCircle,
  CheckCircle2,
  Lock,
  Mail,
  User,
  ChevronLeft,
  ChevronRight,
  Menu as MenuIcon,
  X,
  Radio,
} from 'lucide-react';

import { LiveOrdersCenter } from './components/LiveOrdersCenter';
import { MenuManager, MenuItem } from './components/MenuManager';
import { SalesAnalytics } from './components/SalesAnalytics';
import { StoreSettings, StoreSettingsData } from './components/StoreSettings';
import {
  generateReceiptHtml,
  printWithRawBT,
  printReceiptViaIframe,
  playOrderChime,
  getSampleOrderForTestPrint,
} from './receiptPrinterHelper';

type DashboardTab = 'orders' | 'menu' | 'analytics' | 'settings';

export default function AdminDashboard() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>('orders');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  // Authentication State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');

  // Orders State
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);

  // Menu State
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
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

  // POS Printing & Audio Settings
  const [printReceiptHtml, setPrintReceiptHtml] = useState<string>('');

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

  // Check Supabase Auth Session on mount
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch initial data & Realtime subscriptions
  useEffect(() => {
    if (!session) return;

    fetchOrders();
    fetchMenuItems();
    fetchSettings();

    // Subscribe to Realtime Orders updates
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
            toast.success(`طلب جديد وصل! #${orderNum}`, {
              description: `${customerName} • ${Number(totalVal).toLocaleString('fr-DZ')} دج`,
              duration: 8000,
            });
            setOrders((prev) => [payload.new, ...prev]);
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

  // Auth Handlers
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccessMsg('');
    setAuthLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      toast.success('تم تسجيل الدخول بنجاح! مرحباً بك في لوحة WINGO!');
    } catch (err: any) {
      setAuthError(err.message || 'حدث خطأ في عملية تسجيل الدخول. تحقق من البريد وكلمة المرور.');
      toast.error('فشل تسجيل الدخول');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      setSession(null);
      toast.info('تم تسجيل الخروج بنجاح');
    } catch (err: any) {
      console.error('Logout error:', err);
    }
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
      toast.success('تم تفعيل صوت التنبيه للطلبات الجديدة');
    } else {
      toast.info('تم كتم صوت التنبيه للطلبات');
    }
  };

  // RawBT Toggle Handler
  const handleToggleRawbt = (enabled: boolean) => {
    setRawbtDirectPrint(enabled);
    try {
      localStorage.setItem('wingo_admin_rawbt_print', String(enabled));
    } catch {}
    if (enabled) {
      toast.success('تم تفعيل الطباعة المباشرة عبر RawBT (أندرويد)');
    } else {
      toast.info('تم تفعيل الطباعة الحرارية عبر نافذة المتصفح المعتادة');
    }
  };

  // Thermal Receipt Printing Handler
  const handlePrintOrder = (order: any) => {
    if (!order) return;
    const receiptHtml = generateReceiptHtml(order, menuItems);

    // 1. Set fallback HTML in DOM
    setPrintReceiptHtml(receiptHtml);

    // 2. Android POS Silent Print via RawBT intent
    if (rawbtDirectPrint) {
      printWithRawBT(receiptHtml);
      toast.info('تم إرسال أمر الطباعة إلى تطبيق RawBT');
      return;
    }

    // 3. Isolated Hidden Iframe Printing (Zero-size, in-viewport, no iOS zoom)
    printReceiptViaIframe(receiptHtml);
  };

  // Test Print Handler
  const handleTestPrint = () => {
    const sampleOrder = getSampleOrderForTestPrint();
    handlePrintOrder(sampleOrder);
    toast.success('تم إرسال وصل تجريبي (80mm) للطباعة الحرارية');
  };

  // Orders Actions
  const fetchOrders = async () => {
    setOrdersLoading(true);
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        setOrders(data);
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number | string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);

      if (!error) {
        setOrders((prev) =>
          prev.map((o) => (String(o.id) === String(orderId) ? { ...o, status: newStatus } : o))
        );
        const statusMap: Record<string, string> = {
          new: 'طلب جديد 🆕',
          preparing: 'قيد التحضير 🍳',
          completed: 'جاهز / تم التوصيل ✅',
          cancelled: 'ملغى ❌',
        };
        toast.success(`تم تحديث الطلب: ${statusMap[newStatus] || newStatus}`);
      } else {
        toast.error('تعذر تحديث حالة الطلب: ' + error.message);
      }
    } catch (err: any) {
      console.error('Error updating order status:', err);
      toast.error('خطأ في الاتصال بقاعدة البيانات');
    }
  };

  // Menu Actions
  const fetchMenuItems = async () => {
    setMenuLoading(true);
    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!error && data) {
        setMenuItems(data as MenuItem[]);
      }
    } catch (err) {
      console.error('Error fetching menu items:', err);
    } finally {
      setMenuLoading(false);
    }
  };

  const handleToggleItemAvailability = async (item: MenuItem) => {
    const updatedVal = !item.is_available;
    try {
      const { error } = await supabase
        .from('menu_items')
        .update({ is_available: updatedVal })
        .eq('id', item.id);

      if (error) {
        toast.error('تعذر تعديل التوفر: ' + error.message);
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
    if (isNew) {
      const { error } = await supabase.from('menu_items').insert([itemData]);
      if (error) {
        toast.error('تعذر إضافة الصنف: ' + error.message);
        throw error;
      }
      toast.success('تمت إضافة الصنف بنجاح إلى المنيو');
      await fetchMenuItems();
    } else {
      const { id, ...updates } = itemData;
      const { error } = await supabase.from('menu_items').update(updates).eq('id', id);
      if (error) {
        toast.error('تعذر تحديث بيانات الصنف: ' + error.message);
        throw error;
      }
      toast.success('تم تحديث الصنف بنجاح');
      setMenuItems((prev) =>
        prev.map((i) => (i.id === id ? ({ ...i, ...updates } as MenuItem) : i))
      );
    }
  };

  const handleDeleteItem = async (itemId: string | number) => {
    try {
      const { error } = await supabase.from('menu_items').delete().eq('id', itemId);
      if (error) {
        toast.error('تعذر حذف الصنف: ' + error.message);
      } else {
        toast.success('تم حذف الصنف من المنيو');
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
        // أحجام الأجنحة (wing_size)
        { id: 'wing_3', category: 'wing_size', name_ar: '3 قطع أجنحة', price: 350, image_url: '/images/wings-crispy-3.png', is_available: true, sort_order: 1 },
        { id: 'wing_6', category: 'wing_size', name_ar: '6 قطع أجنحة', price: 650, image_url: '/images/wings-crispy-6.png', is_available: true, sort_order: 2 },
        { id: 'wing_9', category: 'wing_size', name_ar: '9 قطع أجنحة', price: 950, image_url: '/images/wings-crispy-9.png', is_available: true, sort_order: 3 },
        { id: 'wing_12', category: 'wing_size', name_ar: '12 قطعة أجنحة', price: 1250, image_url: '/images/wings-crispy-12.png', is_available: true, sort_order: 4 },
        { id: 'wing_20', category: 'wing_size', name_ar: '20 قطعة أجنحة (دلو عائلي)', price: 1950, image_url: '/images/wings-crispy-20.png', is_available: true, sort_order: 5 },

        // صوصات الأجنحة (coating_sauce)
        { id: 'sauce_crispy', category: 'coating_sauce', name_ar: 'كريسبي (بدون صوص)', price: 0, image_url: '/images/wings-crispy-6.png', is_available: true, sort_order: 10 },
        { id: 'sauce_algeria', category: 'coating_sauce', name_ar: 'الصوص الجزائرية', price: 0, image_url: '/images/wings-algeria-6.png', is_available: true, sort_order: 11 },
        { id: 'sauce_bbq', category: 'coating_sauce', name_ar: 'باربكيو', price: 0, image_url: '/images/wings-bbq-6.png', is_available: true, sort_order: 12 },
        { id: 'sauce_buffalo', category: 'coating_sauce', name_ar: 'بافالو', price: 0, image_url: '/images/wings-buffalo-6.png', is_available: true, sort_order: 13 },

        // الصوصات الجانبية (dip)
        { id: 'dip_buffalo', category: 'dip', name_ar: 'بافالو', price: 30, image_url: '/images/dip-buffalo.png', is_available: true, sort_order: 20 },
        { id: 'dip_honey_mustard', category: 'dip', name_ar: 'هوني ماسترد', price: 30, image_url: '/images/dip-honey-mustard.png', is_available: true, sort_order: 21 },
        { id: 'dip_ranch', category: 'dip', name_ar: 'رانش', price: 30, image_url: '/images/dip-ranch.png', is_available: true, sort_order: 22 },
        { id: 'dip_cheese', category: 'dip', name_ar: 'صوص الجبن', price: 30, image_url: '/images/dip-cheese.png', is_available: true, sort_order: 23 },
        { id: 'dip_bbq', category: 'dip', name_ar: 'باربكيو', price: 30, image_url: '/images/dip-bbq.png', is_available: true, sort_order: 24 },
        { id: 'dip_ketchup', category: 'dip', name_ar: 'كاتشب', price: 30, image_url: '/images/dip-ketchup.png', is_available: true, sort_order: 25 },

        // الإضافات (side)
        { id: 'side_fries', category: 'side', name_ar: 'بطاطا مقلية', price: 200, image_url: '/images/side-fries.png?v=2', is_available: true, sort_order: 30 },
        { id: 'side_coleslaw', category: 'side', name_ar: 'سلطة الكرنب', price: 220, image_url: '/images/side-coleslaw.png', is_available: true, sort_order: 31 },

        // الوجبات الجاهزة (ready_box)
        { id: 'box_solo', category: 'ready_box', name_ar: 'سولو بوكس (SOLO BOX)', price: 850, image_url: '/images/wings-crispy-6.png', is_available: true, sort_order: 40 },
        { id: 'box_double', category: 'ready_box', name_ar: 'دابل بوكس (DOUBLE BOX)', price: 1450, image_url: '/images/wings-bbq-12.png', is_available: true, sort_order: 41 },
        { id: 'box_friends', category: 'ready_box', name_ar: 'فريندز بوكس (FRIENDS BOX)', price: 2150, image_url: '/images/wings-buffalo-12.png', is_available: true, sort_order: 42 },
        { id: 'box_party', category: 'ready_box', name_ar: 'بارتي بوكس (PARTY BOX)', price: 2750, image_url: '/images/wings-algeria-20.png', is_available: true, sort_order: 43 },
      ];

      const { error } = await supabase.from('menu_items').upsert(defaultItems, { onConflict: 'id' });
      if (error) {
        toast.error('تعذر استيراد المنيو: ' + error.message);
      } else {
        toast.success('تم استيراد قائمة الأصناف الافتراضية بنجاح');
        await fetchMenuItems();
      }
    } catch (err: any) {
      toast.error('خطأ أثناء الاستيراد: ' + err.message);
    } finally {
      setMenuLoading(false);
    }
  };

  // Settings Actions
  const fetchSettings = async () => {
    setSettingsLoading(true);
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (!error && data) {
        setSettings(data);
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

    // Optimistic local state update
    setSettings((s) => ({ ...s, is_open: nextStatus }));

    try {
      const { data, error } = await supabase
        .from('store_settings')
        .update({ is_open: nextStatus })
        .eq('id', 1)
        .select();

      if (error || !data || data.length === 0) {
        setSettings((s) => ({ ...s, is_open: prevStatus }));
        toast.error('فشل حفظ حالة المطعم: تحقق من صلاحيات الحساب');
      } else {
        const msg = nextStatus ? 'المطعم مفتوح الآن لاستقبال الطلبات' : 'المطعم مغلق حالياً';
        setSettingsSavedMsg(msg);
        toast.success(nextStatus ? 'تم فتح المطعم 🟢' : 'تم إغلاق المطعم 🔴');
        setTimeout(() => setSettingsSavedMsg(''), 3000);
      }
    } catch (err: any) {
      setSettings((s) => ({ ...s, is_open: prevStatus }));
      toast.error('فشل حفظ حالة المطعم');
    } finally {
      setStatusToggling(false);
    }
  };

  const handleSaveSettings = async (updated: StoreSettingsData) => {
    setSettingsSavedMsg('');
    try {
      const { error } = await supabase
        .from('store_settings')
        .upsert({
          id: 1,
          is_open: updated.is_open !== false,
          delivery_fee: Number(updated.delivery_fee) || 200,
          min_order_amount: Number(updated.min_order_amount) || 0,
          telegram_bot_token: updated.telegram_bot_token || '',
          telegram_chat_id: updated.telegram_chat_id || '',
        });

      if (!error) {
        setSettings(updated);
        setSettingsSavedMsg('تم حفظ الإعدادات بنجاح!');
        toast.success('تم حفظ إعدادات المتجر ونظام POS بنجاح');
        setTimeout(() => setSettingsSavedMsg(''), 3000);
      } else {
        toast.error('خطأ في حفظ الإعدادات: ' + error.message);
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
    setTelegramTestMsg('جارٍ إرسال الرسالة التجريبية...');
    try {
      const text = `🍗 تجربة تنبيهات مطعم WINGO! (المدية)\nاتصال سحابي ناجح بنظام الإشعارات الفورية للطلبات عبر التيليجرام.`;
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
        setTelegramTestMsg('تم إرسال الرسالة التجريبية إلى تيليجرام بنجاح!');
        toast.success('تم إرسال إشعار تجريبي إلى تيليجرام بنجاح');
      } else {
        const errDesc = data.description || 'تأكد من صحة التوكن والـ Chat ID';
        setTelegramTestMsg('فشل الإرسال: ' + errDesc);
        toast.error('فشل الإرسال: ' + errDesc);
      }
    } catch (err: any) {
      setTelegramTestMsg('خطأ في الاتصال بتيليجرام: ' + err.message);
      toast.error('خطأ في الاتصال بتيليجرام');
    }
  };

  // Active Pending Orders Count
  const activeOrdersCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing'
  ).length;

  // 1. Initial Loading Screen
  if (loading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4 text-white font-['Cairo'] select-none"
      >
        <div className="flex flex-col items-center gap-4">
          <div className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-600/10 border border-orange-500/20 shadow-xl shadow-orange-950/40">
            <Flame className="w-8 h-8 text-orange-500 animate-pulse" />
          </div>
          <div className="flex items-center gap-2 text-zinc-300 font-bold text-base">
            <RefreshCw className="w-4 h-4 text-orange-500 animate-spin" />
            <span>جارٍ تحميل نظام العمليات WINGO! POS...</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. Authentication Screen (Dark modern POS login card with Cairo typography)
  if (!session) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#090C10] flex items-center justify-center p-4 font-['Cairo'] text-zinc-100 selection:bg-orange-600 selection:text-white"
        style={{
          overflowX: 'hidden',
          maxWidth: '100vw',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <Toaster richColors position="top-center" dir="rtl" />

        <div className="w-full max-w-md bg-zinc-900/90 border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-black/80 backdrop-blur-xl relative overflow-hidden">
          {/* Subtle Top Brand Accent Light */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-orange-500 to-transparent blur-sm" />

          {/* Logo & Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-lg shadow-orange-600/30 mb-3">
              <Flame className="w-9 h-9" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight mb-1">
              WINGO! <span className="text-orange-500 text-lg">POS</span>
            </h1>
            <p className="text-xs text-zinc-400 font-medium">
              مركز العمليات وإدارة الطلبات الحية — المدية
            </p>
          </div>

          {/* Alert Messages */}
          {authError && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2.5 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span className="leading-relaxed">{authError}</span>
            </div>
          )}

          {authSuccessMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2.5 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{authSuccessMsg}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-zinc-400" />
                <span>البريد الإلكتروني للوحة التحكم</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@wingo.dz"
                className="w-full h-12 px-4 rounded-xl bg-zinc-950/80 border border-zinc-800 text-white text-base placeholder:text-zinc-600 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-zinc-400" />
                <span>كلمة المرور</span>
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-12 px-4 rounded-xl bg-zinc-950/80 border border-zinc-800 text-white text-base placeholder:text-zinc-600 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all font-sans"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full h-12 mt-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-black text-sm tracking-wide shadow-lg shadow-orange-600/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {authLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جارٍ التحقق من الحساب...</span>
                </>
              ) : (
                <>
                  <span>تسجيل الدخول إلى النظام</span>
                  <ChevronLeft className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Storefront Link */}
          <div className="mt-6 pt-5 border-t border-zinc-800/80 text-center">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs font-bold text-zinc-400 hover:text-orange-400 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>معاينة متجر الزبائن (WINGO! Menu)</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 3. Main Restaurant Operations Command Center Shell
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#0B0F17] text-zinc-100 font-['Cairo'] flex flex-col lg:flex-row selection:bg-orange-600 selection:text-white"
      style={{
        overflowX: 'hidden',
        maxWidth: '100vw',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Sonner Toaster Notifications */}
      <Toaster richColors position="top-center" dir="rtl" />

      {/* Hidden DOM Area for Fallback Thermal Receipt Printing */}
      <div
        id="admin-thermal-print-area"
        className="admin-thermal-print-area"
        style={{ display: 'none' }}
        dangerouslySetInnerHTML={{ __html: printReceiptHtml }}
      />

      {/* ======================================================== */}
      {/* MOBILE TOP BAR (< 1024px)                                */}
      {/* ======================================================== */}
      <header className="lg:hidden sticky top-0 z-40 bg-zinc-950/95 backdrop-blur-md border-b border-zinc-800/80 px-4 py-2.5 flex items-center justify-between">
        {/* Brand & Store Status */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center text-white shadow-md shadow-orange-600/30">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-black text-sm text-white">WINGO!</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                POS
              </span>
            </div>
            {/* Store Status Pill */}
            <button
              type="button"
              onClick={handleToggleStoreStatus}
              disabled={statusToggling}
              className="flex items-center gap-1 text-[11px] font-bold text-zinc-400 hover:text-white transition-colors"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  settings.is_open !== false
                    ? 'bg-emerald-500 shadow-sm shadow-emerald-500'
                    : 'bg-red-500'
                }`}
              />
              <span>{settings.is_open !== false ? 'مفتوح' : 'مغلق'}</span>
            </button>
          </div>
        </div>

        {/* Quick Actions (Sound, RawBT, Preview, Logout) */}
        <div className="flex items-center gap-1">
          {/* Sound Toggle */}
          <button
            type="button"
            onClick={() => handleToggleSound()}
            title={soundChimeEnabled ? 'كتم صوت التنبيه' : 'تشغيل صوت التنبيه'}
            className={`min-h-[44px] min-w-[44px] p-2 rounded-xl border flex items-center justify-center transition-all ${
              soundChimeEnabled
                ? 'bg-zinc-800/90 border-zinc-700 text-orange-400'
                : 'bg-zinc-900 border-zinc-800 text-zinc-500'
            }`}
          >
            {soundChimeEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* RawBT Quick Toggle */}
          <button
            type="button"
            onClick={() => handleToggleRawbt(!rawbtDirectPrint)}
            title={rawbtDirectPrint ? 'طباعة مباشرة عبر RawBT مفعلة' : 'طباعة المتصفح مفعلة'}
            className={`min-h-[44px] min-w-[44px] p-2 rounded-xl border flex items-center justify-center transition-all ${
              rawbtDirectPrint
                ? 'bg-emerald-950/60 border-emerald-600/50 text-emerald-400'
                : 'bg-zinc-900 border-zinc-800 text-zinc-500'
            }`}
          >
            <Printer className="w-4 h-4" />
          </button>

          {/* Storefront Preview */}
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            title="معاينة المتجر"
            className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
          </a>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            title="تسجيل الخروج"
            className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400 flex items-center justify-center transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ======================================================== */}
      {/* DESKTOP SIDEBAR (>= 1024px)                              */}
      {/* ======================================================== */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-zinc-950 border-l border-zinc-800/80 transition-all duration-300 z-30 ${
          isSidebarCollapsed ? 'w-20' : 'w-72'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-600 to-amber-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-orange-600/20">
              <Flame className="w-6 h-6" />
            </div>
            {!isSidebarCollapsed && (
              <div className="truncate">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-base text-white">WINGO!</span>
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-orange-600/20 text-orange-400 border border-orange-500/30">
                    POS
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 font-medium truncate">
                  مركز إدارة المطعم — المدية
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 flex items-center justify-center transition-colors shrink-0"
            title={isSidebarCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
          >
            {isSidebarCollapsed ? (
              <ChevronLeft className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Live Store Status Switch Banner */}
        <div className="p-3 border-b border-zinc-800/80">
          <div
            className={`rounded-xl border p-3 flex items-center justify-between transition-colors ${
              settings.is_open !== false
                ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                : 'bg-red-950/20 border-red-500/30 text-red-300'
            }`}
          >
            <div className="flex items-center gap-2 truncate">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                {settings.is_open !== false && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                )}
                <span
                  className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                    settings.is_open !== false ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
              </span>
              {!isSidebarCollapsed && (
                <span className="text-xs font-bold truncate">
                  {settings.is_open !== false ? 'المطعم مفتوح' : 'المطعم مغلق'}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleStoreStatus}
              disabled={statusToggling}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all ${
                settings.is_open !== false
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300'
                  : 'bg-red-500/20 hover:bg-red-500/30 text-red-300'
              }`}
            >
              {statusToggling ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <span>{settings.is_open !== false ? 'إغلاق' : 'فتح'}</span>
              )}
            </button>
          </div>
        </div>

        {/* Primary Navigation Tabs */}
        <nav className="p-3 space-y-1.5 flex-1 overflow-y-auto">
          {/* Tab 1: Live Orders */}
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-xs transition-all ${
              activeTab === 'orders'
                ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80'
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && (
              <span className="flex-1 text-right truncate">الطلبات الحية</span>
            )}
            {activeOrdersCount > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                  activeTab === 'orders'
                    ? 'bg-white text-orange-600'
                    : 'bg-orange-500 text-white animate-pulse'
                }`}
              >
                {activeOrdersCount}
              </span>
            )}
          </button>

          {/* Tab 2: Menu Manager */}
          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-xs transition-all ${
              activeTab === 'menu'
                ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80'
            }`}
          >
            <Package className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && (
              <span className="flex-1 text-right truncate">إدارة القائمة والمنيو</span>
            )}
            {!isSidebarCollapsed && menuItems.length > 0 && (
              <span className="text-[10px] text-zinc-500 font-bold shrink-0">
                {menuItems.length}
              </span>
            )}
          </button>

          {/* Tab 3: Sales Analytics */}
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-xs transition-all ${
              activeTab === 'analytics'
                ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80'
            }`}
          >
            <TrendingUp className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && (
              <span className="flex-1 text-right truncate">الإحصائيات والأداء</span>
            )}
          </button>

          {/* Tab 4: Store Settings */}
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-xs transition-all ${
              activeTab === 'settings'
                ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && (
              <span className="flex-1 text-right truncate">الإعدادات والطباعة</span>
            )}
          </button>

          {/* Quick Hardware & Sound Controls */}
          {!isSidebarCollapsed && (
            <div className="pt-4 mt-4 border-t border-zinc-900 space-y-2">
              <div className="text-[10px] font-bold text-zinc-500 uppercase px-2">
                أجهزة الكاشير والتنبيهات
              </div>

              {/* Sound Toggle */}
              <button
                type="button"
                onClick={() => handleToggleSound()}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-900/70 hover:bg-zinc-900 text-zinc-300 text-xs font-bold transition-all"
              >
                <div className="flex items-center gap-2">
                  {soundChimeEnabled ? (
                    <Volume2 className="w-4 h-4 text-orange-400" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-zinc-500" />
                  )}
                  <span>صوت التنبيه للطلبات</span>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded ${
                    soundChimeEnabled ? 'bg-orange-500/20 text-orange-400' : 'bg-zinc-800 text-zinc-500'
                  }`}
                >
                  {soundChimeEnabled ? 'مفعّل' : 'مكتوم'}
                </span>
              </button>

              {/* RawBT Toggle */}
              <button
                type="button"
                onClick={() => handleToggleRawbt(!rawbtDirectPrint)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-900/70 hover:bg-zinc-900 text-zinc-300 text-xs font-bold transition-all"
              >
                <div className="flex items-center gap-2">
                  <Printer
                    className={`w-4 h-4 ${rawbtDirectPrint ? 'text-emerald-400' : 'text-zinc-500'}`}
                  />
                  <span>طباعة مباشرة (RawBT)</span>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded ${
                    rawbtDirectPrint ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-500'
                  }`}
                >
                  {rawbtDirectPrint ? 'مفعّلة' : 'معطلة'}
                </span>
              </button>

              {/* Storefront Link */}
              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-900/70 hover:bg-zinc-900 text-zinc-300 text-xs font-bold transition-all"
              >
                <div className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-zinc-400" />
                  <span>معاينة متجر الزبائن</span>
                </div>
              </a>
            </div>
          )}
        </nav>

        {/* Cashier / Admin Profile Footer */}
        <div className="p-3 border-t border-zinc-800/80 bg-zinc-950/60">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 shrink-0">
                <User className="w-4 h-4" />
              </div>
              {!isSidebarCollapsed && (
                <div className="truncate">
                  <p className="text-xs font-bold text-white truncate">
                    {session.user?.email || 'admin@wingo.dz'}
                  </p>
                  <p className="text-[10px] text-zinc-400">مسؤول النظام (Admin POS)</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-red-950 hover:text-red-400 text-zinc-400 flex items-center justify-center transition-colors shrink-0"
              title="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ======================================================== */}
      {/* MAIN CONTENT AREA                                        */}
      {/* ======================================================== */}
      <main className="flex-1 min-w-0 min-h-screen overflow-y-auto pb-24 lg:pb-8 p-3 sm:p-5 lg:p-7">
        <AnimatePresence mode="wait">
          {activeTab === 'orders' && (
            <motion.div
              key="orders-center"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <LiveOrdersCenter
                orders={orders}
                menuItems={menuItems}
                loading={ordersLoading}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onPrintOrder={handlePrintOrder}
                isSoundMuted={!soundChimeEnabled}
                onToggleSound={() => handleToggleSound()}
                onRefresh={fetchOrders}
              />
            </motion.div>
          )}

          {activeTab === 'menu' && (
            <motion.div
              key="menu-manager"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <MenuManager
                menuItems={menuItems}
                loading={menuLoading}
                onToggleAvailability={handleToggleItemAvailability}
                onSaveItem={handleSaveItem}
                onDeleteItem={handleDeleteItem}
                onSeedMenu={handleSeedMenu}
              />
            </motion.div>
          )}

          {activeTab === 'analytics' && (
            <motion.div
              key="sales-analytics"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <SalesAnalytics orders={orders} menuItems={menuItems} />
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="store-settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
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
                loading={settingsLoading}
                statusToggling={statusToggling}
                savedMessage={settingsSavedMsg}
                telegramTestMessage={telegramTestMsg}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ======================================================== */}
      {/* MOBILE BOTTOM NAVIGATION BAR (< 1024px)                  */}
      {/* ======================================================== */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-zinc-950/95 backdrop-blur-lg border-t border-zinc-800/80 px-2 py-1.5 flex items-center justify-around safe-bottom">
        {/* Tab 1: Live Orders */}
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`flex-1 min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 rounded-xl transition-all relative ${
            activeTab === 'orders' ? 'text-orange-500' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5" />
            {activeOrdersCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-orange-600 text-white animate-pulse">
                {activeOrdersCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-bold">الطلبات</span>
          {activeTab === 'orders' && (
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 absolute bottom-0.5" />
          )}
        </button>

        {/* Tab 2: Menu */}
        <button
          type="button"
          onClick={() => setActiveTab('menu')}
          className={`flex-1 min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 rounded-xl transition-all relative ${
            activeTab === 'menu' ? 'text-orange-500' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Package className="w-5 h-5" />
          <span className="text-[11px] font-bold">القائمة</span>
          {activeTab === 'menu' && (
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 absolute bottom-0.5" />
          )}
        </button>

        {/* Tab 3: Analytics */}
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`flex-1 min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 rounded-xl transition-all relative ${
            activeTab === 'analytics' ? 'text-orange-500' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <TrendingUp className="w-5 h-5" />
          <span className="text-[11px] font-bold">الإحصائيات</span>
          {activeTab === 'analytics' && (
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 absolute bottom-0.5" />
          )}
        </button>

        {/* Tab 4: Settings */}
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex-1 min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 rounded-xl transition-all relative ${
            activeTab === 'settings' ? 'text-orange-500' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span className="text-[11px] font-bold">الإعدادات</span>
          {activeTab === 'settings' && (
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 absolute bottom-0.5" />
          )}
        </button>
      </nav>
    </div>
  );
}
