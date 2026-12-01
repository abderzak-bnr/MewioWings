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
      className="tabular-nums"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
        fontFeatureSettings: '"tnum"',
        fontFamily: 'var(--font-cairo), system-ui, sans-serif',
        fontWeight: 900,
        fontSize: '13.5px',
        color: '#FFFFFF'
      }}
    >
      <NumberFlow
        value={total}
        locales="fr-FR"
        format={{ useGrouping: true, maximumFractionDigits: 0 }}
        suffix=" دج"
        style={{
          fontVariantNumeric: 'tabular-nums',
          fontFeatureSettings: '"tnum"',
          direction: 'ltr'
        }}
      />
    </span>
  );
}
