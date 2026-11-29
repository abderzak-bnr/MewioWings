// src/admin/components/StoreSettings.tsx
// Module 4: Store & POS Settings for WINGO! POS

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Settings,
  Store,
  DollarSign,
  Printer,
  Volume2,
  VolumeX,
  Send,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Save,
  ShieldCheck,
  Info,
} from 'lucide-react';
import {
  generateReceiptHtml,
  getSampleOrderForTestPrint,
  printWithRawBT,
  printReceiptViaIframe,
  playOrderChime,
} from '../receiptPrinterHelper';

export interface StoreSettingsData {
  id?: number;
  is_open: boolean;
  delivery_fee: number;
  min_order_amount?: number;
  telegram_bot_token?: string;
  telegram_chat_id?: string;
  [key: string]: any;
}

export interface StoreSettingsProps {
  settings: StoreSettingsData;
  onSaveSettings: (updated: StoreSettingsData) => Promise<void> | void;
  onToggleStoreStatus: () => Promise<void> | void;
  onTestTelegram?: () => Promise<void> | void;
  onTestPrint?: () => void;
  rawbtDirectPrint?: boolean;
  onToggleRawbt?: (enabled: boolean) => void;
  soundChimeEnabled?: boolean;
  onToggleSoundChime?: (enabled: boolean) => void;
  loading?: boolean;
  statusToggling?: boolean;
  savedMessage?: string;
  telegramTestMessage?: string;
}

