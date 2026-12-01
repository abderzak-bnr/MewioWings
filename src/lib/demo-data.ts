// src/lib/demo-data.ts
// Realistic Algerian Restaurant POS Demo Dataset (WINGO! Medea)
// Used strictly for preview / empty-state inspection without mutating live Supabase records.

function minutesAgoISO(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function daysAgoAtHourISO(daysAgo: number, hour: number, minute = 15): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createDemoOrders(): any[] {
  return [
    // 3 New Orders (طلب جديد)
    {
      id: 'demo-1042',
      order_number: '1042',
      status: 'new',
      created_at: minutesAgoISO(2),
      customer_name: 'أمين بن علي',
      customer_phone: '0550481923',
      customer_address: 'حي المصلى، عمارة 14، الطابق 3 — المدية',
      notes: 'يرجى إضافة صلصة ثوم إضافية',
      delivery_fee: 200,
      subtotal: 1900,
      total: 2100,
      items: [
        {
          title: '12 قطعة أجنحة مقرمشة',
          qty: 1,
          unitPrice: 1250,
          wingsCount: 12,
          sauceId: 'buffalo',
          sauceName: 'بافالو حار',
          spiceTitle: 'حار متوسط',
          selectedDips: { ranch: 2, cheese: 2 },
          selectedSides: { fries: 1 },
        },
        {
          title: 'سولو بوكس (SOLO BOX)',
          qty: 1,
          unitPrice: 650,
          wingsCount: 6,
          sauceId: 'algeria',
          sauceName: 'الصوص الجزائرية',
          includesSummary: '6 أجنحة + بطاطا + 2 صوص',
        },
        {
          title: 'مشروب غازي بارد 33cl',
          qty: 2,
          unitPrice: 120,
        },
      ],
    },
    {
      id: 'demo-1041',
      order_number: '1041',
      status: 'new',
      created_at: minutesAgoISO(6),
      customer_name: 'سارة بوزيد',
      customer_phone: '0661734092',
      customer_address: 'وسط المدينة، شارع أول نوفمبر — المدية',
      notes: '',
      delivery_fee: 200,
      subtotal: 1450,
      total: 1650,
      items: [
        {
          title: 'دابل بوكس (DOUBLE BOX)',
          qty: 1,
          unitPrice: 1450,
          wingsCount: 12,
          sauceId: 'bbq',
          sauceName: 'باربيكيو مدخن',
          spiceTitle: 'عادي',
          includesSummary: '12 أجنحة + بطاطا عائلية + سلطة كرنب + 4 صوصات',
        },
      ],
    },
    {
      id: 'demo-1040',
      order_number: '1040',
      status: 'new',
      created_at: minutesAgoISO(11),
      customer_name: 'كريم منصوري',
      customer_phone: '0770829145',
      customer_address: 'القطب الحضري بوزياني، حي 1200 مسكن',
      notes: 'الاتصال عند الوصول لبوابة الحي',
      delivery_fee: 0,
      order_type: 'pickup',
      subtotal: 2150,
      total: 2150,
      items: [
        {
          title: 'فريندز بوكس (FRIENDS BOX)',
          qty: 1,
          unitPrice: 2150,
          wingsCount: 18,
          sauceId: 'crispy',
          sauceName: 'أجنحة مقرمشة كلاسيك',
          includesSummary: '18 أجنحة + 2 بطاطا + 6 صوصات',
        },
      ],
    },

    // 3 Preparing Orders (قيد التحضير)
    {
      id: 'demo-1039',
      order_number: '1039',
      status: 'preparing',
      created_at: minutesAgoISO(18),
      customer_name: 'ياسين قاسمي',
      customer_phone: '0554910234',
      customer_address: 'حي ثنية الحجر، قرب المسجد الكبير — المدية',
      notes: '',
      delivery_fee: 200,
      subtotal: 1370,
      total: 1570,
      items: [
        {
          title: '9 قطع أجنحة مقرمشة',
          qty: 1,
          unitPrice: 950,
          wingsCount: 9,
          sauceId: 'algeria',
          sauceName: 'الصوص الجزائرية',
          spiceTitle: 'حار متوسط',
          selectedDips: { garlic_mayo: 2, honey_mustard: 1 },
        },
        {
          title: 'بطاطا مقلية عائلية',
          qty: 1,
          unitPrice: 200,
        },
        {
          title: 'سلطة الكرنب (Coleslaw)',
          qty: 1,
          unitPrice: 220,
        },
      ],
    },
    {
      id: 'demo-1038',
      order_number: '1038',
      status: 'preparing',
      created_at: minutesAgoISO(24),
      customer_name: 'نور الهدى',
      customer_phone: '0662348710',
      customer_address: 'حي المرجى، تجزئة النخيل رقم 8 — المدية',
      notes: 'بدون صوص حار تماماً',
      delivery_fee: 200,
      subtotal: 1950,
      total: 2150,
      items: [
        {
          title: '20 قطعة أجنحة (دلو عائلي)',
          qty: 1,
          unitPrice: 1950,
          wingsCount: 20,
          sauceId: 'bbq',
          sauceName: 'باربيكيو مدخن',
          spiceTitle: 'بدون حرورة',
          selectedDips: { ranch: 3, cheese: 3, ketchup: 2 },
        },
      ],
    },
    {
      id: 'demo-1037',
      order_number: '1037',
      status: 'preparing',
      created_at: minutesAgoISO(31),
      customer_name: 'مروان حاجي',
      customer_phone: '0771562309',
      customer_address: 'استلام من المطعم',
      order_type: 'pickup',
      delivery_fee: 0,
      subtotal: 1300,
      total: 1300,
      items: [
        {
          title: '6 قطع أجنحة مقرمشة',
          qty: 2,
          unitPrice: 650,
          wingsCount: 6,
          sauceId: 'buffalo',
          sauceName: 'بافالو حار',
          spiceTitle: 'حار جداً',
          selectedDips: { ranch: 2, buffalo: 2 },
        },
      ],
    },

    // Completed Orders Today (مكتمل)
    {
      id: 'demo-1036',
      order_number: '1036',
      status: 'completed',
      created_at: minutesAgoISO(55),
      customer_name: 'إيمان بلقاسم',
      customer_phone: '0551908412',
      customer_address: 'حي ديار الشمس، المدخل الشرقي — المدية',
      delivery_fee: 200,
      subtotal: 2750,
      total: 2950,
      items: [
        {
          title: 'بارتي بوكس (PARTY BOX)',
          qty: 1,
          unitPrice: 2750,
          wingsCount: 24,
          sauceId: 'algeria',
          sauceName: 'الصوص الجزائرية',
          includesSummary: '24 أجنحة + 2 بطاطا + 2 سلطة + 8 صوصات',
        },
      ],
    },
    {
      id: 'demo-1035',
      order_number: '1035',
      status: 'completed',
      created_at: minutesAgoISO(88),
      customer_name: 'هشام دحماني',
      customer_phone: '0665120987',
      customer_address: 'حي 11 ديسمبر، عمارة ب — المدية',
      delivery_fee: 200,
      subtotal: 1150,
      total: 1350,
      items: [
        {
          title: '9 قطع أجنحة مقرمشة',
          qty: 1,
          unitPrice: 950,
          wingsCount: 9,
          sauceId: 'crispy',
          sauceName: 'أجنحة مقرمشة كلاسيك',
        },
        {
          title: 'بطاطا مقلية عائلية',
          qty: 1,
          unitPrice: 200,
        },
      ],
    },
    {
      id: 'demo-1034',
      order_number: '1034',
      status: 'completed',
      created_at: minutesAgoISO(140),
      customer_name: 'ريم شرايطية',
      customer_phone: '0773419205',
      customer_address: 'طريق الجزائر، إقامة السلام — المدية',
      delivery_fee: 200,
      subtotal: 1450,
      total: 1650,
      items: [
        {
          title: 'دابل بوكس (DOUBLE BOX)',
          qty: 1,
          unitPrice: 1450,
          wingsCount: 12,
          sauceId: 'bbq',
          sauceName: 'باربيكيو مدخن',
        },
      ],
    },

    // Historical Completed Orders across Last 6 Days (Powers Realistic 7-Day Trend & Yesterday Comparison)
    {
      id: 'demo-1033',
      order_number: '1033',
      status: 'completed',
      created_at: daysAgoAtHourISO(1, 20, 40),
      customer_name: 'بلال مرزوق',
      customer_phone: '0552847109',
      customer_address: 'حي باب الأقواس — المدية',
      delivery_fee: 200,
      subtotal: 2750,
      total: 2950,
      items: [{ title: 'بارتي بوكس (PARTY BOX)', qty: 1, unitPrice: 2750 }],
    },
    {
      id: 'demo-1032',
      order_number: '1032',
      status: 'completed',
      created_at: daysAgoAtHourISO(1, 18, 15),
      customer_name: 'نسرين تواتي',
      customer_phone: '0668402193',
      customer_address: 'حي 400 مسكن — المدية',
      delivery_fee: 200,
      subtotal: 1900,
      total: 2100,
      items: [
        { title: '12 قطعة أجنحة مقرمشة', qty: 1, unitPrice: 1250 },
        { title: '6 قطع أجنحة مقرمشة', qty: 1, unitPrice: 650 },
      ],
    },
    {
      id: 'demo-1031',
      order_number: '1031',
      status: 'completed',
      created_at: daysAgoAtHourISO(2, 21, 10),
      customer_name: 'طارق بن يوسف',
      customer_phone: '0775219834',
      customer_address: 'القطب الحضري الجديد — المدية',
      delivery_fee: 200,
      subtotal: 4100,
      total: 4300,
      items: [
        { title: 'فريندز بوكس (FRIENDS BOX)', qty: 1, unitPrice: 2150 },
        { title: '20 قطعة أجنحة (دلو عائلي)', qty: 1, unitPrice: 1950 },
      ],
    },
    {
      id: 'demo-1030',
      order_number: '1030',
      status: 'completed',
      created_at: daysAgoAtHourISO(3, 19, 50),
      customer_name: 'ليلى مسعودي',
      customer_phone: '0558301944',
      customer_address: 'وسط المدينة، قرب البريد المركزي',
      delivery_fee: 200,
      subtotal: 2900,
      total: 3100,
      items: [{ title: 'دابل بوكس (DOUBLE BOX)', qty: 2, unitPrice: 1450 }],
    },
    {
      id: 'demo-1029',
      order_number: '1029',
      status: 'completed',
      created_at: daysAgoAtHourISO(4, 20, 20),
      customer_name: 'عادل زروقي',
      customer_phone: '0663109482',
      customer_address: 'حي السعادة — المدية',
      delivery_fee: 200,
      subtotal: 3400,
      total: 3600,
      items: [
        { title: '9 قطع أجنحة مقرمشة', qty: 2, unitPrice: 950 },
        { title: 'دابل بوكس (DOUBLE BOX)', qty: 1, unitPrice: 1450 },
      ],
    },
    {
      id: 'demo-1028',
      order_number: '1028',
      status: 'completed',
      created_at: daysAgoAtHourISO(5, 19, 30),
      customer_name: 'فاطمة الزهراء',
      customer_phone: '0778920143',
      customer_address: 'حي تاكبو — المدية',
      delivery_fee: 200,
      subtotal: 2750,
      total: 2950,
      items: [{ title: 'بارتي بوكس (PARTY BOX)', qty: 1, unitPrice: 2750 }],
    },
    {
      id: 'demo-1027',
      order_number: '1027',
      status: 'completed',
      created_at: daysAgoAtHourISO(6, 20, 5),
      customer_name: 'رضوان بركاني',
      customer_phone: '0559128374',
      customer_address: 'حي عين الذهب — المدية',
      delivery_fee: 200,
      subtotal: 1950,
      total: 2150,
      items: [{ title: '20 قطعة أجنحة (دلو عائلي)', qty: 1, unitPrice: 1950 }],
    },
  ];
}

export type AnalyticsTimeframe = 'today' | '7d' | '30d';

export interface RevenueSeriesPoint {
  label: string;
  revenue: number;
  previousRevenue: number;
  ordersCount: number;
}

export interface PeakHourPoint {
  hour: string;
  ordersCount: number;
  revenue: number;
  isPeak: boolean;
}

export interface CategorySlice {
  name: string;
  revenue: number;
  pct: number;
  color: string;
}

export interface TopSellerItem {
  name: string;
  qty: number;
  revenue: number;
  rank: number;
  percentage: number;
}

export function getDemoRevenueSeries(timeframe: AnalyticsTimeframe): {
  points: RevenueSeriesPoint[];
  totalRevenue: number;
  previousTotal: number;
  growthPct: number;
} {
  if (timeframe === 'today') {
    const points: RevenueSeriesPoint[] = [
      { label: '12:00', revenue: 4200, previousRevenue: 3600, ordersCount: 3 },
      { label: '13:00', revenue: 9800, previousRevenue: 8100, ordersCount: 6 },
      { label: '14:00', revenue: 11400, previousRevenue: 9200, ordersCount: 7 },
      { label: '15:00', revenue: 6100, previousRevenue: 5400, ordersCount: 4 },
      { label: '16:00', revenue: 4950, previousRevenue: 4500, ordersCount: 3 },
      { label: '17:00', revenue: 7300, previousRevenue: 6200, ordersCount: 5 },
      { label: '18:00', revenue: 10900, previousRevenue: 8900, ordersCount: 6 },
      { label: '19:00', revenue: 16200, previousRevenue: 13400, ordersCount: 10 },
      { label: '20:00', revenue: 21800, previousRevenue: 18500, ordersCount: 13 },
      { label: '21:00', revenue: 24500, previousRevenue: 20400, ordersCount: 14 },
      { label: '22:00', revenue: 18900, previousRevenue: 16100, ordersCount: 11 },
      { label: '23:00', revenue: 9400, previousRevenue: 8400, ordersCount: 5 },
      { label: '00:00', revenue: 3900, previousRevenue: 3400, ordersCount: 2 },
    ];
    const totalRevenue = points.reduce((s, p) => s + p.revenue, 0);
    const previousTotal = points.reduce((s, p) => s + p.previousRevenue, 0);
    const growthPct = Number((((totalRevenue - previousTotal) / previousTotal) * 100).toFixed(1));
    return { points, totalRevenue, previousTotal, growthPct };
  }

  if (timeframe === '7d') {
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const baseRevenues = [98500, 104200, 112800, 119400, 138600, 162400, 149350];
    const prevRevenues = [86000, 91500, 97200, 101800, 115900, 134800, 124900];
    const orderCounts = [54, 58, 62, 66, 76, 89, 82];

    const points: RevenueSeriesPoint[] = baseRevenues.map((rev, idx) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - idx));
      return {
        label: idx === 6 ? 'اليوم' : dayNames[d.getDay()],
        revenue: rev,
        previousRevenue: prevRevenues[idx],
        ordersCount: orderCounts[idx],
      };
    });

    const totalRevenue = points.reduce((s, p) => s + p.revenue, 0);
    const previousTotal = points.reduce((s, p) => s + p.previousRevenue, 0);
    const growthPct = Number((((totalRevenue - previousTotal) / previousTotal) * 100).toFixed(1));
    return { points, totalRevenue, previousTotal, growthPct };
  }

  // 30d timeframe (grouped cleanly in 10 realistic 3-day periods for crisp chart readability)
  const points: RevenueSeriesPoint[] = [
    { label: '1-3', revenue: 284000, previousRevenue: 248000, ordersCount: 158 },
    { label: '4-6', revenue: 312000, previousRevenue: 269000, ordersCount: 171 },
    { label: '7-9', revenue: 298500, previousRevenue: 261000, ordersCount: 164 },
    { label: '10-12', revenue: 336000, previousRevenue: 289000, ordersCount: 185 },
    { label: '13-15', revenue: 358000, previousRevenue: 304000, ordersCount: 196 },
    { label: '16-18', revenue: 342000, previousRevenue: 295000, ordersCount: 188 },
    { label: '19-21', revenue: 389000, previousRevenue: 326000, ordersCount: 214 },
    { label: '22-24', revenue: 412000, previousRevenue: 348000, ordersCount: 226 },
    { label: '25-27', revenue: 396000, previousRevenue: 334000, ordersCount: 217 },
    { label: '28-30', revenue: 448000, previousRevenue: 371000, ordersCount: 246 },
  ];
  const totalRevenue = points.reduce((s, p) => s + p.revenue, 0);
  const previousTotal = points.reduce((s, p) => s + p.previousRevenue, 0);
  const growthPct = Number((((totalRevenue - previousTotal) / previousTotal) * 100).toFixed(1));
  return { points, totalRevenue, previousTotal, growthPct };
}

