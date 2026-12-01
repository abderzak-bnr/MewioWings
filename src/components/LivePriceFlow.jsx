import React, { useState, useEffect } from 'react';
import NumberFlow from '@number-flow/react';

export default function LivePriceFlow({ initialPrice = 850 }) {
  const [price, setPrice] = useState(() => {
    if (typeof window !== 'undefined' && typeof window.getCurrentMealPrice === 'function') {
      const current = window.getCurrentMealPrice();
      if (typeof current?.price === 'number') return current.price;
    }
    return initialPrice;
  });

  const [status, setStatus] = useState(() => {
    if (typeof window !== 'undefined' && typeof window.getCurrentMealPrice === 'function') {
      const current = window.getCurrentMealPrice();
      if (current?.status) return current.status;
    }
    return 'available';
  });

  useEffect(() => {
    const handleUpdate = (e) => {
      if (e?.detail) {
        if (typeof e.detail.price === 'number') {
          setPrice(e.detail.price);
        }
        if (e.detail.status) {
          setStatus(e.detail.status);
        }
      }
    };

    window.addEventListener('wingo-live-price-update', handleUpdate);
    return () => window.removeEventListener('wingo-live-price-update', handleUpdate);
  }, []);

  if (status === 'closed') {
    return <span style={{ fontSize: '13px', fontWeight: 800 }}>المطعم مغلق</span>;
  }

  if (status === 'unavailable') {
    return <span style={{ fontSize: '13px', fontWeight: 800 }}>غير متوفر</span>;
  }

  return (
    <span
      dir="ltr"
      className="tabular-nums price-ltr"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        direction: 'ltr',
        unicodeBidi: 'isolate',
        fontVariantNumeric: 'tabular-nums',
        fontFeatureSettings: '"tnum"',
        fontFamily: 'var(--font-cairo), system-ui, sans-serif',
        fontWeight: 900,
        fontSize: '15px'
      }}
    >
      <NumberFlow
        dir="ltr"
        value={price}
        locales="fr-FR"
        format={{ useGrouping: true, maximumFractionDigits: 0 }}
        className="tabular-nums"
        style={{
          fontVariantNumeric: 'tabular-nums',
          fontFeatureSettings: '"tnum"',
          direction: 'ltr',
          unicodeBidi: 'isolate'
        }}
      />
      <span>دج</span>
    </span>
  );
}