export const StoreSettings: React.FC<StoreSettingsProps> = ({
  settings,
  onSaveSettings,
  onToggleStoreStatus,
  onTestTelegram,
  onTestPrint,
  rawbtDirectPrint: parentRawbt,
  onToggleRawbt,
  soundChimeEnabled: parentSound,
  onToggleSoundChime,
  loading = false,
  statusToggling = false,
  savedMessage = '',
  telegramTestMessage = '',
}) => {
  // Local form state
  const [deliveryFee, setDeliveryFee] = useState<number>(settings.delivery_fee || 200);
  const [minOrderAmount, setMinOrderAmount] = useState<number>(settings.min_order_amount || 500);
  const [telegramBotToken, setTelegramBotToken] = useState<string>(settings.telegram_bot_token || '');
  const [telegramChatId, setTelegramChatId] = useState<string>(settings.telegram_chat_id || '');

  // Local storage printing & sound preferences (fallback or standalone)
  const [rawbtPrint, setRawbtPrint] = useState<boolean>(() => {
    if (typeof parentRawbt === 'boolean') return parentRawbt;
    try {
      return localStorage.getItem('wingo_admin_rawbt_print') === 'true';
    } catch {
      return false;
    }
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof parentSound === 'boolean') return parentSound;
    try {
      return localStorage.getItem('wingo_admin_sound_chime') !== 'false';
    } catch {
      return true;
    }
  });

  const [localSavedNotice, setLocalSavedNotice] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Sync state if prop changes
  useEffect(() => {
    if (settings) {
      setDeliveryFee(settings.delivery_fee ?? 200);
      setMinOrderAmount(settings.min_order_amount ?? 500);
      setTelegramBotToken(settings.telegram_bot_token || '');
      setTelegramChatId(settings.telegram_chat_id || '');
    }
  }, [settings]);

  useEffect(() => {
    if (typeof parentRawbt === 'boolean') {
      setRawbtPrint(parentRawbt);
    }
  }, [parentRawbt]);

  useEffect(() => {
    if (typeof parentSound === 'boolean') {
      setSoundEnabled(parentSound);
    }
  }, [parentSound]);

  const handleToggleRawbt = () => {
    const nextVal = !rawbtPrint;
    setRawbtPrint(nextVal);
    try {
      localStorage.setItem('wingo_admin_rawbt_print', String(nextVal));
    } catch {}
    if (onToggleRawbt) {
      onToggleRawbt(nextVal);
    }
  };

  const handleToggleSound = () => {
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    try {
      localStorage.setItem('wingo_admin_sound_chime', String(nextVal));
    } catch {}
    if (nextVal) {
      playOrderChime();
    }
    if (onToggleSoundChime) {
      onToggleSoundChime(nextVal);
    }
  };

  const handleTestPrintAction = () => {
    if (onTestPrint) {
      onTestPrint();
      return;
    }
    // Default fallback print
    const sample = getSampleOrderForTestPrint();
    const receiptHtml = generateReceiptHtml(sample, []);
    if (rawbtPrint) {
      printWithRawBT(receiptHtml);
    } else {
      printReceiptViaIframe(receiptHtml);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setLocalSavedNotice('');
    try {
      await onSaveSettings({
        ...settings,
        delivery_fee: Number(deliveryFee) || 0,
        min_order_amount: Number(minOrderAmount) || 0,
        telegram_bot_token: telegramBotToken.trim(),
        telegram_chat_id: telegramChatId.trim(),
      });
      setLocalSavedNotice('تم حفظ إعدادات المتجر بنجاح!');
      setTimeout(() => setLocalSavedNotice(''), 3500);
    } catch (err: any) {
      console.error('Error saving store settings:', err);
      alert('خطأ أثناء حفظ الإعدادات: ' + (err.message || String(err)));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full space-y-5" dir="rtl">
      {/* Header */}
      <div className="bg-zinc-900/90 border border-zinc-800/80 p-4 rounded-2xl shadow-lg backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-black text-white font-cairo flex items-center gap-2">
            <Settings className="w-5 h-5 text-orange-500" />
            <span>إعدادات المتجر وطباعة نقاط البيع (POS)</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            تحكم بحالة استقبال الطلبات، أسعار التوصيل، الإشعارات وطابعات الإيصالات 80mm.
          </p>
        </div>

        {/* Storefront Preview Button */}
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="h-11 px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all self-start sm:self-auto"
        >
          <ExternalLink className="w-4 h-4 text-orange-400" />
          <span>معاينة متجر الزبائن</span>
        </a>
      </div>

      {/* Success Notifications */}
      {(savedMessage || localSavedNotice) && (
        <div className="bg-emerald-500/15 border border-emerald-500/30 rounded-xl p-3.5 text-xs text-emerald-400 font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMessage || localSavedNotice}</span>
        </div>
      )}

      {/* Section 1: Store Open/Closed Live Status */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Store className="w-5 h-5 text-orange-500" />
              <h3 className="text-sm sm:text-base font-black text-white font-cairo">
                حالة استقبال الطلبات بالمطعم
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              {settings.is_open !== false
                ? 'المتجر مفتوح حالياً ويستقبل الطلبات من الزبائن بشكل طبيعي.'
                : 'المتجر مغلق حالياً، سيظهر شريط تنبيه أحمر للزبائن يوضح توقف الطلبات.'}
            </p>
          </div>

          <button
            type="button"
            disabled={statusToggling}
            onClick={onToggleStoreStatus}
            className={`min-h-[46px] px-5 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 shadow-md ${
              settings.is_open !== false
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/20'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                settings.is_open !== false ? 'bg-white animate-pulse' : 'bg-white'
              }`}
            />
            <span>
              {statusToggling
                ? 'جارٍ التحديث...'
                : settings.is_open !== false
                ? 'المطعم مفتوح'
                : 'المطعم مغلق'}
            </span>
          </button>
        </div>
      </div>

      {/* Section 2: POS Receipt Printing & Kitchen Audio Settings */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-xl space-y-4">
        <h3 className="text-sm sm:text-base font-black text-white font-cairo flex items-center gap-2 border-b border-zinc-800/80 pb-3">
          <Printer className="w-5 h-5 text-orange-500" />
          <span>إعدادات طباعة إيصالات المطبخ ونقاط البيع (80mm)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* RawBT Direct Print Toggle */}
          <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-4 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-black text-zinc-100">
                <Smartphone className="w-4 h-4 text-orange-400" />
                <span>طباعة مباشرة عبر RawBT (أندرويد)</span>
              </div>
              <p className="text-[11px] text-zinc-400">
                إرسال الوصل فورياً وبنقرة واحدة لطابعة البلوتوث/USB الحرارية 80mm عبر تطبيق RawBT.
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleRawbt}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black border transition-all ${
                rawbtPrint
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-400'
              }`}
            >
              {rawbtPrint ? 'مفعّلة' : 'معطلة'}
            </button>
          </div>

          {/* Sound Notification Chime Toggle */}
          <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-4 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-black text-zinc-100">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-zinc-500" />
                )}
                <span>صوت تنبيه الطلبات الجديدة</span>
              </div>
              <p className="text-[11px] text-zinc-400">
                نغمة جرس المطبخ الواضحة عبر Web Audio API فور وصول أي طلب جديد.
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleSound}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black border transition-all ${
                soundEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-400'
              }`}
            >
              {soundEnabled ? 'مفعّل' : 'صامت'}
            </button>
          </div>
        </div>

        {/* Test Print Receipt Button */}
        <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
          <div className="text-xs text-zinc-400 flex items-center gap-1.5">
            <Info className="w-4 h-4 text-zinc-500" />
            <span>يمكنك تجربة إخراج وصل تجريبي والتأكد من توافق الطابعة الحرارية:</span>
          </div>

          <button
            type="button"
            onClick={handleTestPrintAction}
            className="min-h-[44px] px-4 bg-orange-600/15 hover:bg-orange-600/25 border border-orange-500/30 text-orange-400 font-black text-xs rounded-xl flex items-center gap-2 transition-all active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>اختبار الطباعة (وصل 80mm تجريبي)</span>
          </button>
        </div>
      </div>

      {/* Section 3: Pricing & Minimums Form */}
      <form onSubmit={handleFormSubmit} className="space-y-5">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-xl space-y-4">
          <h3 className="text-sm sm:text-base font-black text-white font-cairo flex items-center gap-2 border-b border-zinc-800/80 pb-3">
            <DollarSign className="w-5 h-5 text-orange-500" />
            <span>التسعير ورسوم التوصيل</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Delivery Fee */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                سعر التوصيل داخل ولاية المدية (دج)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(Number(e.target.value))}
                  className="w-full h-11 pr-3 pl-12 bg-zinc-950 border border-zinc-800 rounded-xl text-white font-mono text-sm focus:border-orange-500 focus:outline-none"
                />
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                  دج
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">يُضاف تلقائياً لمجموع الطلب عند الدفع</p>
            </div>

            {/* Minimum Order Amount */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                الحد الأدنى لقيمة الطلب (دج)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                  className="w-full h-11 pr-3 pl-12 bg-zinc-950 border border-zinc-800 rounded-xl text-white font-mono text-sm focus:border-orange-500 focus:outline-none"
                />
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                  دج
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                تنبيه الزبون إذا كان مجموع وجباته أقل من هذا الحد
              </p>
            </div>
          </div>
        </div>

        {/* Section 4: Telegram Live Notifications */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
            <h3 className="text-sm sm:text-base font-black text-white font-cairo flex items-center gap-2">
              <Send className="w-5 h-5 text-sky-400" />
              <span>إشعارات تيليجرام الفورية للطلبات (Telegram Alerts)</span>
            </h3>

            {onTestTelegram && (
              <button
                type="button"
                onClick={onTestTelegram}
                className="min-h-[38px] px-3.5 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-400 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>اختبار إرسال تيليجرام</span>
              </button>
            )}
          </div>

          {telegramTestMessage && (
            <div className="bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs p-3 rounded-xl font-medium">
              {telegramTestMessage}
            </div>
          )}

          <div className="space-y-3">
            {/* Bot Token */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1">
                توكن بوت تيليجرام (Telegram Bot Token)
              </label>
              <input
                type="text"
                value={telegramBotToken}
                onChange={(e) => setTelegramBotToken(e.target.value)}
                placeholder="123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
                className="w-full h-11 px-3.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white font-mono text-xs sm:text-sm focus:border-orange-500 focus:outline-none"
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                يُنشأ من @BotFather على تيليجرام لاستقبال الطلبات الفورية على هاتفك المحمول.
              </p>
            </div>

            {/* Chat ID */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1">
                معرّف المحادثة أو القناة (Telegram Chat ID)
              </label>
              <input
                type="text"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="987654321 أو -100123456789"
                className="w-full h-11 px-3.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white font-mono text-xs sm:text-sm focus:border-orange-500 focus:outline-none"
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                معرف حسابك الشخصي أو معرف مجموعة إدارة الطلبات في مطعم WINGO!
              </p>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSaving || loading}
            className="w-full min-h-[50px] bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-500 hover:to-orange-400 text-white font-black text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-orange-600/25 transition-all active:scale-[0.99]"
          >
            <Save className="w-5 h-5" />
            <span>{isSaving ? 'جارٍ حفظ الإعدادات...' : 'حفظ كافة إعدادات المتجر'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default StoreSettings;
