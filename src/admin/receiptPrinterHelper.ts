// src/admin/receiptPrinterHelper.ts
// POS Thermal Receipt Printer & Audio Utilities for WINGO!

import { extractOrderPromoInfo, formatPriceDZD } from '../lib/pricing';

/**
 * Normalizes and resolves Arabic names for meal items, sauces, and dips.
 */
export function resolveAdminItemName(rawId: any, menuList: any[] = []): string {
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
    cheese: 'صوص الجبن',
    ranch: 'رانش كلاسيك',
    honey_mustard: 'هوني ماسترد',
    'honey-mustard': 'هوني ماسترد',
    spicy_mayo: 'مايونيز حار',
    'spicy-mayo': 'مايونيز حار',
    ketchup: 'كاتشب',
    fries: 'بطاطا مقلية',
    coleslaw: 'سلطة الكرنب',
    solo: 'سولو بوكس (SOLO BOX)',
    double: 'دابل بوكس (DOUBLE BOX)',
    friends: 'فريندز بوكس (FRIENDS BOX)',
    party: 'بارتي بوكس (PARTY BOX)',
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

/**
 * Dedicated 80mm High-Contrast Thermal Receipt Generator (POS / Kitchen Ready).
 * Preserves high readability on thermal paper rolls, RTL layout, bold typography.
 */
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
  const {
    promoCode,
    discountAmount,
    subtotal,
    deliveryFee,
    total,
  } = extractOrderPromoInfo(order);

  const customerName = order.customer_name || 'زبون WINGO!';
  const customerPhone = order.customer_phone || '---';
  const customerAddress = order.customer_address || 'توصيل محلي — المدية';
  const customerNotes = order.notes ? String(order.notes).trim() : '';

  const statusMap: Record<string, string> = {
    new: 'طلب جديد',
    preparing: 'قيد التحضير',
    delivering: 'في التوصيل',
    completed: 'مكتمل',
    cancelled: 'ملغى',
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
          <td style="padding: 5px 2px; vertical-align: top; text-align: left; font-weight: 800; font-size: 12px; white-space: nowrap;" dir="ltr">${formatPriceDZD(
            lineTotal
          )}</td>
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
      font-variant-numeric: tabular-nums;
      font-feature-settings: "tnum";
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
    <div class="brand-title">WINGO!</div>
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
      <span dir="ltr" style="font-weight: 700; display: inline-block; unicode-bidi: isolate;">${formatPriceDZD(subtotal)}</span>
    </div>
    ${
      discountAmount > 0
        ? `<div class="total-row" style="font-weight: 800;">
            <span>الخصم${promoCode ? ` (${promoCode})` : ''}:</span>
            <span dir="ltr" style="display: inline-block; unicode-bidi: isolate;">-${formatPriceDZD(discountAmount)}</span>
          </div>`
        : ''
    }
    <div class="total-row">
      <span>رسوم التوصيل:</span>
      <span dir="ltr" style="font-weight: 700; display: inline-block; unicode-bidi: isolate;">${
        deliveryFee > 0 ? formatPriceDZD(deliveryFee) : '0 دج (مجاني)'
      }</span>
    </div>
    <div class="grand-total-row">
      <span>المجموع الإجمالي:</span>
      <span dir="ltr" style="display: inline-block; unicode-bidi: isolate;">${formatPriceDZD(total)}</span>
    </div>
  </div>

  <div class="payment-pill">
    طريقة الدفع: الدفع عند الاستلام (Cash on Delivery)
  </div>

  <div class="footer">
    <div>شكراً لاختياركم WINGO! — نتمنى لكم وجبة شهية</div>
    <div style="font-size: 10px; margin-top: 2px; color: #555;">WINGO! POS SYSTEM • وقت الطباعة: ${new Date().toLocaleTimeString(
      'fr-FR',
      { hour: '2-digit', minute: '2-digit' }
    )}</div>
  </div>
</body>
</html>`;
}

/**
 * Dispatches formatted HTML receipt directly to RawBT Android Print Service via intent.
 */
export function printWithRawBT(receiptHtml: string): void {
  try {
    const base64Data = btoa(unescape(encodeURIComponent(receiptHtml)));
    const intentUrl = `intent:data:text/html;base64,${base64Data}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;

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

/**
 * Isolated Hidden Iframe Thermal Receipt Printer (Desktop, Tablet & Mobile safe).
 * Never calls main-window window.print() or iframe.focus(), preventing viewport shrinking/zooming on print or cancel.
 */
export function printThermalReceipt(orderOrHtml: any, menuList: any[] = []): void {
  const receiptHtml =
    typeof orderOrHtml === 'string'
      ? orderOrHtml
      : generateReceiptHtml(orderOrHtml, menuList);

  if (!receiptHtml) return;

  // Remove any pre-existing receipt iframe
  const oldIframe = document.getElementById('wingo-thermal-receipt-iframe');
  if (oldIframe) {
    try {
      oldIframe.remove();
    } catch {}
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'wingo-thermal-receipt-iframe';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('tabindex', '-1');

  document.body.appendChild(iframe);

  let cleanedUp = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer) clearTimeout(fallbackTimer);
    try {
      iframe.contentWindow?.removeEventListener('afterprint', cleanup);
    } catch {}
    try {
      iframe.remove();
    } catch {}
  };

  try {
    iframe.contentWindow?.addEventListener('afterprint', cleanup, { once: true });
  } catch {}

  // Safe fallback cleanup if browser omits afterprint (common on mobile WebKit)
  fallbackTimer = setTimeout(cleanup, 15000);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    cleanup();
    return;
  }

  doc.open();
  doc.write(receiptHtml);
  doc.close();

  const waitForResourcesAndPrint = async () => {
    try {
      const fontsReady = doc.fonts?.ready
        ? doc.fonts.ready.catch(() => undefined)
        : Promise.resolve();

      const imgs = Array.from(doc.images || []);
      const imgsReady = Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.addEventListener('load', () => resolve(), { once: true });
                img.addEventListener('error', () => resolve(), { once: true });
              })
        )
      );

      // Race against a 450ms settle budget so printing stays instantaneous even offline
      await Promise.race([
        Promise.all([fontsReady, imgsReady]),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);

      await new Promise((resolve) => setTimeout(resolve, 60));

      if (!cleanedUp && iframe.contentWindow) {
        iframe.contentWindow.print();
      }
    } catch (err) {
      console.error('Thermal receipt print error:', err);
      cleanup();
    }
  };

  waitForResourcesAndPrint();
}

