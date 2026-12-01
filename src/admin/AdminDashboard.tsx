// src/admin/AdminDashboard.tsx
// WINGO! Restaurant Operations & POS Command Center (Arabic RTL)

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
  AlertCircle,
  Lock,
  Mail,
  User,
  ChevronLeft,
  ChevronRight,
  UtensilsCrossed,
} from 'lucide-react';
import { gsap, useGSAP } from '../lib/gsap';

import { LiveOrdersCenter } from './components/LiveOrdersCenter';
import { MenuManager, MenuItem } from './components/MenuManager';
import { SalesAnalytics } from './components/SalesAnalytics';
import { StoreSettings, StoreSettingsData } from './components/StoreSettings';
import {
  generateReceiptHtml,
  printWithRawBT,
  printThermalReceipt,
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

  // Lenis + GSAP Ticker Sync
  const lenisRef = useRef<LenisRef>(null);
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

  // Scroll to top when changing tab
  useEffect(() => {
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
    setAuthLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      toast.success('تم تسجيل الدخول بنجاح');
    } catch (err: any) {
      setAuthError(err.message || 'تعذر تسجيل الدخول. يرجى التحقق من البريد الإلكتروني وكلمة المرور.');
      toast.error('فشل تسجيل الدخول');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      setSession(null);
      toast.info('تم تسجيل الخروج');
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

  // Thermal Receipt Printing Handler (Isolated hidden iframe only; never prints main window)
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

  // Test Print Handler
  const handleTestPrint = () => {
    const sampleOrder = getSampleOrderForTestPrint();
    handlePrintOrder(sampleOrder);
    toast.success('تم إرسال وصل تجريبي للطباعة (80mm)');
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
          new: 'جديد',
          preparing: 'قيد التحضير',
          completed: 'مكتمل',
          cancelled: 'ملغى',
        };
        toast.success(`تم تحديث حالة الطلب: ${statusMap[newStatus] || newStatus}`);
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
      toast.success('تمت إضافة الصنف بنجاح');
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

      const { error } = await supabase.from('menu_items').upsert(defaultItems, { onConflict: 'id' });
      if (error) {
        toast.error('تعذر استيراد القائمة: ' + error.message);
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
        setSettingsSavedMsg('تم حفظ الإعدادات بنجاح');
        toast.success('تم حفظ إعدادات المتجر بنجاح');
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

  const newOrdersCount = orders.filter((o) => o.status === 'new').length;
  const activeOrdersCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing'
  ).length;
  const isStoreOpen = settings.is_open !== false;

  const toasterThemeOptions = {
    style: {
      background: '#3D1408',
      border: '1px solid #5C200E',
      color: '#FFF8F0',
      fontFamily: 'Cairo, sans-serif',
    },
  };

  // 1. Initial Loading Screen
  if (loading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#2B0D05] flex flex-col items-center justify-center p-4 text-[#FFF8F0] font-['Cairo'] select-none"
      >
        <div className="flex flex-col items-center gap-3">
          <RefreshCw strokeWidth={1.75} className="w-6 h-6 text-[#FF7A00] animate-spin" />
          <div className="text-sm font-bold text-[#F3E8DC]">جارٍ تحميل لوحة التحكم...</div>
        </div>
      </div>
    );
  }

  // 2. Authentication Screen (Matched to WINGO! Storefront Espresso & Orange Identity)
  if (!session) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#2B0D05] flex items-center justify-center p-4 font-['Cairo'] text-[#FFF8F0] overflow-x-clip max-w-[100vw] w-full box-border"
      >
        <Toaster position="top-center" dir="rtl" toastOptions={toasterThemeOptions} />

        <div className="w-full max-w-md bg-[#3D1408] border border-[#5C200E] rounded-2xl p-6 sm:p-8 shadow-lg">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#FF7A00] text-[#2B0D05] mb-3">
              <UtensilsCrossed strokeWidth={1.75} className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-[#FFF8F0] tracking-tight">
              WINGO! <span className="text-[#FF7A00] font-bold text-base">POS</span>
            </h1>
            <p className="text-xs text-[#E2D3C4] mt-1">
              لوحة إدارة الطلبات والعمليات — المدية
            </p>
          </div>

          {authError && (
            <div className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs flex items-center gap-2 font-medium">
              <AlertCircle strokeWidth={1.75} className="w-4 h-4 shrink-0 text-red-400" />
              <span className="leading-relaxed">{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#F3E8DC] mb-1.5 flex items-center gap-1.5">
                <Mail strokeWidth={1.75} className="w-3.5 h-3.5 text-[#E2D3C4]" />
                <span>البريد الإلكتروني</span>
              </label>
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@wingo.dz"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#1D0903] border border-[#5C200E] text-[#FFF8F0] text-sm placeholder:text-[#E2D3C4]/45 focus:outline-none focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#F3E8DC] mb-1.5 flex items-center gap-1.5">
                <Lock strokeWidth={1.75} className="w-3.5 h-3.5 text-[#E2D3C4]" />
                <span>كلمة المرور</span>
              </label>
              <input
                type="password"
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#1D0903] border border-[#5C200E] text-[#FFF8F0] text-sm placeholder:text-[#E2D3C4]/45 focus:outline-none focus:border-[#FF7A00] focus:ring-1 focus:ring-[#FF7A00] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[48px] mt-2 rounded-xl bg-[#FF7A00] hover:bg-[#E56D00] disabled:opacity-60 text-[#2B0D05] font-extrabold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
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

          <div className="mt-6 pt-4 border-t border-[#5C200E] text-center">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E2D3C4] hover:text-[#FF7A00] transition-colors"
            >
              <ExternalLink strokeWidth={1.75} className="w-3.5 h-3.5" />
              <span>معاينة المتجر</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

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

  // 3. Main Unified WINGO! Storefront-Matched POS Operations Shell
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
        className="min-h-screen bg-[#2B0D05] text-[#FFF8F0] font-['Cairo'] flex flex-col lg:flex-row overflow-x-clip max-w-[100vw] w-full box-border selection:bg-[#FF7A00] selection:text-[#2B0D05]"
      >
        <Toaster position="top-center" dir="rtl" toastOptions={toasterThemeOptions} />

        {/* ======================================================== */}
        {/* MOBILE / TABLET TOP BAR (< 1024px)                       */}
        {/* ======================================================== */}
        <header className="lg:hidden sticky top-0 z-40 bg-[#3D1408] border-b border-[#5C200E] px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#FF7A00] flex items-center justify-center text-[#2B0D05] shrink-0">
              <UtensilsCrossed strokeWidth={1.75} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm text-[#FFF8F0]">WINGO!</span>
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#2B0D05] text-[#FF9433] border border-[#5C200E]">
                  POS
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleStoreStatus}
                disabled={statusToggling}
                className="flex items-center gap-1.5 text-[11px] font-bold text-[#E2D3C4] hover:text-[#FFF8F0]"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isStoreOpen ? 'bg-[#10B981]' : 'bg-red-500'
                  }`}
                />
                <span>{isStoreOpen ? 'المطعم مفتوح' : 'المطعم مغلق'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleSound()}
              aria-label={soundChimeEnabled ? 'كتم صوت التنبيه' : 'تشغيل صوت التنبيه'}
              title={soundChimeEnabled ? 'كتم صوت التنبيه' : 'تشغيل صوت التنبيه'}
              className={`min-h-[44px] min-w-[44px] rounded-lg border flex items-center justify-center transition-colors ${
                soundChimeEnabled
                  ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]'
                  : 'bg-[#2B0D05] border-[#5C200E] text-[#E2D3C4]'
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
                  ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]'
                  : 'bg-[#2B0D05] border-[#5C200E] text-[#E2D3C4]'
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
              className="min-h-[44px] min-w-[44px] rounded-lg bg-[#2B0D05] border border-[#5C200E] text-[#E2D3C4] hover:text-[#FFF8F0] flex items-center justify-center transition-colors"
            >
              <ExternalLink strokeWidth={1.75} className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="min-h-[44px] min-w-[44px] rounded-lg bg-[#2B0D05] border border-[#5C200E] text-[#E2D3C4] hover:text-red-400 flex items-center justify-center transition-colors"
            >
              <LogOut strokeWidth={1.75} className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* ======================================================== */}
        {/* DESKTOP COLLAPSIBLE SIDEBAR (>= 1024px)                  */}
        {/* ======================================================== */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 bg-[#3D1408] border-l border-[#5C200E] transition-all duration-200 z-30 sticky top-0 h-screen ${
            isSidebarCollapsed ? 'w-20' : 'w-64'
          }`}
        >
          {/* Brand Header */}
          <div className="p-4 border-b border-[#5C200E] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-9 h-9 rounded-lg bg-[#FF7A00] flex items-center justify-center text-[#2B0D05] shrink-0">
                <UtensilsCrossed strokeWidth={1.75} className="w-5 h-5" />
              </div>
              {!isSidebarCollapsed && (
                <div className="truncate">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-base text-[#FFF8F0]">WINGO!</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#2B0D05] text-[#FF9433] border border-[#5C200E]">
                      POS
                    </span>
                  </div>
                  <p className="text-[11px] text-[#E2D3C4] truncate">إدارة المطعم — المدية</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              aria-label={isSidebarCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
              className="w-8 h-8 rounded-lg bg-[#2B0D05] hover:bg-[#4A190B] border border-[#5C200E] text-[#E2D3C4] flex items-center justify-center transition-colors shrink-0"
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
          <div className="p-3 border-b border-[#5C200E]">
            <div
              className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                isStoreOpen
                  ? 'bg-[#10B981]/15 border-[#10B981]/35 text-[#34D399]'
                  : 'bg-red-950/50 border-red-500/35 text-red-300'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isStoreOpen ? 'bg-[#10B981]' : 'bg-red-500'
                  }`}
                />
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
                className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-[#2B0D05] border border-[#5C200E] text-[#FFF8F0] hover:bg-[#4A190B] transition-colors shrink-0"
              >
                {statusToggling ? '...' : isStoreOpen ? 'إغلاق' : 'فتح'}
              </button>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav data-lenis-prevent className="p-3 space-y-1.5 flex-1 overflow-y-auto overscroll-contain">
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
                      ? 'bg-[#FF7A00] text-[#2B0D05]'
                      : 'text-[#F3E8DC] hover:text-[#FFF8F0] hover:bg-[#4A190B]'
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
                          ? 'bg-[#2B0D05] text-[#FFF8F0]'
                          : item.urgent
                          ? 'bg-[#FF7A00]/20 text-[#FF9433] border border-[#FF7A00]/40'
                          : 'bg-[#2B0D05] text-[#E2D3C4] border border-[#5C200E]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {!isSidebarCollapsed && (
              <div className="pt-4 mt-4 border-t border-[#5C200E] space-y-1.5">
                <div className="text-[11px] font-bold text-[#E2D3C4]/70 px-2 pb-1">
                  أدوات الكاشير
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleSound()}
                  className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg bg-[#2B0D05] hover:bg-[#4A190B] border border-[#5C200E] text-[#F3E8DC] text-xs font-bold transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {soundChimeEnabled ? (
                      <Volume2 strokeWidth={1.75} className="w-4 h-4 text-[#10B981]" />
                    ) : (
                      <VolumeX strokeWidth={1.75} className="w-4 h-4 text-[#E2D3C4]/60" />
                    )}
                    <span>صوت الطلبات</span>
                  </div>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded ${
                      soundChimeEnabled
                        ? 'bg-[#10B981]/15 text-[#34D399]'
                        : 'bg-[#3D1408] text-[#E2D3C4]'
                    }`}
                  >
                    {soundChimeEnabled ? 'نشط' : 'مكتوم'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleRawbt(!rawbtDirectPrint)}
                  className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg bg-[#2B0D05] hover:bg-[#4A190B] border border-[#5C200E] text-[#F3E8DC] text-xs font-bold transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Printer
                      strokeWidth={1.75}
                      className={`w-4 h-4 ${
                        rawbtDirectPrint ? 'text-[#10B981]' : 'text-[#E2D3C4]/60'
                      }`}
                    />
                    <span>RawBT (أندرويد)</span>
                  </div>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded ${
                      rawbtDirectPrint
                        ? 'bg-[#10B981]/15 text-[#34D399]'
                        : 'bg-[#3D1408] text-[#E2D3C4]'
                    }`}
                  >
                    {rawbtDirectPrint ? 'مفعّل' : 'معطل'}
                  </span>
                </button>

                <a
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg bg-[#2B0D05] hover:bg-[#4A190B] border border-[#5C200E] text-[#F3E8DC] text-xs font-bold transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <ExternalLink strokeWidth={1.75} className="w-4 h-4 text-[#FF7A00]" />
                    <span>معاينة المتجر</span>
                  </div>
                </a>
              </div>
            )}
          </nav>

          {/* Cashier Profile Footer */}
          <div className="p-3 border-t border-[#5C200E] bg-[#2B0D05]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-9 h-9 rounded-lg bg-[#3D1408] border border-[#5C200E] flex items-center justify-center text-[#F3E8DC] shrink-0">
                  <User strokeWidth={1.75} className="w-4 h-4" />
                </div>
                {!isSidebarCollapsed && (
                  <div className="truncate">
                    <p className="text-xs font-bold text-[#FFF8F0] truncate">
                      {session.user?.email || 'admin@wingo.dz'}
                    </p>
                    <p className="text-[11px] text-[#E2D3C4]">مدير النظام</p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#3D1408] hover:bg-red-950 border border-[#5C200E] hover:border-red-500/40 text-[#E2D3C4] hover:text-red-300 flex items-center justify-center transition-colors shrink-0"
              >
                <LogOut strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* ======================================================== */}
        {/* MAIN WORKSPACE                                           */}
        {/* ======================================================== */}
        <main className="flex-1 min-w-0 min-h-screen pb-24 lg:pb-8 p-3 sm:p-5 lg:p-6">
          <div ref={tabPanelRef} className="max-w-7xl mx-auto">
            {activeTab === 'orders' && (
              <LiveOrdersCenter
                orders={orders}
                menuItems={menuItems}
                loading={ordersLoading}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onPrintOrder={handlePrintOrder}
                isSoundMuted={!soundChimeEnabled}
                onToggleSound={() => handleToggleSound()}
                autoPrintOnAccept={autoPrintOnAccept}
                onToggleAutoPrint={() => handleToggleAutoPrint()}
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

            {activeTab === 'analytics' && (
              <SalesAnalytics orders={orders} menuItems={menuItems} />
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
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#3D1408] border-t border-[#5C200E] px-2 py-1.5 flex items-center justify-around safe-bottom">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex-1 min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 rounded-lg transition-colors relative ${
                  isActive ? 'text-[#FF7A00]' : 'text-[#E2D3C4] hover:text-[#FFF8F0]'
                }`}
              >
                <div className="relative">
                  <Icon strokeWidth={1.75} className="w-5 h-5" />
                  {item.id === 'orders' && activeOrdersCount > 0 && (
                    <span className="tabular-nums absolute -top-1.5 -right-2.5 px-1.5 py-0.5 leading-none rounded-full text-[10px] font-extrabold bg-[#FF7A00] text-[#2B0D05]">
                      {activeOrdersCount}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold">{item.mobileLabel}</span>
                {isActive && (
                  <span className="w-5 h-0.5 rounded-full bg-[#FF7A00] absolute bottom-0.5" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </ReactLenis>
  );
}
