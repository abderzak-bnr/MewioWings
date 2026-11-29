import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag,
  Clock,
  Phone,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Plus,
  Trash2,
  Settings,
  LogOut,
  ExternalLink,
  DollarSign,
  TrendingUp,
  Package,
  Layers,
  Send,
  MessageCircle,
  Check,
  Eye,
  EyeOff,
  Pencil,
  X,
  Upload,
  Printer
} from 'lucide-react';

// Play crisp audio chime when new order arrives
function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12); // A5
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch (e) {
    console.warn('Audio notification unavailable', e);
  }
}

// Categories mapping and configuration
interface MenuCategory {
  key: string;
  label: string;
  legacyKeys?: string[];
}

const MENU_CATEGORIES: MenuCategory[] = [
  { key: 'wing_size', label: 'أحجام الأجنحة', legacyKeys: ['wings_count'] },
  { key: 'coating_sauce', label: 'صوصات الأجنحة' },
  { key: 'dip', label: 'الصوصات الجانبية', legacyKeys: ['dips'] },
  { key: 'side', label: 'الإضافات', legacyKeys: ['sides'] },
  { key: 'ready_box', label: 'الوجبات الجاهزة', legacyKeys: ['ready_boxes'] },
];

const CATEGORY_LABELS: Record<string, string> = {
  wing_size: 'أحجام الأجنحة',
  wings_count: 'أحجام الأجنحة',
  coating_sauce: 'صوصات الأجنحة',
  dip: 'الصوصات الجانبية',
  dips: 'الصوصات الجانبية',
  side: 'الإضافات',
  sides: 'الإضافات',
  ready_box: 'الوجبات الجاهزة',
  ready_boxes: 'الوجبات الجاهزة',
};

// Compress & resize image in browser via HTML5 Canvas (max 800px, WebP @ 0.8 quality)
function resolveAdminItemName(rawId: any, menuList: any[] = []): string {
  if (!rawId) return '';
  const strId = String(rawId).trim();
  const normalized = strId.replace(/^(dip_|side_|sauce_|box_)/, '').replace(/-/g, '_');

  const STATIC_MAP: Record<string, string> = {
    crispy: 'أجنحة مقرمشة كلاسيك',
    algeria: 'الصوص الجزائرية',
    algerian: 'الصوص الجزائرية',
    bbq: 'باربيكيو مدخن',
    buffalo: 'بافالو حار',
    garlic_mayo: 'مايونيز بالثوم',
    'garlic-mayo': 'مايونيز بالثوم',
    cheddar: 'شيدر دافئة',
    ranch: 'رانش كلاسيك',
    honey_mustard: 'هوني ماسترد',
    'honey-mustard': 'هوني ماسترد',
    spicy_mayo: 'مايونيز حار',
    'spicy-mayo': 'مايونيز حار',
    fries: 'بطاطا مقلية',
    coleslaw: 'سلطة الكرنب',
  };

  if (STATIC_MAP[strId]) return STATIC_MAP[strId];
  if (STATIC_MAP[normalized]) return STATIC_MAP[normalized];

  if (Array.isArray(menuList)) {
    const found = menuList.find((m) => {
      const mId = String(m.id || '').trim();
      const mNorm = mId.replace(/^(dip_|side_|sauce_|box_)/, '').replace(/-/g, '_');
      return mId === strId || mNorm === normalized || mId === `dip_${strId}` || mId === `side_${strId}`;
    });
    if (found && (found.name_ar || (found as any).name)) {
      return found.name_ar || (found as any).name;
    }
  }

  return strId;
}

