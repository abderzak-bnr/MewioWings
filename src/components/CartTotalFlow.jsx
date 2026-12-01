import React, { useState, useEffect } from 'react';
import NumberFlow from '@number-flow/react';

export default function CartTotalFlow({ initialTotal = 0 }) {
  const [total, setTotal] = useState(() => {
    if (typeof window !== 'undefined' && typeof window.getWingoCartState === 'function') {
      const state = window.getWingoCartState();
      return state?.subtotal || 0;
    }
    return initialTotal;
  });

  useEffect(() => {
    const handleCartUpdate = (e) => {
      const subtotal = Number(e?.detail?.subtotal) || 0;
      setTotal(subtotal);
    };

    window.addEventListener('wingo-cart-updated', handleCartUpdate);
    return () => window.removeEventListener('wingo-cart-updated', handleCartUpdate);
  }, []);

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
        fontSize: '13.5px',
        color: '#FFFFFF'
      }}
    >
      <NumberFlow
        dir="ltr"
        value={total}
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
