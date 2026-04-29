/* ── Stub pages — completar con implementación real ── */

import React from 'react';
import BottomNav from '../../components/BottomNav.jsx';

// ── Consumer Home ────────────────────────────────────────────
export function ConsumerHome({ navigate }) {
  return (
    <div className="page-root">
      <header className="page-header" style={{ justifyContent: 'space-between' }}>
        <div className="page-header-title">🌿 Food Loop</div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/marketplace')}>Ver productos</button>
      </header>
      <main className="page-content" style={{ padding: 16 }}>
        <div style={{ background: 'linear-gradient(135deg, rgba(46,125,50,0.15), rgba(245,124,0,0.08))', borderRadius: 'var(--radius-xl)', padding: '24px 20px', marginBottom: 16, border: '1px solid rgba(46,125,50,0.2)' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.5rem', color: 'white', marginBottom: 6 }}>
            ¡Hola! 👋
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 16 }}>
            Frutas y verduras frescas del campo a tu puerta
          </p>
          <button className="btn btn-primary" onClick={() => navigate('/marketplace')}>
            🌿 Explorar productos
          </button>
        </div>

        <div className="section-label" style={{ marginBottom: 8 }}>Accesos rápidos</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {[
            { icon: '🌿', label: 'Marketplace',  path: '/marketplace' },
            { icon: '📦', label: 'Mis pedidos',  path: '/orders' },
            { icon: '🛒', label: 'Carrito',       path: '/cart' },
            { icon: '👤', label: 'Mi perfil',     path: '/profile' },
          ].map(item => (
            <button key={item.path} className="card" style={{ textAlign: 'center', cursor: 'pointer', border: 'none', padding: '16px 12px' }} onClick={() => navigate(item.path)}>
              <div style={{ fontSize: '1.8rem', marginBottom: 6 }}>{item.icon}</div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>{item.label}</div>
            </button>
          ))}
        </div>
      </main>
      <BottomNav items={[
        { icon: '🏠', label: 'Inicio',    path: '/home' },
        { icon: '🌿', label: 'Productos', path: '/marketplace' },
        { icon: '📦', label: 'Pedidos',   path: '/orders' },
        { icon: '👤', label: 'Perfil',    path: '/profile' },
      ]} navigate={navigate} />
    </div>
  );
}
export default ConsumerHome;