/**
 * Backward-compatible alias for isolated iframe printing.
 */
export function printReceiptViaIframe(receiptHtml: string): void {
  printThermalReceipt(receiptHtml);
}

/**
 * Plays crisp kitchen chime when new orders arrive (Web Audio API: D5 -> A5 sine oscillator).
 */
export function playOrderChime(): void {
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

/**
 * Compress & resize image in browser via HTML5 Canvas (max 800px, WebP @ 0.8 quality).
 */
export function compressImageToWebP(file: File): Promise<Blob> {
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

/**
 * Returns a realistic sample order for thermal receipt testing.
 */
export function getSampleOrderForTestPrint(): any {
  return {
    id: 'TEST-999',
    order_number: 'TEST-999',
    created_at: new Date().toISOString(),
    status: 'new',
    customer_name: 'أحمد بن علي (طلب تجريبي)',
    customer_phone: '0555123456',
    customer_address: 'حي المصلى، عمارة 12، الطابق 2 — المدية',
    notes: 'صلصة إضافية حارة من فضلكم، والدفع بالصرف 2000 دج',
    delivery_fee: 200,
    subtotal: 1600,
    total: 1800,
    items: [
      {
        title: 'وجبة 12 قطعة أجنحة مقرمشة',
        qty: 1,
        unitPrice: 1250,
        wingsCount: 12,
        sauceName: 'sauce_buffalo',
        spiceTitle: 'حار جداً',
        selectedDips: { ranch: 2, cheddar: 1 },
        selectedSides: { fries: 1 },
      },
      {
        title: 'بطاطا مقلية عائلية مقرمشة',
        qty: 1,
        unitPrice: 200,
        includesSummary: 'صلصة كاتشب مجانية',
      },
      {
        title: 'صوص ديب هوني ماسترد',
        qty: 5,
        unitPrice: 30,
      },
    ],
  };
}
