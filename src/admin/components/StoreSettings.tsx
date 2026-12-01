// src/admin/components/StoreSettings.tsx
// Module 4: Store & POS Settings (WINGO! Storefront Theme, Arabic RTL)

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
  CheckCircle2,
  Smartphone,
  Save,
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
    <div className="w-full space-y-4" dir="rtl">
      {/* Header */}
      <div className="bg-[#3D1408] border border-[#5C200E] rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#FFF8F0] flex items-center gap-2">
            <Settings strokeWidth={1.75} className="w-5 h-5 text-[#FF7A00]" />
            <span>إعدادات المتجر ونقاط البيع</span>
          </h2>
          <p className="text-xs text-[#E2D3C4] mt-0.5">
            إدارة حالة استقبال الطلبات، التسعير، الطابعات الحرارية 80mm وتنبيهات تيليجرام.
          </p>
        </div>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-4 bg-[#2B0D05] hover:bg-[#4A190B] text-[#FFF8F0] border border-[#5C200E] font-bold text-xs rounded-lg flex items-center justify-center gap-2 transition-colors self-start sm:self-auto"
        >
          <ExternalLink strokeWidth={1.75} className="w-4 h-4 text-[#FF7A00]" />
          <span>معاينة المتجر</span>
        </a>
      </div>

      {(savedMessage || localSavedNotice) && (
        <div className="bg-[#10B981]/15 border border-[#10B981]/40 rounded-lg p-3 text-xs text-[#34D399] font-bold flex items-center gap-2">
          <CheckCircle2 strokeWidth={1.75} className="w-4 h-4 shrink-0" />
          <span>{savedMessage || localSavedNotice}</span>
        </div>
      )}

      {/* Store Status Toggle */}
      <div className="bg-[#3D1408] border border-[#5C200E] rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Store strokeWidth={1.75} className="w-4 h-4 text-[#FF7A00]" />
              <h3 className="text-sm font-bold text-[#FFF8F0]">حالة المطعم</h3>
            </div>
            <p className="text-xs text-[#E2D3C4]">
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
            className={`min-h-[44px] px-4 rounded-lg border font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-colors self-start sm:self-auto ${
              isStoreOpen
                ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399] hover:bg-[#10B981]/25'
                : 'bg-red-950/60 border-red-500/40 text-red-300 hover:bg-red-950/80'
            }`}
          >
            <span
              className={`w-8 h-5 rounded-full p-0.5 flex items-center transition-colors ${
                isStoreOpen ? 'bg-[#10B981] justify-start' : 'bg-red-500 justify-end'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-[#FFF8F0] block" />
            </span>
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
      <div className="bg-[#3D1408] border border-[#5C200E] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#5C200E] pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Printer strokeWidth={1.75} className="w-4 h-4 text-[#FF7A00]" />
            <h3 className="text-sm font-bold text-[#FFF8F0]">إعدادات الطباعة والصوت</h3>
          </div>

          <button
            type="button"
            onClick={handleTestPrintAction}
            className="min-h-[44px] px-4 bg-[#2B0D05] hover:bg-[#4A190B] border border-[#5C200E] text-[#FFF8F0] font-bold text-xs rounded-lg flex items-center gap-2 transition-colors"
          >
            <Printer strokeWidth={1.75} className="w-4 h-4 text-[#FF9433]" />
            <span>اختبار الطباعة (80mm)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* RawBT Direct Print */}
          <div className="bg-[#2B0D05] border border-[#5C200E] rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFF8F0]">
                <Smartphone strokeWidth={1.75} className="w-4 h-4 text-[#FF9433]" />
                <span>طباعة مباشرة عبر RawBT (أندرويد)</span>
              </div>
              <p className="text-[11px] text-[#E2D3C4]">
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
                  ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]'
                  : 'bg-[#3D1408] border-[#5C200E] text-[#E2D3C4]'
              }`}
            >
              {rawbtPrint ? 'مفعّل' : 'معطل'}
            </button>
          </div>

          {/* Auto-print on Accept */}
          <div className="bg-[#2B0D05] border border-[#5C200E] rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFF8F0]">
                <Printer strokeWidth={1.75} className="w-4 h-4 text-[#FF9433]" />
                <span>طباعة تلقائية عند القبول</span>
              </div>
              <p className="text-[11px] text-[#E2D3C4]">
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
                  ? 'bg-[#FF7A00]/15 border-[#FF7A00]/50 text-[#FF9433]'
                  : 'bg-[#3D1408] border-[#5C200E] text-[#E2D3C4]'
              }`}
            >
              {autoPrint ? 'مفعّل' : 'معطل'}
            </button>
          </div>

          {/* Sound Notification */}
          <div className="bg-[#2B0D05] border border-[#5C200E] rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFF8F0]">
                {soundEnabled ? (
                  <Volume2 strokeWidth={1.75} className="w-4 h-4 text-[#10B981]" />
                ) : (
                  <VolumeX strokeWidth={1.75} className="w-4 h-4 text-[#E2D3C4]/60" />
                )}
                <span>صوت تنبيه الطلبات الجديدة</span>
              </div>
              <p className="text-[11px] text-[#E2D3C4]">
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
                  ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]'
                  : 'bg-[#3D1408] border-[#5C200E] text-[#E2D3C4]'
              }`}
            >
              {soundEnabled ? 'مفعّل' : 'مكتوم'}
            </button>
          </div>
        </div>
      </div>

      {/* Delivery & Pricing + Telegram Form */}
      <form onSubmit={handleFormSubmit} className="space-y-4">
        <div className="bg-[#3D1408] border border-[#5C200E] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#5C200E] pb-3">
            <DollarSign strokeWidth={1.75} className="w-4 h-4 text-[#FF7A00]" />
            <h3 className="text-sm font-bold text-[#FFF8F0]">التسعير ورسوم التوصيل</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#F3E8DC] mb-1.5">
                رسوم التوصيل (دج)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(Number(e.target.value))}
                  className="w-full min-h-[44px] pr-3.5 pl-12 bg-[#1D0903] border border-[#5C200E] rounded-lg text-[#FFF8F0] tabular-nums text-sm focus:border-[#FF7A00] focus:outline-none"
                />
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#FF9433]">
                  دج
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#F3E8DC] mb-1.5">
                الحد الأدنى للطلب (دج)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                  className="w-full min-h-[44px] pr-3.5 pl-12 bg-[#1D0903] border border-[#5C200E] rounded-lg text-[#FFF8F0] tabular-nums text-sm focus:border-[#FF7A00] focus:outline-none"
                />
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#FF9433]">
                  دج
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#3D1408] border border-[#5C200E] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#5C200E] pb-3 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Send strokeWidth={1.75} className="w-4 h-4 text-[#FF7A00]" />
              <h3 className="text-sm font-bold text-[#FFF8F0]">إشعارات تيليجرام</h3>
            </div>

            {onTestTelegram && (
              <button
                type="button"
                onClick={onTestTelegram}
                className="min-h-[44px] px-3.5 bg-[#2B0D05] hover:bg-[#4A190B] border border-[#5C200E] text-[#FFF8F0] font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <Send strokeWidth={1.75} className="w-3.5 h-3.5 text-[#FF9433]" />
                <span>اختبار تيليجرام</span>
              </button>
            )}
          </div>

          {telegramTestMessage && (
            <div className="bg-[#2B0D05] border border-[#5C200E] text-[#F3E8DC] text-xs p-3 rounded-lg font-medium">
              {telegramTestMessage}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#F3E8DC] mb-1.5">
                توكن البوت (Bot Token)
              </label>
              <input
                type="text"
                dir="ltr"
                value={telegramBotToken}
                onChange={(e) => setTelegramBotToken(e.target.value)}
                placeholder="123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
                className="w-full min-h-[44px] px-3.5 bg-[#1D0903] border border-[#5C200E] rounded-lg text-[#FFF8F0] font-mono text-xs sm:text-sm placeholder:text-[#E2D3C4]/40 focus:border-[#FF7A00] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#F3E8DC] mb-1.5">
                معرّف المحادثة (Chat ID)
              </label>
              <input
                type="text"
                dir="ltr"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="987654321"
                className="w-full min-h-[44px] px-3.5 bg-[#1D0903] border border-[#5C200E] rounded-lg text-[#FFF8F0] font-mono text-xs sm:text-sm placeholder:text-[#E2D3C4]/40 focus:border-[#FF7A00] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving || loading}
            className="w-full sm:w-auto min-h-[48px] px-6 bg-[#FF7A00] hover:bg-[#E56D00] disabled:opacity-60 text-[#2B0D05] font-extrabold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors"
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
