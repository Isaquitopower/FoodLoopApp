/**
 * Food Loop PWA — Producer Dashboard
 * Gestión de inventario, pedidos recibidos, alertas de stock
 */

import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import BottomNav from '../../components/BottomNav.jsx';
import { formatCurrency } from '../../utils/formatters.js';

const MOCK_PRODUCTS = [
  { id: 1, name: 'Tomate Roma', category: 'Verduras', price: 35, stock: 45, unit: 'kg', image: '🍅', lowStock: false, active: true },
  { id: 2, name: 'Chile Serrano', category: 'Verduras', price: 60, stock: 8, unit: 'kg', image: '🌶️', lowStock: true, active: true },
  { id: 3, name: 'Aguacate Hass', category: 'Frutas', price: 80, stock: 0, unit: 'kg', image: '🥑', lowStock: true, active: false },
  { id: 4, name: 'Pepino', category: 'Verduras', price: 25, stock: 60, unit: 'kg', image: '🥒', lowStock: false, active: true },
];

const MOCK_ORDERS = [
  { id: 'FL-0892', consumer: 'María L.', items: 'Tomate 2kg', total: 70, status: 'nuevo',     time: '5 min' },
  { id: 'FL-0888', consumer: 'Carlos R.', items: 'Pepino 3kg', total: 75, status: 'preparando', time: '12 min' },
  { id: 'FL-0885', consumer: 'Ana M.',    items: 'Chile 1kg',  total: 60, status: 'listo',     time: '25 min' },
  { id: 'FL-0881', consumer: 'Pedro S.',  items: 'Tomate 5kg', total: 175, status: 'entregado', time: '1h' },
];

const ORDER_STATUS = {
  nuevo:      { label: 'Nuevo', cls: 'badge-orange', next: 'preparando', nextLabel: '✅ Aceptar' },
  preparando: { label: 'Preparando', cls: 'badge-blue', next: 'listo', nextLabel: '📦 Listo para recoger' },
  listo:      { label: 'Listo', cls: 'badge-green', next: null },
  entregado:  { label: 'Entregado', cls: 'badge-gray', next: null },
};