export function getDemoPeakHours(): PeakHourPoint[] {
  return [
    { hour: '12:00', ordersCount: 14, revenue: 24500, isPeak: false },
    { hour: '13:00', ordersCount: 31, revenue: 54200, isPeak: true },
    { hour: '14:00', ordersCount: 36, revenue: 62800, isPeak: true },
    { hour: '15:00', ordersCount: 19, revenue: 32900, isPeak: false },
    { hour: '16:00', ordersCount: 15, revenue: 26100, isPeak: false },
    { hour: '17:00', ordersCount: 21, revenue: 36400, isPeak: false },
    { hour: '18:00', ordersCount: 28, revenue: 49100, isPeak: false },
    { hour: '19:00', ordersCount: 44, revenue: 78600, isPeak: true },
    { hour: '20:00', ordersCount: 58, revenue: 103400, isPeak: true },
    { hour: '21:00', ordersCount: 64, revenue: 114800, isPeak: true },
    { hour: '22:00', ordersCount: 49, revenue: 86500, isPeak: true },
    { hour: '23:00', ordersCount: 24, revenue: 41900, isPeak: false },
    { hour: '00:00', ordersCount: 11, revenue: 19200, isPeak: false },
  ];
}

export function getDemoCategoryBreakdown(): {
  totalRevenue: number;
  slices: CategorySlice[];
} {
  const raw = [
    { name: 'أجنحة دجاج', revenue: 392400, color: '#C2410C' },
    { name: 'وجبات جاهزة', revenue: 294800, color: '#3F6F5A' },
    { name: 'صلصات وإضافات', revenue: 128600, color: '#1F2937' },
    { name: 'مشروبات', revenue: 69450, color: '#D97706' },
  ];
  const totalRevenue = raw.reduce((s, r) => s + r.revenue, 0);
  const slices = raw.map((r) => ({
    ...r,
    pct: Math.round((r.revenue / totalRevenue) * 100),
  }));
  return { totalRevenue, slices };
}

export function getDemoTopSellingItems(): TopSellerItem[] {
  const items = [
    { name: 'دابل بوكس (DOUBLE BOX)', qty: 148, revenue: 214600 },
    { name: '12 قطعة أجنحة مقرمشة', qty: 124, revenue: 155000 },
    { name: 'فريندز بوكس (FRIENDS BOX)', qty: 86, revenue: 184900 },
    { name: '9 قطع أجنحة بافالو', qty: 79, revenue: 75050 },
    { name: '20 قطعة أجنحة (دلو عائلي)', qty: 61, revenue: 118950 },
  ];
  const maxQty = items[0].qty;
  return items.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    percentage: Math.round((item.qty / maxQty) * 100),
  }));
}

