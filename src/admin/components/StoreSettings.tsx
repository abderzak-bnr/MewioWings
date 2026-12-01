// src/admin/components/StoreSettings.tsx
// Module 4: Store & POS Settings (Warm Commercial Palette, Arabic RTL)

import React, { useState, useEffect } from 'react';
import {
  Settings,
  Store,
  DollarSign,
  Printer,
  Volume2,
  VolumeX,
  Send,
  ExternalLink,
  Check,
  Smartphone,
  Save,
  AlertTriangle,
} from 'lucide-react';
import {
  generateReceiptHtml,
  getSampleOrderForTestPrint,
  printWithRawBT,
  printThermalReceipt,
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
  autoPrintOnAccept?: boolean;
  onToggleAutoPrint?: (enabled: boolean) => void;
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
  autoPrintOnAccept: parentAutoPrint,
  onToggleAutoPrint,
  loading = false,
  statusToggling = false,
  savedMessage = '',
  telegramTestMessage = '',
}) => {
  const [deliveryFee, setDeliveryFee] = useState<number>(settings.delivery_fee || 200);
  const [minOrderAmount, setMinOrderAmount] = useState<number>(settings.min_order_amount || 500);
  const [telegramBotToken, setTelegramBotToken] = useState<string>(settings.telegram_bot_token || '');
  const [telegramChatId, setTelegramChatId] = useState<string>(settings.telegram_chat_id || '');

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

  const [autoPrint, setAutoPrint] = useState<boolean>(() => {
    if (typeof parentAutoPrint === 'boolean') return parentAutoPrint;
    try {
      return localStorage.getItem('wingo_admin_auto_print_accept') === 'true';
    } catch {
      return false;
    }
  });

  const [localSavedNotice, setLocalSavedNotice] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (settings) {
      setDeliveryFee(settings.delivery_fee ?? 200);
      setMinOrderAmount(settings.min_order_amount ?? 500);
      setTelegramBotToken(settings.telegram_bot_token || '');
      setTelegramChatId(settings.telegram_chat_id || '');
    }
  }, [settings]);

  useEffect(() => {
    if (typeof parentRawbt === 'boolean') setRawbtPrint(parentRawbt);
  }, [parentRawbt]);

  useEffect(() => {
    if (typeof parentSound === 'boolean') setSoundEnabled(parentSound);
  }, [parentSound]);

  useEffect(() => {
    if (typeof parentAutoPrint === 'boolean') setAutoPrint(parentAutoPrint);
  }, [parentAutoPrint]);

  const handleToggleRawbt = () => {
    const nextVal = !rawbtPrint;
    setRawbtPrint(nextVal);
    try {
      localStorage.setItem('wingo_admin_rawbt_print', String(nextVal));
    } catch {}
    onToggleRawbt?.(nextVal);
  };

  const handleToggleSound = () => {
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    try {
      localStorage.setItem('wingo_admin_sound_chime', String(nextVal));
    } catch {}
    if (nextVal) playOrderChime();
    onToggleSoundChime?.(nextVal);
  };

  const handleToggleAutoPrint = () => {
    const nextVal = !autoPrint;
    setAutoPrint(nextVal);
    try {
      localStorage.setItem('wingo_admin_auto_print_accept', String(nextVal));
    } catch {}
    onToggleAutoPrint?.(nextVal);
  };

  const handleTestPrintAction = () => {
    if (onTestPrint) {
      onTestPrint();
      return;
    }
    const sample = getSampleOrderForTestPrint();
    if (rawbtPrint) {
      const receiptHtml = generateReceiptHtml(sample, []);
      printWithRawBT(receiptHtml);
    } else {
      printThermalReceipt(sample, []);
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
      setLocalSavedNotice('تم حفظ الإعدادات بنجاح');
      setTimeout(() => setLocalSavedNotice(''), 3500);
    } catch (err: any) {
      console.error('Error saving store settings:', err);
      alert('تعذر حفظ الإعدادات: ' + (err.message || String(err)));
    } finally {
      setIsSaving(false);
    }
  };

  const isStoreOpen = settings.is_open !== false;

  return (
    <div className="w-full space-y-5" dir="rtl">
      {/* Header */}
      <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#121721] flex items-center gap-2">
            <Settings strokeWidth={1.75} className="w-5 h-5 text-[#C2410C]" />
            <span>إعدادات المتجر ونقاط البيع</span>
          </h2>
          <p className="text-xs text-[#4B5563] mt-0.5">
            إدارة حالة استقبال الطلبات، التسعير، الطابعات الحرارية 80mm وتنبيهات تيليجرام.
          </p>
        </div>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-4 bg-[#FFFFFF] hover:bg-[#F8F7F4] text-[#121721] border-[1.5px] border-[#D6D3CD] font-bold text-xs rounded-lg flex items-center justify-center gap-2 transition-colors self-start sm:self-auto"
        >
          <ExternalLink strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
          <span>معاينة المتجر</span>
        </a>
      </div>

      {(savedMessage || localSavedNotice) && (
        <div className="bg-[#DCFCE7] border border-[#86EFAC] rounded-xl p-3 text-xs text-[#15803D] font-bold flex items-center gap-2">
          <Check strokeWidth={2} className="w-4 h-4 shrink-0 text-[#16A34A]" />
          <span>{savedMessage || localSavedNotice}</span>
        </div>
      )}

      {/* Store Status Toggle */}
      <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Store strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
              <h3 className="text-sm font-bold text-[#121721]">حالة المطعم</h3>
            </div>
            <p className="text-xs text-[#4B5563]">
              {isStoreOpen
                ? 'المطعم مفتوح حالياً ويستقبل الطلبات من الزبائن.'
                : 'المطعم مغلق حالياً ولن يتمكن الزبائن من إرسال طلبات جديدة.'}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isStoreOpen}
            disabled={statusToggling}
            onClick={onToggleStoreStatus}
            className={`min-h-[44px] px-4 rounded-lg border font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors self-start sm:self-auto ${
              isStoreOpen
                ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D] hover:bg-[#BBF7D0]'
                : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FECACA]'
            }`}
          >
            {isStoreOpen ? (
              <Check strokeWidth={2} className="w-4 h-4 text-[#16A34A]" />
            ) : (
              <AlertTriangle strokeWidth={1.75} className="w-4 h-4 text-[#DC2626]" />
            )}
            <span>
              {statusToggling
                ? 'جارٍ التحديث...'
                : isStoreOpen
                ? 'المطعم مفتوح'
                : 'المطعم مغلق'}
            </span>
          </button>
        </div>
      </div>

      {/* POS Printing & Sound Settings */}
      <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Printer strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
            <h3 className="text-sm font-bold text-[#121721]">إعدادات الطباعة والصوت</h3>
          </div>

          <button
            type="button"
            onClick={handleTestPrintAction}
            className="min-h-[44px] px-4 bg-[#FFFFFF] hover:bg-[#F8F7F4] border-[1.5px] border-[#D6D3CD] text-[#121721] font-bold text-xs rounded-lg flex items-center gap-2 transition-colors"
          >
            <Printer strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
            <span>اختبار الطباعة (80mm)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* RawBT Direct Print */}
          <div className="bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#121721]">
                <Smartphone strokeWidth={1.75} className="w-4 h-4 text-[#4B5563]" />
                <span>طباعة مباشرة عبر RawBT (أندرويد)</span>
              </div>
              <p className="text-[11px] text-[#4B5563]">
                إرسال الوصل مباشرة لتطبيق RawBT عبر البلوتوث أو USB.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={rawbtPrint}
              onClick={handleToggleRawbt}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-bold shrink-0 transition-colors ${
                rawbtPrint
                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                  : 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563]'
              }`}
            >
              {rawbtPrint ? 'مفعّل' : 'معطل'}
            </button>
          </div>

          {/* Auto-print on Accept */}
          <div className="bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#121721]">
                <Printer strokeWidth={1.75} className="w-4 h-4 text-[#4B5563]" />
                <span>طباعة تلقائية عند القبول</span>
              </div>
              <p className="text-[11px] text-[#4B5563]">
                بدء الطباعة فور الضغط على قبول وبدء التحضير.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoPrint}
              onClick={handleToggleAutoPrint}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-bold shrink-0 transition-colors ${
                autoPrint
                  ? 'bg-[#FFF7ED] border-[#FDBA74] text-[#C2410C]'
                  : 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563]'
              }`}
            >
              {autoPrint ? 'مفعّل' : 'معطل'}
            </button>
          </div>

          {/* Sound Notification */}
          <div className="bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#121721]">
                {soundEnabled ? (
                  <Volume2 strokeWidth={1.75} className="w-4 h-4 text-[#16A34A]" />
                ) : (
                  <VolumeX strokeWidth={1.75} className="w-4 h-4 text-[#4B5563]" />
                )}
                <span>صوت تنبيه الطلبات الجديدة</span>
              </div>
              <p className="text-[11px] text-[#4B5563]">
                تشغيل رنة المطبخ عند وصول طلب جديد.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              onClick={handleToggleSound}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-bold shrink-0 transition-colors ${
                soundEnabled
                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                  : 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563]'
              }`}
            >
              {soundEnabled ? 'مفعّل' : 'مكتوم'}
            </button>
          </div>
        </div>
      </div>

      {/* Delivery & Pricing + Telegram Form */}
      <form onSubmit={handleFormSubmit} className="space-y-5">
        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
            <DollarSign strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
            <h3 className="text-sm font-bold text-[#121721]">التسعير ورسوم التوصيل</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#121721] mb-1.5">
                رسوم التوصيل (دج)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(Number(e.target.value))}
                  className="w-full min-h-[44px] pr-3.5 pl-12 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] tabular-nums text-sm focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none"
                />
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#4B5563]">
                  دج
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#121721] mb-1.5">
                الحد الأدنى للطلب (دج)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                  className="w-full min-h-[44px] pr-3.5 pl-12 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] tabular-nums text-sm focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none"
                />
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#4B5563]">
                  دج
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Send strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
              <h3 className="text-sm font-bold text-[#121721]">إشعارات تيليجرام</h3>
            </div>

            {onTestTelegram && (
              <button
                type="button"
                onClick={onTestTelegram}
                className="min-h-[44px] px-3.5 bg-[#FFFFFF] hover:bg-[#F8F7F4] border-[1.5px] border-[#D6D3CD] text-[#121721] font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <Send strokeWidth={1.75} className="w-3.5 h-3.5 text-[#C2410C]" />
                <span>اختبار تيليجرام</span>
              </button>
            )}
          </div>

          {telegramTestMessage && (
            <div className="bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] text-xs p-3 rounded-lg font-medium">
              {telegramTestMessage}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#121721] mb-1.5">
                توكن البوت (Bot Token)
              </label>
              <input
                type="text"
                dir="ltr"
                value={telegramBotToken}
                onChange={(e) => setTelegramBotToken(e.target.value)}
                placeholder="123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
                className="w-full min-h-[44px] px-3.5 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] font-mono text-xs sm:text-sm focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#121721] mb-1.5">
                معرّف المحادثة (Chat ID)
              </label>
              <input
                type="text"
                dir="ltr"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="987654321"
                className="w-full min-h-[44px] px-3.5 bg-[#F8F7F4] border border-[#D6D3CD] rounded-lg text-[#121721] font-mono text-xs sm:text-sm focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving || loading}
            className="w-full sm:w-auto min-h-[48px] px-6 bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 text-[#FFFFFF] font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <Save strokeWidth={1.75} className="w-4 h-4" />
            <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default StoreSettings;
