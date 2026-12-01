import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { supabase } from './lib/supabase';
import LivePriceFlow from './components/LivePriceFlow';
import CartTotalFlow from './components/CartTotalFlow';
import {
  calculateMealPrice,
  calculateOrderTotals,
  formatPriceDZD,
  parsePromoFromMenuItem,
} from './lib/pricing';
import './index.css';

// Lazy-load AdminDashboard so customer storefront never downloads admin code
const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));

// Expose supabase & shared pricing logic globally for customer storefront script
window.supabase = supabase;
window.WingoPricing = {
  calculateMealPrice,
  calculateOrderTotals,
  formatPriceDZD,
  parsePromoFromMenuItem,
};

const path = window.location.pathname;

if (path.startsWith('/admin')) {
  // Hide customer storefront completely
  const storefront = document.getElementById('customer-storefront');
  if (storefront) {
    storefront.style.display = 'none';
  }

  // Show admin container and mount AdminDashboard with Suspense fallback
  const adminRoot = document.getElementById('admin-root');
  if (adminRoot) {
    adminRoot.style.display = 'block';
    ReactDOM.createRoot(adminRoot).render(
      <React.StrictMode>
        <Suspense fallback={
          <div style={{
            minHeight: '100vh',
            backgroundColor: '#F8F7F4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: "'Cairo', sans-serif",
            color: '#121721',
            direction: 'rtl'
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                width: '40px',
                height: '40px',
                border: '3px solid #E5E7EB',
                borderTopColor: '#C2410C',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
                margin: '0 auto 14px'
              }} />
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#121721' }}>جارٍ تحميل لوحة التحكم...</div>
            </div>
          </div>
        }>
          <AdminDashboard />
        </Suspense>
      </React.StrictMode>
    );
  }
} else {
  // Mount Live Price Flow into Add-to-Cart Button
  const ctaPriceEl = document.getElementById('ctaPriceText');
  if (ctaPriceEl) {
    ctaPriceEl.dataset.reactFlow = '1';
    ReactDOM.createRoot(ctaPriceEl).render(
      <React.StrictMode>
        <LivePriceFlow />
      </React.StrictMode>
    );
  }

  // Mount Cart Total Flow into Split Cart Button
  const splitPriceEl = document.getElementById('splitCartPriceText');
  if (splitPriceEl) {
    splitPriceEl.dataset.reactFlow = '1';
    ReactDOM.createRoot(splitPriceEl).render(
      <React.StrictMode>
        <CartTotalFlow />
      </React.StrictMode>
    );
  }

  // Inform storefront script that Supabase is ready
  window.dispatchEvent(new CustomEvent('supabase-ready', { detail: supabase }));
  if (typeof window.initSupabaseStorefront === 'function') {
    window.initSupabaseStorefront();
  }
}