// Dedicated 80mm High-Contrast Thermal Receipt Generator (POS / Kitchen Ready)
export function generateReceiptHtml(order: any, menuList: any[] = []): string {
  if (!order) return '';

  const orderNum = order.order_number || order.id || '---';
  const orderDate = new Date(order.created_at || Date.now());
  const dateStr =
    orderDate.toLocaleDateString('ar-DZ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }) || orderDate.toISOString().slice(0, 10);
  const timeStr = orderDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  const itemsList = Array.isArray(order.items) ? order.items : [];
  const subtotal =
    typeof order.subtotal === 'number'
      ? order.subtotal
      : itemsList.reduce(
          (acc: number, it: any) => acc + (Number(it.unitPrice || it.price || 0) * Number(it.qty || 1)),
          0
        );
  const deliveryFee = typeof order.delivery_fee === 'number' ? order.delivery_fee : 0;
  const total = typeof order.total === 'number' ? order.total : subtotal + deliveryFee;

  const customerName = order.customer_name || 'زبون WINGO!';
  const customerPhone = order.customer_phone || '---';
  const customerAddress = order.customer_address || 'توصيل محلي — المدية';
  const customerNotes = order.notes ? String(order.notes).trim() : '';

  const statusMap: Record<string, string> = {
    new: 'طلب جديد 🆕',
    preparing: 'قيد التحضير 🍳',
    delivering: 'في التوصيل 🛵',
    completed: 'مكتمل ✅',
    cancelled: 'ملغى ❌',
  };
  const orderStatusText = statusMap[order.status] || 'طلب مؤكد';

  const rowsHtml = itemsList
    .map((it: any) => {
      const qty = Number(it.qty) || 1;
      const unitPrice = Number(it.unitPrice || it.price || 0);
      const lineTotal = unitPrice * qty;
      const title = it.title || it.boxCode || it.name || 'وجبة أجنحة';

      const details: string[] = [];

      if (it.wingsCount) {
        details.push(`العدد: ${it.wingsCount} أجنحة`);
      }

      const sauce = resolveAdminItemName(it.sauceName || it.sauceId, menuList);
      if (sauce) {
        details.push(`الصوص: ${sauce}${it.spiceTitle ? ` (${it.spiceTitle})` : ''}`);
      } else if (it.spiceTitle) {
        details.push(`الحرارة: ${it.spiceTitle}`);
      }

      if (it.dipsBreakdown && Array.isArray(it.dipsBreakdown.items) && it.dipsBreakdown.items.length > 0) {
        const dStr = it.dipsBreakdown.items
          .map((d: any) => `${resolveAdminItemName(d.name || d.id, menuList)} (×${d.qty})`)
          .join(' + ');
        details.push(`صوصات ديب: ${dStr}`);
      } else if (it.selectedDips) {
        const arr = Object.keys(it.selectedDips).filter((k) => it.selectedDips[k] > 0);
        if (arr.length > 0) {
          const dStr = arr
            .map((k) => `${resolveAdminItemName(k, menuList)} (×${it.selectedDips[k]})`)
            .join(' + ');
          details.push(`صوصات ديب: ${dStr}`);
        }
      }

      if (it.resolvedSides && Array.isArray(it.resolvedSides) && it.resolvedSides.length > 0) {
        const sStr = it.resolvedSides
          .map((s: any) => `${resolveAdminItemName(s.name || s.id, menuList)} (×${s.qty})`)
          .join(' + ');
        details.push(`إضافات: ${sStr}`);
      } else if (it.selectedSides) {
        const arr = Object.keys(it.selectedSides).filter((k) => it.selectedSides[k] > 0);
        if (arr.length > 0) {
          const sStr = arr
            .map((k) => `${resolveAdminItemName(k, menuList)} (×${it.selectedSides[k]})`)
            .join(' + ');
          details.push(`إضافات: ${sStr}`);
        }
      }

      if (it.includesSummary) {
        details.push(`محتويات: ${it.includesSummary}`);
      }

      const detailsHtml =
        details.length > 0
          ? `<div style="font-size: 11px; color: #222; margin-top: 2px; line-height: 1.35;">${details
              .map((d) => `• ${d}`)
              .join('<br>')}</div>`
          : '';

      return `
        <tr style="border-bottom: 1px dashed #333;">
          <td style="padding: 5px 2px; vertical-align: top; text-align: right;">
            <div style="font-weight: 800; font-size: 13px; color: #000;">${title}</div>
            ${detailsHtml}
          </td>
          <td style="padding: 5px 4px; vertical-align: top; text-align: center; font-weight: 900; font-size: 13px; white-space: nowrap;">×${qty}</td>
          <td style="padding: 5px 2px; vertical-align: top; text-align: left; font-weight: 800; font-size: 12px; white-space: nowrap;">${lineTotal.toLocaleString(
            'fr-DZ'
          )} دج</td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>وصل طلب #${orderNum} — WINGO!</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      font-family: system-ui, -apple-system, 'Cairo', 'Segoe UI', Tahoma, sans-serif;
      direction: rtl;
      text-align: right;
      width: 80mm;
      max-width: 80mm;
      margin: 0 auto;
      padding: 4mm 3mm 8mm;
      background: #ffffff;
      color: #000000;
      font-size: 12px;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      text-align: center;
      padding-bottom: 6px;
      margin-bottom: 6px;
      border-bottom: 2px solid #000;
    }
    .brand-title {
      font-size: 24px;
      font-weight: 900;
      letter-spacing: -0.5px;
      margin-bottom: 1px;
    }
    .brand-sub {
      font-size: 12px;
      font-weight: 700;
      color: #111;
      margin-bottom: 1px;
    }
    .brand-city {
      font-size: 11px;
      color: #222;
    }
    .order-meta-box {
      padding: 5px 0;
      border-bottom: 1px dashed #000;
      margin-bottom: 6px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      margin-bottom: 2px;
    }
    .meta-row.highlight {
      font-size: 16px;
      font-weight: 900;
      margin-bottom: 3px;
      padding-bottom: 2px;
      border-bottom: 1px solid #000;
    }
    .customer-box {
      background: #f4f4f4;
      border: 1px solid #000;
      border-radius: 4px;
      padding: 5px 6px;
      margin-bottom: 6px;
      font-size: 12px;
    }
    .customer-row {
      margin-bottom: 2px;
      line-height: 1.35;
    }
    .customer-row strong {
      font-weight: 800;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 6px;
    }
    .items-table th {
      border-top: 1.5px solid #000;
      border-bottom: 1.5px solid #000;
      padding: 4px 2px;
      font-size: 11px;
      font-weight: 900;
    }
    .totals-box {
      border-top: 1.5px solid #000;
      padding-top: 5px;
      margin-bottom: 6px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      margin-bottom: 3px;
    }
    .grand-total-row {
      display: flex;
      justify-content: space-between;
      font-size: 16px;
      font-weight: 900;
      border-top: 2px solid #000;
      border-bottom: 2px solid #000;
      padding: 5px 0;
      margin: 5px 0;
    }
    .payment-pill {
      text-align: center;
      font-weight: 800;
      font-size: 12px;
      padding: 4px;
      border: 1px dashed #000;
      margin-bottom: 8px;
      background: #fafafa;
    }
    .footer {
      text-align: center;
      font-size: 11px;
      color: #333;
      border-top: 1px dashed #666;
      padding-top: 5px;
      margin-top: 5px;
    }
    @media print {
      body {
        width: 80mm !important;
        margin: 0 !important;
        padding: 4mm 3mm !important;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-title">🍗 WINGO!</div>
    <div class="brand-sub">أجنحة دجاج مقرمشة — المدية</div>
    <div class="brand-city">خدمة التوصيل السريع • وصل المطبخ / الزبون</div>
  </div>

  <div class="order-meta-box">
    <div class="meta-row highlight">
      <span>طلب رقم:</span>
      <span style="direction: ltr; font-weight: 900;">#${orderNum}</span>
    </div>
    <div class="meta-row">
      <span>التاريخ:</span>
      <span>${dateStr}</span>
    </div>
    <div class="meta-row">
      <span>الوقت:</span>
      <span style="direction: ltr; display: inline-block; font-weight: 700;">${timeStr}</span>
    </div>
    <div class="meta-row">
      <span>الحالة:</span>
      <span style="font-weight: 800;">${orderStatusText}</span>
    </div>
  </div>

  <div class="customer-box">
    <div class="customer-row">
      <strong>الزبون:</strong> <span>${customerName}</span>
    </div>
    <div class="customer-row">
      <strong>الهاتف:</strong> <span style="direction: ltr; font-weight: 900; display: inline-block;">${customerPhone}</span>
    </div>
    <div class="customer-row">
      <strong>العنوان:</strong> <span>${customerAddress}</span>
    </div>
    ${
      customerNotes
        ? `<div class="customer-row" style="color: #000; font-weight: 800; background: #e5e5e5; padding: 3px 5px; border-radius: 3px; margin-top: 3px;">
            <strong>ملاحظات:</strong> ${customerNotes}
          </div>`
        : ''
    }
  </div>

  <table class="items-table">
    <thead>
      <tr>
        <th style="text-align: right;">الصنف والتفاصيل</th>
        <th style="text-align: center; width: 35px;">الكمية</th>
        <th style="text-align: left; width: 68px;">السعر</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="totals-box">
    <div class="total-row">
      <span>المجموع الفرعي:</span>
      <span style="font-weight: 700;">${subtotal.toLocaleString('fr-DZ')} دج</span>
    </div>
    <div class="total-row">
      <span>رسوم التوصيل:</span>
      <span style="font-weight: 700;">${
        deliveryFee > 0 ? `${deliveryFee.toLocaleString('fr-DZ')} دج` : '0 دج (مجاني)'
      }</span>
    </div>
    <div class="grand-total-row">
      <span>المجموع الإجمالي:</span>
      <span>${total.toLocaleString('fr-DZ')} دج</span>
    </div>
  </div>

  <div class="payment-pill">
    طريقة الدفع: الدفع عند الاستلام (Cash on Delivery)
  </div>

  <div class="footer">
    <div>شكراً لاختياركم WINGO! — نتمنى لكم وجبة شهية 🍗</div>
    <div style="font-size: 10px; margin-top: 2px; color: #555;">WINGO! POS SYSTEM • وقت الطباعة: ${new Date().toLocaleTimeString(
      'fr-FR',
      { hour: '2-digit', minute: '2-digit' }
    )}</div>
  </div>
</body>
</html>`;
}

// Dispatches formatted HTML receipt directly to RawBT Android Print Service
function printWithRawBT(receiptHtml: string) {
  try {
    const base64Data = btoa(unescape(encodeURIComponent(receiptHtml)));
    const intentUrl = `intent:data:text/html;base64,${base64Data}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;

    // Attempt direct intent navigation
    const a = document.createElement('a');
    a.href = intentUrl;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try {
        a.remove();
      } catch (e) {}
    }, 1200);
  } catch (err) {
    console.error('RawBT print error:', err);
    alert('تعذر إرسال الوصل لتطبيق RawBT. يرجى التأكد من تثبيت تطبيق RawBT على جهازك.');
  }
}

function compressImageToWebP(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('تعذر تحميل الصورة للمعالجة'));
    };
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      const maxDim = 800;

      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('فشل ضغط الصورة إلى WebP'));
          }
        },
        'image/webp',
        0.8
      );
    };
    img.src = objectUrl;
  });
}

export default function AdminDashboard() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'orders' | 'menu' | 'settings'>('orders');

  // Auth States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');

  // Orders State
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');

  // Thermal Receipt Printing State & RawBT Direct Print
  const [printReceiptHtml, setPrintReceiptHtml] = useState<string>('');
  const [rawbtDirectPrint, setRawbtDirectPrint] = useState<boolean>(() => {
    try {
      return localStorage.getItem('wingo_admin_rawbt_print') === 'true';
    } catch {
      return false;
    }
  });

  const toggleRawbtPrint = () => {
    const nextVal = !rawbtDirectPrint;
    setRawbtDirectPrint(nextVal);
    try {
      localStorage.setItem('wingo_admin_rawbt_print', String(nextVal));
    } catch {}
  };

  // Menu State
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [itemFormName, setItemFormName] = useState('');
  const [itemFormCategory, setItemFormCategory] = useState('wing_size');
  const [itemFormPrice, setItemFormPrice] = useState(0);
  const [itemFormImage, setItemFormImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Settings State
  const [settings, setSettings] = useState<any>({
    id: 1,
    is_open: true,
    delivery_fee: 200,
    telegram_bot_token: '',
    telegram_chat_id: '',
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [telegramTestMsg, setTelegramTestMsg] = useState('');
  const [statusToggling, setStatusToggling] = useState(false);

  // Check auth session on mount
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

  // Fetch data when session changes
  useEffect(() => {
    if (session) {
      fetchOrders();
      fetchMenuItems();
      fetchSettings();

      // Subscribe to Realtime Orders
      const channel = supabase
        .channel('admin-live-orders')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'orders' },
          (payload) => {
            if (payload.eventType === 'INSERT') {
              playOrderChime();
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
    }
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
    } catch (err: any) {
      setAuthError(err.message || 'حدث خطأ في عملية تسجيل الدخول');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  // Orders Functions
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

  const handlePrintOrder = (order: any) => {
    if (!order) return;
    const receiptHtml = generateReceiptHtml(order, menuItems);

    // 1. Android POS Direct Silent Printing via RawBT Service
    if (rawbtDirectPrint) {
      printWithRawBT(receiptHtml);
      return;
    }

    // 2. Set receipt HTML in DOM for iOS Safari print redirection safety
    setPrintReceiptHtml(receiptHtml);

    // 3. Isolated Hidden Iframe Printing (PC / Desktop / iOS Safari / Kiosk POS)
    const oldIframe = document.getElementById('wingo-thermal-receipt-iframe');
    if (oldIframe) {
      try {
        oldIframe.remove();
      } catch (e) {}
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'wingo-thermal-receipt-iframe';
    // Style safely inside viewport bounds with zero size to eliminate iOS horizontal scroll & layout shift
    iframe.style.position = 'fixed';
    iframe.style.top = '0';
    iframe.style.left = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.visibility = 'hidden';
    iframe.style.zIndex = '-1';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.setAttribute('tabindex', '-1');

    document.body.appendChild(iframe);

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      try {
        iframe.remove();
      } catch (e) {}
    };

    // Remove reliably on afterprint from iframe or parent window
    try {
      iframe.contentWindow?.addEventListener('afterprint', cleanup);
    } catch (e) {}
    try {
      window.addEventListener('afterprint', cleanup, { once: true });
    } catch (e) {}

    // Fallback removal timeout (since iOS Safari/Chrome does not always fire afterprint reliably)
    const fallbackTimer = setTimeout(cleanup, 4000);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      cleanup();
      clearTimeout(fallbackTimer);
      return;
    }

    doc.open();
    doc.write(receiptHtml);
    doc.close();

    // Trigger printing once content & fonts settle
    setTimeout(() => {
      try {
        // DO NOT call iframe.contentWindow?.focus() - calling focus() on a hidden iframe causes iOS WebKit to auto-zoom and shift the viewport!
        iframe.contentWindow?.print();
      } catch (err) {
        console.error('Thermal receipt print error:', err);
        cleanup();
        clearTimeout(fallbackTimer);
      }
    }, 300);
  };

  const handleUpdateOrderStatus = async (orderId: number, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);
      if (!error) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
        );
      }
    } catch (err) {
      console.error('Error updating order status:', err);
    }
  };

  // Menu Functions
  const fetchMenuItems = async () => {
    setMenuLoading(true);
    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!error && data) {
        setMenuItems(data);
      }
    } catch (err) {
      console.error('Error fetching menu items:', err);
    } finally {
      setMenuLoading(false);
    }
  };

  // Seed / Sync Menu Items from standard defaults using .upsert(rows, { onConflict: 'id' })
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
        console.error('Menu bulk upsert error:', error);
        alert('تعذر استيراد المنيو: ' + (error.message || JSON.stringify(error)));
      } else {
        await fetchMenuItems();
      }
    } catch (err: any) {
      console.error('Menu sync exception:', err);
      alert('خطأ أثناء المزامنة: ' + (err.message || String(err)));
    } finally {
      setMenuLoading(false);
    }
  };

  const handleToggleItemAvailability = async (item: any) => {
    const updatedVal = !item.is_available;
    try {
      const { error } = await supabase
        .from('menu_items')
        .update({ is_available: updatedVal })
        .eq('id', item.id);
      if (error) {
        console.error('Toggle availability error:', error);
        alert('تعذر تعديل التوفر: ' + error.message);
      } else {
        setMenuItems((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, is_available: updatedVal } : i))
        );
      }
    } catch (err: any) {
      console.error('Error toggling availability:', err);
    }
  };

  const handleDeleteMenuItem = async (item: any) => {
    if (!confirm(`هل أنت متأكد من حذف الصنف "${item.name_ar}" من المنيو؟`)) return;
    try {
      const { error } = await supabase.from('menu_items').delete().eq('id', item.id);
      if (error) {
        console.error('Delete item error:', error);
        alert('تعذر حذف الصنف: ' + error.message);
      } else {
        setMenuItems((prev) => prev.filter((i) => i.id !== item.id));
      }
    } catch (err: any) {
      console.error('Error deleting menu item:', err);
      alert('خطأ: ' + err.message);
    }
  };

  const handleOpenAddModal = (catKey: string = 'wing_size') => {
    setEditingItem(null);
    setItemFormName('');
    setItemFormCategory(catKey);
    setItemFormPrice(0);
    setItemFormImage('');
    setIsItemModalOpen(true);
  };

  const handleOpenEditModal = (item: any) => {
    setEditingItem(item);
    setItemFormName(item.name_ar || '');
    setItemFormCategory(item.category || 'wing_size');
    setItemFormPrice(item.price || 0);
    setItemFormImage(item.image_url || '');
    setIsItemModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset file input value so selecting the same file again triggers onChange
    e.target.value = '';

    if (!file.type.startsWith('image/')) {
      alert('يرجى اختيار ملف صورة صالح (PNG, JPG, WebP)');
      return;
    }

    setUploadingImage(true);
    try {
      // 1. Compress & resize via Canvas (max 800px, WebP @ 0.8 quality)
      const webpBlob = await compressImageToWebP(file);

      // 2. Upload to Supabase Storage bucket 'menu-images' with unique filename
      const fileName = `${Date.now()}.webp`;
      const { data, error } = await supabase.storage
        .from('menu-images')
        .upload(fileName, webpBlob, {
          contentType: 'image/webp',
          upsert: true,
        });

      if (error) {
        throw error;
      }

      // 3. Retrieve public URL
      const { data: urlData } = supabase.storage
        .from('menu-images')
        .getPublicUrl(fileName);

      if (urlData?.publicUrl) {
        setItemFormImage(urlData.publicUrl);
      }
    } catch (err: any) {
      console.error('Image upload error:', err);
      alert('فشل رفع الصورة إلى Supabase: ' + (err.message || 'خطأ غير معروف') + '\nتأكد من إنشاء Storage Bucket باسم menu-images بصلاحية Public، أو يمكنك إدخال مسار الصورة يدوياً.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemFormName.trim()) return;

    try {
      if (editingItem) {
        // Update existing item
        const { error } = await supabase
          .from('menu_items')
          .update({
            name_ar: itemFormName.trim(),
            category: itemFormCategory,
            price: Number(itemFormPrice) || 0,
            image_url: itemFormImage.trim() || null,
          })
          .eq('id', editingItem.id);

        if (error) {
          console.error('Update item error:', error);
          alert('تعذر تحديث الصنف: ' + error.message);
        } else {
          setMenuItems((prev) =>
            prev.map((i) =>
              i.id === editingItem.id
                ? {
                    ...i,
                    name_ar: itemFormName.trim(),
                    category: itemFormCategory,
                    price: Number(itemFormPrice) || 0,
                    image_url: itemFormImage.trim() || null,
                  }
                : i
            )
          );
          setIsItemModalOpen(false);
        }
      } else {
        // Insert new item with clean string ID
        const newId = `${itemFormCategory}_${Date.now()}`;
        const payload = {
          id: newId,
          name_ar: itemFormName.trim(),
          category: itemFormCategory,
          price: Number(itemFormPrice) || 0,
          image_url: itemFormImage.trim() || null,
          is_available: true,
          sort_order: menuItems.length + 1,
        };

        const { error } = await supabase.from('menu_items').insert([payload]);
        if (error) {
          console.error('Add item error:', error);
          alert('تعذر إضافة الصنف: ' + error.message);
        } else {
          await fetchMenuItems();
          setIsItemModalOpen(false);
        }
      }
    } catch (err: any) {
      console.error('Save item error:', err);
      alert('خطأ: ' + err.message);
    }
  };

  // Settings Functions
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

    // Optimistically update local state
    setSettings((s: any) => ({ ...s, is_open: nextStatus }));

    try {
      const { data, error } = await supabase
        .from('store_settings')
        .update({ is_open: nextStatus })
        .eq('id', 1)
        .select();

      if (error || !data || data.length === 0) {
        // Revert toggle and show Arabic alert
        setSettings((s: any) => ({ ...s, is_open: prevStatus }));
        alert('فشل حفظ الحالة: تحقق من صلاحيات الحساب');
      } else {
        setSettingsSavedMsg(nextStatus ? 'تم فتح المطعم' : 'تم إغلاق المطعم');
        setTimeout(() => setSettingsSavedMsg(''), 3000);
      }
    } catch (err: any) {
      setSettings((s: any) => ({ ...s, is_open: prevStatus }));
      alert('فشل حفظ الحالة: تحقق من صلاحيات الحساب');
    } finally {
      setStatusToggling(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSavedMsg('');
    try {
      const { error } = await supabase
        .from('store_settings')
        .upsert({
          id: 1,
          is_open: settings.is_open !== false,
          delivery_fee: Number(settings.delivery_fee) || 200,
          telegram_bot_token: settings.telegram_bot_token || '',
          telegram_chat_id: settings.telegram_chat_id || '',
        });

      if (!error) {
        setSettingsSavedMsg('تم حفظ الإعدادات بنجاح!');
        setTimeout(() => setSettingsSavedMsg(''), 3000);
      } else {
        alert('خطأ في حفظ الإعدادات: ' + error.message);
      }
    } catch (err: any) {
      alert('خطأ في حفظ الإعدادات: ' + err.message);
    }
  };

  const handleTestTelegram = async () => {
    if (!settings.telegram_bot_token || !settings.telegram_chat_id) {
      alert('يرجى كتابة توكن البوت ومعرف المحادثة أولاً');
      return;
    }
    setTelegramTestMsg('جارٍ الإرسال...');
    try {
      const text = `اختبار تنبيهات مطعم WINGS (المدية)!\nاتصال ناجح بنظام الإشعارات الفورية.`;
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
      } else {
        setTelegramTestMsg('فشل الإرسال: ' + (data.description || 'تأكد من التوكن والـ Chat ID'));
      }
    } catch (err: any) {
      setTelegramTestMsg('خطأ في الاتصال بتيليجرام: ' + err.message);
    }
  };

  // Calculations for Stats Strip
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayOrders = orders.filter(
    (o) => new Date(o.created_at).getTime() >= todayStart.getTime()
  );
  const todayRevenue = todayOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (o.total || 0), 0);
  const pendingCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing'
  ).length;

  const filteredOrders = orders.filter((o) => {
    if (statusFilter === 'all') return true;
    return o.status === statusFilter;
  });

  // Loading Screen
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#14100E', color: '#FFFFFF', fontFamily: "'Cairo', sans-serif" }}>
        <div style={{ textAlign: 'center' }}>
          <RefreshCw className="animate-spin" size={32} style={{ color: '#FF7A00', margin: '0 auto 12px' }} />
          <div>جارٍ تحميل لوحة الإدارة...</div>
        </div>
      </div>
    );
  }

  // 1. LOGIN / SIGNUP SCREEN
  if (!session) {
    return (
      <div dir="rtl" style={{ minHeight: '100vh', backgroundColor: '#14100E', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', fontFamily: "'Cairo', sans-serif" }}>
        <div style={{ width: '100%', maxWidth: '420px', backgroundColor: '#211A17', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '32px 24px', boxShadow: '0 20px 40px rgba(0,0,0,0.6)' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '56px', height: '56px', borderRadius: '18px', backgroundColor: 'rgba(255,122,0,0.12)', border: '1px solid rgba(255,122,0,0.3)', marginBottom: '14px' }}>
              <Package size={28} style={{ color: '#FF7A00' }} />
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 900, color: '#FFFFFF', marginBottom: '6px' }}>WINGO! — لوحة الإدارة</h1>
            <p style={{ fontSize: '13px', color: '#8E9BAE' }}>سجّل الدخول لإدارة الطلبات والمنيو والإعدادات</p>
          </div>

          {authError && (
            <div style={{ backgroundColor: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: '12px', padding: '10px 14px', color: '#FCA5A5', fontSize: '13px', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={16} />
              <span>{authError}</span>
            </div>
          )}

          {authSuccessMsg && (
            <div style={{ backgroundColor: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.4)', borderRadius: '12px', padding: '10px 14px', color: '#86EFAC', fontSize: '13px', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} />
              <span>{authSuccessMsg}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>البريد الإلكتروني</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@gmail.com"
                style={{ width: '100%', height: '46px', padding: '0 14px', backgroundColor: '#14100E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', color: '#FFFFFF', fontSize: '16px', fontFamily: "'Cairo', sans-serif", outline: 'none' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>كلمة المرور</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ width: '100%', height: '46px', padding: '0 14px', backgroundColor: '#14100E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', color: '#FFFFFF', fontSize: '16px', fontFamily: "'Cairo', sans-serif", outline: 'none' }}
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              style={{ width: '100%', height: '48px', backgroundColor: '#FF7A00', border: 'none', borderRadius: '14px', color: '#FFFFFF', fontSize: '15px', fontWeight: 900, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', transition: 'background 0.2s', marginTop: '6px' }}
            >
              {authLoading ? (
                <RefreshCw className="animate-spin" size={18} />
              ) : (
                <span>تسجيل الدخول</span>
              )}
            </button>
          </form>

          {/* Return to Store Link */}
          <div style={{ marginTop: '22px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '16px', textAlign: 'center' }}>
            <a href="/" style={{ color: '#FF7A00', fontSize: '13px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span>العودة لمتجر WINGS</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 2. DASHBOARD SHELL
  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        width: '100%',
        maxWidth: '100vw',
        overflowX: 'hidden',
        boxSizing: 'border-box',
        backgroundColor: '#14100E',
        color: '#FFFFFF',
        fontFamily: "'Cairo', sans-serif",
        paddingBottom: '60px',
      }}
    >
      
      {/* Top Navigation Bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backgroundColor: 'rgba(11, 18, 33, 0.94)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          width: '100%',
          maxWidth: '100vw',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '12px', backgroundColor: '#FF7A00', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '18px', color: '#FFFFFF' }}>
            W
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 900, lineHeight: 1.2 }}>WINGS لوحة الإدارة</div>
            <div style={{ fontSize: '11px', color: '#8E9BAE' }}>{session.user?.email}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* RawBT Direct Print Toggle (Android POS / Direct Silent Thermal Print) */}
          <button
            type="button"
            onClick={toggleRawbtPrint}
            title={rawbtDirectPrint ? 'الطباعة المباشرة عبر RawBT (أندرويد) مفعلة' : 'الطباعة القياسية (80mm) مفعلة — انقر لتفعيل طباعة RawBT المباشرة للأندرويد'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              backgroundColor: rawbtDirectPrint ? 'rgba(16,185,129,0.18)' : 'rgba(255,255,255,0.06)',
              border: rawbtDirectPrint ? '1px solid rgba(16,185,129,0.5)' : '1px solid rgba(255,255,255,0.12)',
              borderRadius: '9999px',
              color: rawbtDirectPrint ? '#10B981' : '#8E9BAE',
              fontSize: '11.5px',
              fontWeight: 800,
              cursor: 'pointer',
              fontFamily: "'Cairo', sans-serif",
              transition: 'all 0.15s ease',
            }}
          >
            <Printer size={13} style={{ color: rawbtDirectPrint ? '#10B981' : '#8E9BAE' }} />
            <span>طباعة RawBT: {rawbtDirectPrint ? 'مفعّلة' : 'معطلة'}</span>
          </button>

          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '9999px', color: '#FFFFFF', fontSize: '12px', fontWeight: 700, textDecoration: 'none' }}
          >
            <span>معاينة المتجر</span>
            <ExternalLink size={13} />
          </a>

          <button
            onClick={handleLogout}
            title="تسجيل الخروج"
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', backgroundColor: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '50%', color: '#EF4444', cursor: 'pointer' }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div style={{ maxWidth: '960px', width: '100%', margin: '0 auto', padding: '16px', boxSizing: 'border-box' }}>

        {/* Tab Switcher */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', backgroundColor: '#211A17', padding: '5px', borderRadius: '16px', marginBottom: '20px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setActiveTab('orders')}
            style={{
              padding: '10px 8px',
              borderRadius: '12px',
              border: 'none',
              backgroundColor: activeTab === 'orders' ? '#FF7A00' : 'transparent',
              color: activeTab === 'orders' ? '#FFFFFF' : '#8E9BAE',
              fontSize: '13px',
              fontWeight: 800,
              fontFamily: "'Cairo', sans-serif",
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              transition: 'all 0.2s',
            }}
          >
            <ShoppingBag size={16} />
            <span>الطلبات الحية</span>
            {pendingCount > 0 && (
              <span style={{ backgroundColor: activeTab === 'orders' ? '#FFFFFF' : '#FF7A00', color: activeTab === 'orders' ? '#FF7A00' : '#FFFFFF', fontSize: '10px', fontWeight: 900, padding: '1px 6px', borderRadius: '9999px' }}>
                {pendingCount}
              </span>
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setActiveTab('menu')}
            style={{
              padding: '10px 8px',
              borderRadius: '12px',
              border: 'none',
              backgroundColor: activeTab === 'menu' ? '#FF7A00' : 'transparent',
              color: activeTab === 'menu' ? '#FFFFFF' : '#8E9BAE',
              fontSize: '13px',
              fontWeight: 800,
              fontFamily: "'Cairo', sans-serif",
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              transition: 'all 0.2s',
            }}
          >
            <Layers size={16} />
            <span>إدارة المنيو</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setActiveTab('settings')}
            style={{
              padding: '10px 8px',
              borderRadius: '12px',
              border: 'none',
              backgroundColor: activeTab === 'settings' ? '#FF7A00' : 'transparent',
              color: activeTab === 'settings' ? '#FFFFFF' : '#8E9BAE',
              fontSize: '13px',
              fontWeight: 800,
              fontFamily: "'Cairo', sans-serif",
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              transition: 'all 0.2s',
            }}
          >
            <Settings size={16} />
            <span>الإعدادات</span>
          </motion.button>
        </div>

        {/* ==============================================================
            TAB 1: LIVE ORDERS
            ============================================================== */}
        {activeTab === 'orders' && (
          <div>
            {/* Top Stats Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '18px' }}>
              <div style={{ backgroundColor: '#211A17', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '16px', padding: '14px', textAlign: 'center' }}>
                <div style={{ fontSize: '11px', color: '#8E9BAE', fontWeight: 700, marginBottom: '4px' }}>طلبات اليوم</div>
                <div style={{ fontSize: '20px', fontWeight: 900, color: '#FF7A00' }}>{todayOrders.length}</div>
              </div>

              <div style={{ backgroundColor: '#211A17', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '16px', padding: '14px', textAlign: 'center' }}>
                <div style={{ fontSize: '11px', color: '#8E9BAE', fontWeight: 700, marginBottom: '4px' }}>مبيعات اليوم</div>
                <div style={{ fontSize: '18px', fontWeight: 900, color: '#10B981' }}>{todayRevenue.toLocaleString('fr-DZ')} دج</div>
              </div>

              <div style={{ backgroundColor: '#211A17', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '16px', padding: '14px', textAlign: 'center' }}>
                <div style={{ fontSize: '11px', color: '#8E9BAE', fontWeight: 700, marginBottom: '4px' }}>قيد التحضير</div>
                <div style={{ fontSize: '20px', fontWeight: 900, color: '#F59E0B' }}>{pendingCount}</div>
              </div>
            </div>

            {/* Filter Pills */}
            <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '10px', marginBottom: '14px' }}>
              {[
                { id: 'all', label: 'الكل' },
                { id: 'new', label: 'جديد' },
                { id: 'preparing', label: 'قيد التحضير' },
                { id: 'delivering', label: 'في التوصيل' },
                { id: 'completed', label: 'مكتمل' },
                { id: 'cancelled', label: 'ملغى' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '9999px',
                    fontSize: '11px',
                    fontWeight: 700,
                    fontFamily: "'Cairo', sans-serif",
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    border: '1px solid',
                    backgroundColor: statusFilter === f.id ? '#FF7A00' : 'rgba(255,255,255,0.05)',
                    borderColor: statusFilter === f.id ? '#FF7A00' : 'rgba(255,255,255,0.1)',
                    color: statusFilter === f.id ? '#FFFFFF' : '#8E9BAE',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Orders List */}
            {ordersLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {[1, 2, 3].map((skeletonId) => (
                  <div
                    key={skeletonId}
                    className="skeleton-box"
                    style={{
                      backgroundColor: '#211A17',
                      border: '1px solid rgba(255,255,255,0.06)',
                      borderRadius: '20px',
                      padding: '18px 20px',
                      minHeight: '140px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                      <div style={{ width: '130px', height: '20px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '6px' }} />
                      <div style={{ width: '80px', height: '24px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '9999px' }} />
                    </div>
                    <div style={{ width: '65%', height: '14px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '4px', marginBottom: '10px' }} />
                    <div style={{ width: '45%', height: '14px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '4px', marginBottom: '14px' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                      <div style={{ width: '90px', height: '18px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '6px' }} />
                      <div style={{ width: '110px', height: '32px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '10px' }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredOrders.length === 0 ? (
              <div style={{ backgroundColor: '#211A17', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '20px', padding: '40px 20px', textAlign: 'center' }}>
                <ShoppingBag size={40} style={{ color: '#8E9BAE', margin: '0 auto 12px', opacity: 0.5 }} />
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#FFFFFF', marginBottom: '4px' }}>لا توجد طلبات في هذا القسم</div>
                <div style={{ fontSize: '12px', color: '#8E9BAE' }}>ستظهر الطلبات الجديدة هنا فور تقديمها من قِبل الزبائن</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {filteredOrders.map((order) => {
                  const itemsList = Array.isArray(order.items) ? order.items : [];
                  const orderDate = new Date(order.created_at);
                  const timeStr = orderDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

                  // Status badge styling
                  let statusLabel = 'جديد';
                  let statusBg = 'rgba(255,122,0,0.15)';
                  let statusColor = '#FF7A00';
                  if (order.status === 'preparing') {
                    statusLabel = 'قيد التحضير';
                    statusBg = 'rgba(245,158,11,0.15)';
                    statusColor = '#F59E0B';
                  } else if (order.status === 'delivering') {
                    statusLabel = 'في التوصيل';
                    statusBg = 'rgba(168,85,247,0.15)';
                    statusColor = '#C084FC';
                  } else if (order.status === 'completed') {
                    statusLabel = 'مكتمل';
                    statusBg = 'rgba(16,185,129,0.15)';
                    statusColor = '#10B981';
                  } else if (order.status === 'cancelled') {
                    statusLabel = 'ملغى';
                    statusBg = 'rgba(239,68,68,0.15)';
                    statusColor = '#EF4444';
                  }

                  const cleanPhone = (order.customer_phone || '').replace(/[\s\-\.\(\)]/g, '');
                  const waUrl = `https://wa.me/213${cleanPhone.replace(/^0/, '')}?text=${encodeURIComponent(
                    `مرحباً! تم تأكيد طلبك رقم #${order.order_number || order.id} من مطعم WINGS (المدية) وجارٍ تحضيره الآن.`
                  )}`;

                  return (
                    <div
                      key={order.id}
                      style={{
                        backgroundColor: '#211A17',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '20px',
                        padding: '16px',
                        boxShadow: '0 8px 20px rgba(0,0,0,0.3)',
                      }}
                    >
                      {/* Order Card Header */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '10px', marginBottom: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '15px', fontWeight: 900, color: '#FFFFFF' }}>
                            طلب #{order.order_number || order.id}
                          </span>
                          <span style={{ fontSize: '11px', color: '#8E9BAE', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={11} />
                            <span>{timeStr}</span>
                          </span>
                        </div>

                        <span style={{ padding: '3px 10px', borderRadius: '9999px', fontSize: '11px', fontWeight: 800, backgroundColor: statusBg, color: statusColor }}>
                          {statusLabel}
                        </span>
                      </div>

                      {/* Items List */}
                      <div style={{ backgroundColor: 'rgba(11,18,33,0.6)', borderRadius: '12px', padding: '10px 12px', marginBottom: '12px' }}>
                        <div style={{ fontSize: '11px', fontWeight: 800, color: '#8E9BAE', marginBottom: '6px' }}>محتويات الوجبة:</div>
                        {itemsList.map((it: any, idx: number) => {
                          let dipsInfo = '';
                          if (it.dipsBreakdown && Array.isArray(it.dipsBreakdown.items) && it.dipsBreakdown.items.length > 0) {
                            dipsInfo = 'صوصات جانبية: ' + it.dipsBreakdown.items.map((d: any) => `${resolveAdminItemName(d.name || d.id, menuItems)} (×${d.qty})`).join(' + ');
                          } else if (it.selectedDips) {
                            const arr = Object.keys(it.selectedDips).filter((k) => it.selectedDips[k] > 0);
                            if (arr.length > 0) {
                              dipsInfo = 'صوصات: ' + arr.map((k) => `${resolveAdminItemName(k, menuItems)} (×${it.selectedDips[k]})`).join(', ');
                            }
                          }
                          let sidesInfo = '';
                          if (it.selectedSides) {
                            const arr = Object.keys(it.selectedSides).filter((k) => it.selectedSides[k] > 0);
                            if (arr.length > 0) {
                              sidesInfo = 'إضافات: ' + arr.map((k) => `${resolveAdminItemName(k, menuItems)} (×${it.selectedSides[k]})`).join(', ');
                            }
                          }

                          const displaySauce = resolveAdminItemName(it.sauceName || it.sauceId, menuItems);

                          return (
                            <div key={idx} style={{ fontSize: '12px', marginBottom: '4px', paddingBottom: '4px', borderBottom: idx < itemsList.length - 1 ? '1px dashed rgba(255,255,255,0.06)' : 'none' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                                <span>{it.title || it.boxCode || 'وجبة'} ×{it.qty || 1}</span>
                                <span style={{ color: '#FF7A00' }}>{((it.unitPrice || it.price || 0) * (it.qty || 1)).toLocaleString('fr-DZ')} دج</span>
                              </div>
                              {displaySauce && <div style={{ fontSize: '11px', color: '#8E9BAE' }}>صوص: {displaySauce} {it.spiceTitle ? `• ${it.spiceTitle}` : ''}</div>}
                              {it.includesSummary && <div style={{ fontSize: '11px', color: '#8E9BAE' }}>يتضمن: {it.includesSummary}</div>}
                              {dipsInfo && <div style={{ fontSize: '11px', color: '#8E9BAE' }}>{dipsInfo}</div>}
                              {sidesInfo && <div style={{ fontSize: '11px', color: '#8E9BAE' }}>{sidesInfo}</div>}
                            </div>
                          );
                        })}
                      </div>

                      {/* Customer Details */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', fontSize: '12px', marginBottom: '12px' }}>
                        <div>
                          <span style={{ color: '#8E9BAE' }}>الهاتف: </span>
                          <span style={{ fontWeight: 800, direction: 'ltr', display: 'inline-block' }}>{order.customer_phone}</span>
                        </div>
                        <div>
                          <span style={{ color: '#8E9BAE' }}>المجموع: </span>
                          <span style={{ fontWeight: 900, color: '#FF7A00' }}>{(order.total || 0).toLocaleString('fr-DZ')} دج</span>
                        </div>
                        <div style={{ gridColumn: 'span 2' }}>
                          <span style={{ color: '#8E9BAE' }}>العنوان: </span>
                          <span style={{ fontWeight: 700 }}>{order.customer_address}</span>
                        </div>
                        {order.notes && (
                          <div style={{ gridColumn: 'span 2', color: '#F59E0B', fontSize: '11px' }}>
                            <span>ملاحظة: </span>
                            <span>{order.notes}</span>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
                        {order.status === 'new' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'preparing')}
                            style={{ flex: 1, padding: '8px 12px', backgroundColor: '#F59E0B', border: 'none', borderRadius: '10px', color: '#000000', fontSize: '12px', fontWeight: 900, cursor: 'pointer', fontFamily: "'Cairo', sans-serif" }}
                          >
                            قبول وبدء التحضير
                          </button>
                        )}

                        {order.status === 'preparing' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'delivering')}
                            style={{ flex: 1, padding: '8px 12px', backgroundColor: '#A855F7', border: 'none', borderRadius: '10px', color: '#FFFFFF', fontSize: '12px', fontWeight: 900, cursor: 'pointer', fontFamily: "'Cairo', sans-serif" }}
                          >
                            تسليم للموصّل
                          </button>
                        )}

                        {order.status === 'delivering' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'completed')}
                            style={{ flex: 1, padding: '8px 12px', backgroundColor: '#10B981', border: 'none', borderRadius: '10px', color: '#FFFFFF', fontSize: '12px', fontWeight: 900, cursor: 'pointer', fontFamily: "'Cairo', sans-serif" }}
                          >
                            تم التوصيل بنجاح
                          </button>
                        )}

                        {order.status !== 'completed' && order.status !== 'cancelled' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'cancelled')}
                            style={{ padding: '8px 12px', backgroundColor: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '10px', color: '#EF4444', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: "'Cairo', sans-serif" }}
                          >
                            إلغاء
                          </button>
                        )}

                        {/* WhatsApp Button */}
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '8px 12px', backgroundColor: 'rgba(37,211,102,0.15)', border: '1px solid rgba(37,211,102,0.35)', borderRadius: '10px', color: '#25D366', fontSize: '12px', fontWeight: 800, textDecoration: 'none' }}
                        >
                          <MessageCircle size={14} />
                          <span>واتساب</span>
                        </a>

                        {/* Call Button */}
                        <a
                          href={`tel:${cleanPhone}`}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '8px 12px', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#FFFFFF', fontSize: '12px', fontWeight: 800, textDecoration: 'none' }}
                        >
                          <Phone size={14} />
                          <span>اتصال</span>
                        </a>

                        {/* Print Receipt Button (اطبع الآن) */}
                        <button
                          type="button"
                          onClick={() => handlePrintOrder(order)}
                          title={rawbtDirectPrint ? 'طباعة مباشرة وفورية عبر RawBT (طابعة أندرويد 80mm)' : 'طباعة وصل كيتشن / حراري 80mm للطلب'}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 14px',
                            backgroundColor: '#FF7A00',
                            border: '1px solid #FF7A00',
                            borderRadius: '10px',
                            color: '#FFFFFF',
                            fontSize: '12px',
                            fontWeight: 900,
                            cursor: 'pointer',
                            fontFamily: "'Cairo', sans-serif",
                            boxShadow: '0 4px 12px rgba(255,122,0,0.25)',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e: any) => {
                            e.currentTarget.style.backgroundColor = '#E56D00';
                            e.currentTarget.style.transform = 'translateY(-1px)';
                          }}
                          onMouseLeave={(e: any) => {
                            e.currentTarget.style.backgroundColor = '#FF7A00';
                            e.currentTarget.style.transform = 'translateY(0)';
                          }}
                        >
                          <Printer size={15} />
                          <span>اطبع الآن</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==============================================================
            TAB 2: MENU MANAGER
            ============================================================== */}
        {activeTab === 'menu' && (
          <div>
            {/* Header with Add Button and Seed/Sync Option */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '18px', flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: 900, color: '#FFFFFF' }}>إدارة المنيو والأصناف</h2>
                <div style={{ fontSize: '12px', color: '#8E9BAE' }}>تحكم بالأسعار، توفر الأصناف، وتعديل القائمة لحظياً</div>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                {menuItems.length === 0 && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={handleSeedMenu}
                    disabled={menuLoading}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', backgroundColor: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '12px', color: '#F59E0B', fontSize: '12px', fontWeight: 800, cursor: 'pointer', fontFamily: "'Cairo', sans-serif" }}
                  >
                    <RefreshCw size={14} className={menuLoading ? 'animate-spin' : ''} />
                    <span>مزامنة واستيراد المنيو</span>
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => handleOpenAddModal('wing_size')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: 'linear-gradient(135deg, #FF7A00 0%, #E56D00 100%)', border: 'none', borderRadius: '12px', color: '#FFFFFF', fontSize: '13px', fontWeight: 900, cursor: 'pointer', fontFamily: "'Cairo', sans-serif", boxShadow: '0 4px 14px rgba(255,122,0,0.35)' }}
                >
                  <Plus size={16} />
                  <span>صنف جديد</span>
                </motion.button>
              </div>
            </div>

            {/* Seed Notice if empty */}
            {menuItems.length === 0 && !menuLoading && (
              <div style={{ backgroundColor: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '18px', padding: '24px 20px', textAlign: 'center', marginBottom: '20px' }}>
                <Layers size={36} style={{ color: '#F59E0B', margin: '0 auto 10px' }} />
                <h3 style={{ fontSize: '16px', fontWeight: 900, color: '#FFFFFF', marginBottom: '6px' }}>قاعدة بيانات المنيو فارغة</h3>
                <p style={{ fontSize: '12px', color: '#8E9BAE', marginBottom: '16px' }}>
                  يمكنك استيراد جميع أصناف المنيو الحالية (الأحجام، الصوصات، الإضافات، والبوكسات الجاهزة) بضغطة زر واحدة!
                </p>
                <button
                  type="button"
                  onClick={handleSeedMenu}
                  style={{ padding: '10px 20px', backgroundColor: '#F59E0B', border: 'none', borderRadius: '12px', color: '#000000', fontSize: '13px', fontWeight: 900, cursor: 'pointer', fontFamily: "'Cairo', sans-serif", display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <RefreshCw size={16} />
                  <span>مزامنة واستيراد المنيو الحالي إلى Supabase</span>
                </button>
              </div>
            )}

            {/* Items by Category */}
            {menuLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {[1, 2].map((catIndex) => (
                  <div
                    key={catIndex}
                    className="skeleton-box"
                    style={{
                      backgroundColor: '#211A17',
                      border: '1px solid rgba(255,255,255,0.06)',
                      borderRadius: '20px',
                      padding: '18px 20px',
                    }}
                  >
                    <div style={{ width: '150px', height: '22px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '6px', marginBottom: '16px' }} />
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
                      {[1, 2, 3, 4].map((itemIndex) => (
                        <div
                          key={itemIndex}
                          style={{
                            height: '70px',
                            backgroundColor: 'rgba(11,18,33,0.5)',
                            border: '1px solid rgba(255,255,255,0.04)',
                            borderRadius: '14px',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {MENU_CATEGORIES.map((cat) => {
                  const itemsInCat = menuItems.filter(
                    (it) => it.category === cat.key || (cat.legacyKeys && cat.legacyKeys.includes(it.category))
                  );

                  return (
                    <div
                      key={cat.key}
                      style={{
                        backgroundColor: '#211A17',
                        border: '1px solid rgba(255,255,255,0.06)',
                        borderRadius: '20px',
                        padding: '18px 20px',
                      }}
                    >
                      {/* Category Header */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '15px', fontWeight: 900, color: '#FFFFFF' }}>{cat.label}</span>
                          <span style={{ fontSize: '11px', fontWeight: 800, backgroundColor: 'rgba(255,122,0,0.18)', color: '#FF7A00', padding: '2px 8px', borderRadius: '9999px', border: '1px solid rgba(255,122,0,0.3)' }}>
                            {itemsInCat.length}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenAddModal(cat.key)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 12px',
                            backgroundColor: 'rgba(255,255,255,0.06)',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '10px',
                            color: '#FFFFFF',
                            fontSize: '12px',
                            fontWeight: 800,
                            cursor: 'pointer',
                            fontFamily: "'Cairo', sans-serif",
                            transition: 'all 0.2s ease',
                          }}
                        >
                          <Plus size={14} style={{ color: '#FF7A00' }} />
                          <span>إضافة</span>
                        </button>
                      </div>

                      {/* Items List */}
                      {itemsInCat.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '16px', color: '#8E9BAE', fontSize: '12px', backgroundColor: '#14100E', borderRadius: '12px', border: '1px dashed rgba(255,255,255,0.08)' }}>
                          لا توجد أصناف في هذا القسم حالياً
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '10px' }}>
                          {itemsInCat.map((item) => (
                            <div
                              key={item.id}
                              style={{
                                backgroundColor: '#14100E',
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: '14px',
                                padding: '12px 14px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '12px',
                                opacity: item.is_available ? 1 : 0.65,
                                transition: 'all 0.2s ease',
                              }}
                            >
                              {/* Item Info & Image */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                {item.image_url ? (
                                  <img
                                    src={item.image_url}
                                    alt={item.name_ar}
                                    style={{ width: '42px', height: '42px', objectFit: 'contain', borderRadius: '10px', backgroundColor: '#211A17', padding: '3px', flexShrink: 0 }}
                                    onError={(e: any) => { e.target.style.display = 'none'; }}
                                  />
                                ) : (
                                  <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#211A17', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FF7A00', flexShrink: 0 }}>
                                    <Package size={18} />
                                  </div>
                                )}

                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {item.name_ar}
                                  </div>
                                  <div style={{ fontSize: '12px', fontWeight: 900, color: '#FF7A00', marginTop: '2px' }}>
                                    {(item.price || 0).toLocaleString('fr-DZ')} دج
                                  </div>
                                </div>
                              </div>

                              {/* Controls: Availability Toggle, Edit, Delete */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                {/* Instant Availability Toggle Switch */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleItemAvailability(item)}
                                  title={item.is_available ? 'تعطيل التوفر' : 'تفعيل التوفر'}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    padding: '5px 10px',
                                    borderRadius: '20px',
                                    border: item.is_available ? '1px solid rgba(16,185,129,0.4)' : '1px solid rgba(239,68,68,0.4)',
                                    backgroundColor: item.is_available ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
                                    color: item.is_available ? '#10B981' : '#EF4444',
                                    fontSize: '11px',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    fontFamily: "'Cairo', sans-serif",
                                    transition: 'all 0.15s ease',
                                  }}
                                >
                                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: item.is_available ? '#10B981' : '#EF4444' }}></span>
                                  <span>{item.is_available ? 'متوفر' : 'غير متوفر'}</span>
                                </button>

                                {/* Edit Button */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(item)}
                                  title="تعديل الصنف"
                                  style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    backgroundColor: 'rgba(255,255,255,0.04)',
                                    color: '#8E9BAE',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                  }}
                                  onMouseEnter={(e: any) => { e.currentTarget.style.color = '#FFFFFF'; e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)'; }}
                                  onMouseLeave={(e: any) => { e.currentTarget.style.color = '#8E9BAE'; e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.04)'; }}
                                >
                                  <Pencil size={14} />
                                </button>

                                {/* Delete Button */}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMenuItem(item)}
                                  title="حذف الصنف"
                                  style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(239,68,68,0.2)',
                                    backgroundColor: 'rgba(239,68,68,0.08)',
                                    color: '#EF4444',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                  }}
                                  onMouseEnter={(e: any) => { e.currentTarget.style.backgroundColor = 'rgba(239,68,68,0.2)'; }}
                                  onMouseLeave={(e: any) => { e.currentTarget.style.backgroundColor = 'rgba(239,68,68,0.08)'; }}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Modal: Add or Edit Menu Item with Framer Motion & Responsive Bottom Sheet / Dialog */}
            <AnimatePresence>
              {isItemModalOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setIsItemModalOpen(false)}
                  style={{ position: 'fixed', inset: 0, zIndex: 100, backgroundColor: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
                >
                  <motion.div
                    initial={{ y: 24, scale: 0.95, opacity: 0 }}
                    animate={{ y: 0, scale: 1, opacity: 1 }}
                    exit={{ y: 24, scale: 0.95, opacity: 0 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                    onClick={(e) => e.stopPropagation()}
                    style={{ width: '100%', maxWidth: '460px', backgroundColor: '#211A17', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '24px', padding: '24px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 60px rgba(0,0,0,0.75)' }}
                  >
                    <div style={{ width: '38px', height: '4px', borderRadius: '9999px', backgroundColor: 'rgba(255,255,255,0.2)', margin: '0 auto 16px' }} />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
                      <h3 style={{ fontSize: '16px', fontWeight: 900, color: '#FFFFFF' }}>
                        {editingItem ? 'تعديل الصنف' : 'إضافة صنف جديد إلى المنيو'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsItemModalOpen(false)}
                        style={{ background: 'transparent', border: 'none', color: '#8E9BAE', cursor: 'pointer' }}
                      >
                        <X size={20} />
                      </button>
                    </div>

                  <form onSubmit={handleSaveItem} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>اسم الصنف بالعربية</label>
                      <input
                        type="text"
                        required
                        value={itemFormName}
                        onChange={(e) => setItemFormName(e.target.value)}
                        placeholder="مثال: صوص رانش حار"
                        style={{ width: '100%', height: '42px', padding: '0 12px', backgroundColor: '#14100E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#FFFFFF', fontSize: '16px', fontFamily: "'Cairo', sans-serif" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>القسم</label>
                      <select
                        value={itemFormCategory}
                        onChange={(e) => setItemFormCategory(e.target.value)}
                        style={{ width: '100%', height: '42px', padding: '0 12px', backgroundColor: '#14100E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#FFFFFF', fontSize: '16px', fontFamily: "'Cairo', sans-serif" }}
                      >
                        <option value="wing_size">أحجام الأجنحة (wing_size)</option>
                        <option value="coating_sauce">صوصات الأجنحة (coating_sauce)</option>
                        <option value="dip">الصوصات الجانبية (dip)</option>
                        <option value="side">الإضافات (side)</option>
                        <option value="ready_box">الوجبات الجاهزة (ready_box)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>السعر (دج)</label>
                      <input
                        type="number"
                        required
                        value={itemFormPrice}
                        onChange={(e) => setItemFormPrice(Number(e.target.value))}
                        placeholder="250"
                        style={{ width: '100%', height: '42px', padding: '0 12px', backgroundColor: '#14100E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#FFFFFF', fontSize: '16px', fontFamily: "'Cairo', sans-serif" }}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 700, color: '#FFFFFF' }}>مسار / رابط الصورة</label>
                        <span style={{ fontSize: '11px', color: '#8E9BAE' }}>WebP مضغوطة تلقائياً</span>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input
                          type="text"
                          value={itemFormImage}
                          onChange={(e) => setItemFormImage(e.target.value)}
                          placeholder="/images/dip-buffalo.png أو رابط صورة"
                          style={{
                            flex: 1,
                            minWidth: 0,
                            height: '42px',
                            padding: '0 12px',
                            backgroundColor: '#14100E',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '10px',
                            color: '#FFFFFF',
                            fontSize: '16px',
                            fontFamily: "'Cairo', sans-serif"
                          }}
                        />

                        <input
                          type="file"
                          ref={fileInputRef}
                          accept="image/*"
                          onChange={handleImageUpload}
                          style={{ display: 'none' }}
                        />

                        <button
                          type="button"
                          disabled={uploadingImage}
                          onClick={() => fileInputRef.current?.click()}
                          style={{
                            height: '42px',
                            padding: '0 12px',
                            backgroundColor: uploadingImage ? 'rgba(255,255,255,0.06)' : 'rgba(255,122,0,0.15)',
                            border: '1px solid rgba(255,122,0,0.4)',
                            borderRadius: '10px',
                            color: uploadingImage ? '#8E9BAE' : '#FF6436',
                            fontSize: '12px',
                            fontWeight: 800,
                            cursor: uploadingImage ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            whiteSpace: 'nowrap',
                            fontFamily: "'Cairo', sans-serif",
                            transition: 'all 0.2s',
                            flexShrink: 0
                          }}
                        >
                          {uploadingImage ? (
                            <>
                              <RefreshCw className="animate-spin" size={14} />
                              <span>جاري الرفع...</span>
                            </>
                          ) : (
                            <>
                              <Upload size={14} />
                              <span>رفع صورة من الجهاز</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Live Thumbnail Preview */}
                      {itemFormImage && (
                        <div style={{
                          marginTop: '8px',
                          padding: '8px 12px',
                          backgroundColor: '#14100E',
                          border: '1px solid rgba(255,255,255,0.08)',
                          borderRadius: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                            <img
                              src={itemFormImage}
                              alt="معاينة"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '8px',
                                objectFit: 'contain',
                                backgroundColor: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.1)',
                                flexShrink: 0
                              }}
                            />
                            <div style={{ overflow: 'hidden' }}>
                              <div style={{ fontSize: '11px', color: '#86EFAC', fontWeight: 700 }}>معاينة الصورة:</div>
                              <div style={{ fontSize: '11px', color: '#8E9BAE', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', direction: 'ltr', maxWidth: '180px' }}>
                                {itemFormImage}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setItemFormImage('')}
                            style={{
                              padding: '4px 8px',
                              backgroundColor: 'rgba(239,68,68,0.15)',
                              border: '1px solid rgba(239,68,68,0.3)',
                              borderRadius: '6px',
                              color: '#FCA5A5',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              fontFamily: "'Cairo', sans-serif"
                            }}
                          >
                            إزالة
                          </button>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                      <motion.button
                        type="submit"
                        whileTap={{ scale: 0.96 }}
                        style={{ flex: 1, height: '46px', background: 'linear-gradient(135deg, #FF7A00 0%, #E56D00 100%)', border: 'none', borderRadius: '12px', color: '#FFFFFF', fontSize: '14px', fontWeight: 900, cursor: 'pointer', fontFamily: "'Cairo', sans-serif", boxShadow: '0 4px 14px rgba(255,122,0,0.35)' }}
                      >
                        {editingItem ? 'حفظ التعديلات' : 'إضافة الصنف للمنيو'}
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setIsItemModalOpen(false)}
                        style={{ padding: '0 18px', height: '46px', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#8E9BAE', fontSize: '13px', fontWeight: 800, cursor: 'pointer', fontFamily: "'Cairo', sans-serif" }}
                      >
                        إلغاء
                      </motion.button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        )}

        {/* ==============================================================
            TAB 3: SETTINGS
            ============================================================== */}
        {activeTab === 'settings' && (
          <div style={{ backgroundColor: '#211A17', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '20px', padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 900, color: '#FFFFFF', marginBottom: '16px' }}>إعدادات المتجر والإشعارات</h2>

            {settingsSavedMsg && (
              <div style={{ backgroundColor: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.4)', borderRadius: '12px', padding: '10px 14px', color: '#86EFAC', fontSize: '13px', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} />
                <span>{settingsSavedMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Store Status Toggle */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px', backgroundColor: '#14100E', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#FFFFFF' }}>حالة استقبال الطلبات بالمطعم</div>
                  <div style={{ fontSize: '12px', color: '#8E9BAE' }}>
                    {settings.is_open ? 'المطعم مفتوح ويستقبل طلبات الزبائن حالياً' : 'المطعم مغلق حالياً (سيظهر شريط تنبيه للزبائن)'}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={statusToggling}
                  onClick={handleToggleStoreStatus}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    border: 'none',
                    backgroundColor: settings.is_open ? '#10B981' : '#EF4444',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 900,
                    cursor: statusToggling ? 'not-allowed' : 'pointer',
                    opacity: statusToggling ? 0.7 : 1,
                    fontFamily: "'Cairo', sans-serif",
                    transition: 'all 0.2s ease',
                  }}
                >
                  {statusToggling ? 'جارٍ الحفظ...' : (settings.is_open ? 'مفتوح' : 'مغلق')}
                </button>
              </div>

              {/* POS / Thermal Printer Setting */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px', backgroundColor: '#14100E', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Printer size={16} style={{ color: '#FF7A00' }} />
                    <span>طباعة مباشرة عبر RawBT (Android POS)</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#8E9BAE', marginTop: '3px' }}>
                    إرسال الوصل فورياً وبنقرة واحدة لطابعات البلوتوث/USB الحرارية (80mm) عبر تطبيق RawBT بدون فتح نافذة المتصفح
                  </div>
                </div>

                <button
                  type="button"
                  onClick={toggleRawbtPrint}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    border: 'none',
                    backgroundColor: rawbtDirectPrint ? '#10B981' : '#4B5563',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 900,
                    cursor: 'pointer',
                    fontFamily: "'Cairo', sans-serif",
                    transition: 'all 0.2s ease',
                  }}
                >
                  {rawbtDirectPrint ? 'مفعّلة' : 'معطلة'}
                </button>
              </div>

              {/* Delivery Fee */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
                  سعر التوصيل داخل ولاية المدية (دج)
                </label>
                <input
                  type="number"
                  value={settings.delivery_fee}
                  onChange={(e) => setSettings((s: any) => ({ ...s, delivery_fee: Number(e.target.value) }))}
                  style={{ width: '100%', height: '44px', padding: '0 14px', backgroundColor: '#14100E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', color: '#FFFFFF', fontSize: '16px', fontFamily: "'Cairo', sans-serif" }}
                />
              </div>

              {/* Telegram Bot Token */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
                  توكن بوت تيليجرام (Telegram Bot Token)
                </label>
                <input
                  type="text"
                  value={settings.telegram_bot_token || ''}
                  onChange={(e) => setSettings((s: any) => ({ ...s, telegram_bot_token: e.target.value }))}
                  placeholder="123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
                  style={{ width: '100%', height: '44px', padding: '0 14px', backgroundColor: '#14100E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', color: '#FFFFFF', fontSize: '16px', fontFamily: 'monospace' }}
                />
                <div style={{ fontSize: '11px', color: '#8E9BAE', marginTop: '4px' }}>
                  يُنشأ من @BotFather على تيليجرام لاستقبال الطلبات فورياً على هاتفك
                </div>
              </div>

              {/* Telegram Chat ID */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
                  معرّف المحادثة أو المجموعة (Telegram Chat ID)
                </label>
                <input
                  type="text"
                  value={settings.telegram_chat_id || ''}
                  onChange={(e) => setSettings((s: any) => ({ ...s, telegram_chat_id: e.target.value }))}
                  placeholder="987654321 أو -100123456789"
                  style={{ width: '100%', height: '44px', padding: '0 14px', backgroundColor: '#14100E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', color: '#FFFFFF', fontSize: '16px', fontFamily: 'monospace' }}
                />
              </div>

              {/* Telegram Test Message */}
              {telegramTestMsg && (
                <div style={{ fontSize: '12px', color: '#F59E0B', backgroundColor: 'rgba(245,158,11,0.1)', padding: '8px 12px', borderRadius: '8px' }}>
                  {telegramTestMsg}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button
                  type="submit"
                  style={{ flex: 1, height: '46px', backgroundColor: '#FF7A00', border: 'none', borderRadius: '12px', color: '#FFFFFF', fontSize: '14px', fontWeight: 900, cursor: 'pointer', fontFamily: "'Cairo', sans-serif" }}
                >
                  حفظ الإعدادات
                </button>

                <button
                  type="button"
                  onClick={handleTestTelegram}
                  style={{ padding: '0 16px', height: '46px', backgroundColor: 'rgba(0,136,204,0.18)', border: '1px solid rgba(0,136,204,0.4)', borderRadius: '12px', color: '#0088CC', fontSize: '13px', fontWeight: 800, cursor: 'pointer', fontFamily: "'Cairo', sans-serif", display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Send size={15} />
                  <span>اختبار تيليجرام</span>
                </button>
              </div>
            </form>
          </div>
        )}

      </div>

      {/* Dedicated Thermal Receipt Container for direct browser printing (iOS Safari fallback) */}
      <div
        id="admin-thermal-print-area"
        className="admin-thermal-print-area"
        style={{ display: 'none' }}
        dangerouslySetInnerHTML={{ __html: printReceiptHtml }}
      />
    </div>
  );
}