export default function ProducerDashboard({ navigate }) {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab]   = useState('orders');
  const [products, setProducts]     = useState(MOCK_PRODUCTS);
  const [orders, setOrders]         = useState(MOCK_ORDERS);
  const [editingStock, setEditingStock] = useState(null);
  const [newStock, setNewStock]     = useState('');

  const pendingOrders = orders.filter(o => o.status !== 'entregado');
  const todaySales    = orders.filter(o => o.status === 'entregado').reduce((s, o) => s + o.total, 0);
  const lowStockCount = products.filter(p => p.lowStock || p.stock === 0).length;

  const advanceOrderStatus = (orderId) => {
    setOrders(prev => prev.map(o => {
      if (o.id !== orderId) return o;
      const st = ORDER_STATUS[o.status];
      return st.next ? { ...o, status: st.next } : o;
    }));
  };

  const saveStock = (productId) => {
    const qty = parseFloat(newStock);
    if (isNaN(qty) || qty < 0) return;
    setProducts(prev => prev.map(p =>
      p.id === productId ? { ...p, stock: qty, lowStock: qty < 15, active: qty > 0 } : p
    ));
    setEditingStock(null); setNewStock('');
  };

  return (
    <div className="page-root">
      <header className="page-header" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10,
            background: 'var(--green-glass)', border: '1px solid rgba(76,175,80,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem',
          }}>🌾</div>
          <div>
            <div className="page-header-title">{user?.name || 'Productor'}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Panel de gestión</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {lowStockCount > 0 && (
            <span className="badge badge-orange">⚠️ {lowStockCount} alerta{lowStockCount > 1 ? 's' : ''}</span>
          )}
          <button className="btn btn-ghost btn-sm" onClick={logout}>Salir</button>
        </div>
      </header>

      {/* Quick metrics */}
      <div style={{
        display: 'flex', gap: 10, padding: '10px 16px',
        background: 'rgba(10,15,10,0.5)', borderBottom: '1px solid var(--glass-border)',
        overflowX: 'auto',
      }}>
        {[
          { label: 'Pedidos hoy',  value: orders.length, icon: '📦', color: 'var(--orange-light)' },
          { label: 'Pendientes',   value: pendingOrders.length, icon: '⏳', color: 'var(--info)' },
          { label: 'Ventas',       value: formatCurrency(todaySales), icon: '💵', color: 'var(--green-light)' },
          { label: 'Productos',    value: products.filter(p => p.active).length, icon: '🌿', color: 'var(--text-primary)' },
        ].map(m => (
          <div key={m.label} style={{
            background: 'var(--glass)', border: '1px solid var(--glass-border)', borderRadius: 'var(--radius-md)',
            padding: '8px 14px', flexShrink: 0, textAlign: 'center', minWidth: 80,
          }}>
            <div style={{ fontSize: '1.1rem', marginBottom: 2 }}>{m.icon}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: m.color, fontSize: '1rem' }}>{m.value}</div>
            <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>{m.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--glass-border)' }}>
        {[
          { id: 'orders',    label: `📦 Pedidos (${pendingOrders.length})` },
          { id: 'inventory', label: '🌿 Inventario' },
        ].map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            style={{
              flex: 1, background: 'none', border: 'none',
              color: activeTab === t.id ? 'var(--orange-light)' : 'var(--text-muted)',
              padding: '12px 8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600,
              borderBottom: activeTab === t.id ? '2px solid var(--orange-light)' : '2px solid transparent',
              transition: 'color 0.2s',
            }}>{t.label}</button>
        ))}
      </div>

      <main className="page-content" style={{ padding: '16px' }}>

        {/* ── ORDERS ── */}
        {activeTab === 'orders' && (
          <div className="anim-fade-in">
            {orders.length === 0 && (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: '3rem', marginBottom: 12 }}>📦</div>
                <p>No hay pedidos aún</p>
              </div>
            )}
            {orders.map((order, i) => {
              const st = ORDER_STATUS[order.status];
              return (
                <div key={order.id} className={`card anim-fade-up delay-${(i % 4) + 1}`} style={{ marginBottom: 10, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800 }}>{order.id}</div>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
                    👤 {order.consumer} · 🛒 {order.items}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--orange-light)' }}>
                      {formatCurrency(order.total)}
                    </span>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>⏱️ {order.time}</span>
                      {st.next && (
                        <button className="btn btn-secondary btn-sm" onClick={() => advanceOrderStatus(order.id)}>
                          {st.nextLabel}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── INVENTORY ── */}
        {activeTab === 'inventory' && (
          <div className="anim-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div className="section-title" style={{ fontSize: '1rem' }}>Mis productos</div>
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/producer/products')}>
                + Agregar
              </button>
            </div>

            {products.map((p, i) => (
              <div key={p.id} className={`card anim-fade-up delay-${(i % 4) + 1}`} style={{ marginBottom: 10, padding: '14px 16px' }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div style={{ fontSize: '2rem' }}>{p.image}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {p.name}
                      </span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {p.lowStock && <span className="badge badge-orange">⚠️ Bajo</span>}
                        {!p.active && <span className="badge badge-red">Agotado</span>}
                        {p.active && !p.lowStock && <span className="badge badge-green">Activo</span>}
                      </div>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
                      {p.category} · {formatCurrency(p.price)}/{p.unit}
                    </div>

                    {/* Stock progress */}
                    <div className="progress-bar" style={{ marginBottom: 6 }}>
                      <div className="progress-fill" style={{ width: `${Math.min(100, (p.stock / 80) * 100)}%` }}/>
                    </div>

                    {editingStock === p.id ? (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input type="number" className="input" value={newStock}
                          onChange={e => setNewStock(e.target.value)}
                          placeholder="Nuevo stock (kg)"
                          style={{ flex: 1, padding: '6px 10px', fontSize: '0.82rem', minHeight: 'auto' }}
                          autoFocus min="0"
                        />
                        <button className="btn btn-secondary btn-sm" onClick={() => saveStock(p.id)}>✓</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditingStock(null)}>✕</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.82rem', color: p.stock === 0 ? 'var(--danger)' : 'var(--text-secondary)' }}>
                          {p.stock === 0 ? 'Sin stock' : `${p.stock} kg disponibles`}
                        </span>
                        <button className="btn btn-ghost btn-sm"
                          onClick={() => { setEditingStock(p.id); setNewStock(String(p.stock)); }}>
                          ✏️ Editar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </main>

      <BottomNav
        items={[
          { icon: '📊', label: 'Panel',    path: '/producer' },
          { icon: '🌿', label: 'Productos', path: '/producer/products' },
          { icon: '📦', label: 'Pedidos',  path: '/producer' },
          { icon: '👤', label: 'Perfil',   path: '/producer/profile' },
        ]}
        navigate={navigate}
      />
    </div>
  );
}
