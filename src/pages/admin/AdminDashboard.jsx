/**
 * Food Loop PWA — Admin Dashboard
 * Métricas globales, supervisión de pedidos, control financiero
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import BottomNav from '../../components/BottomNav.jsx';
import AdminDarkStores from './AdminDarkStores.jsx';
import { formatCurrency } from '../../utils/formatters.js';

// ── Mock data (reemplazar con API real) ───────────────────────
const MOCK_METRICS = {
  totalRevenue:     { value: 84250, change: +12.4, isCurrency: true },
  activeOrders:     { value: 47,    change: +5,    isCurrency: false },
  deliveredToday:   { value: 138,   change: +22,   isCurrency: false },
  activePproducers: { value: 34,    change: +3,    isCurrency: false },
  activeDrivers:    { value: 12,    change: 0,     isCurrency: false },
  avgDeliveryMin:   { value: 28,    change: -4,    unit: 'min' },
};

const MOCK_RECENT_ORDERS = [
  { id: 'FL-0892', consumer: 'María López',    status: 'en_camino',  driver: 'José M.',  total: 95,  time: '12 min' },
  { id: 'FL-0891', consumer: 'Carlos Rivera',  status: 'preparando', driver: 'N/A',      total: 130,  time: '5 min' },
  { id: 'FL-0890', consumer: 'Ana Martínez',   status: 'entregado',  driver: 'Luis P.',  total: 540,  time: 'hace 20m' },
  { id: 'FL-0889', consumer: 'Pedro Sánchez',  status: 'entregado',  driver: 'Luis P.',  total: 280,  time: 'hace 35m' },
  { id: 'FL-0888', consumer: 'Sofía Torres',   status: 'cancelado',  driver: 'N/A',      total: 0,    time: 'hace 1h' },
];

const MOCK_DRIVERS = [
  { id: 1, name: 'José Méndez',  lat: 16.752, lng: -93.115, status: 'online', orders: 2, battery: 78, route: 'FL-0892' },
  { id: 2, name: 'Luis Pérez',   lat: 16.755, lng: -93.118, status: 'online', orders: 0, battery: 45, route: null },
  { id: 3, name: 'Karen López',  lat: 16.748, lng: -93.121, status: 'busy',   orders: 3, battery: 92, route: 'FL-0895' },
  { id: 4, name: 'Roberto Díaz', lat: 16.760, lng: -93.110, status: 'offline',orders: 0, battery: 12, route: null },
];

const STATUS_MAP = {
  en_camino:  { label: 'En camino',  cls: 'badge-blue'   },
  preparando: { label: 'Preparando', cls: 'badge-orange'  },
  entregado:  { label: 'Entregado',  cls: 'badge-green'   },
  cancelado:  { label: 'Cancelado',  cls: 'badge-red'     },
  pendiente:  { label: 'Pendiente',  cls: 'badge-gray'    },
};

const DRIVER_STATUS = {
  online:  { label: 'Disponible', dot: 'online'  },
  busy:    { label: 'En entrega', dot: 'busy'    },
  offline: { label: 'Inactivo',   dot: 'offline' },
};

// Weekly revenue sparkline data (simple bars)
const WEEKLY_DATA = [42, 58, 71, 63, 88, 95, 84];
const WEEK_DAYS   = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export default function AdminDashboard({ navigate }) {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const maxBar = Math.max(...WEEKLY_DATA);

  return (
    <div className="page-root">
      {/* Header */}
      <header className="page-header" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, var(--green), var(--orange))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '0.85rem', color: '#fff',
          }}>FL</div>
          <div>
            <div className="page-header-title">Panel Admin</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              {time.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge badge-green">🟢 Sistema OK</span>
          <button className="btn btn-ghost btn-sm" onClick={logout}>Salir</button>
        </div>
      </header>

      {/* Tab Nav */}
      <div style={{
        display: 'flex', gap: 0, borderBottom: '1px solid var(--glass-border)',
        background: 'rgba(10,15,10,0.6)', backdropFilter: 'blur(10px)',
        padding: '0 16px', overflowX: 'auto',
      }}>
        {[
          { id: 'overview', label: '📊 Resumen' },
          { id: 'orders',   label: '📦 Pedidos' },
          { id: 'drivers',  label: '🚴 Repartidores' },
          { id: 'dark-stores', label: '🏪 Dark Stores' },
          { id: 'finance',  label: '💰 Finanzas' },
        ].map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            style={{
              background: 'none', border: 'none', color: activeTab === t.id ? 'var(--orange-light)' : 'var(--text-muted)',
              padding: '12px 16px', cursor: 'pointer', fontSize: '0.83rem', fontWeight: 600,
              borderBottom: activeTab === t.id ? '2px solid var(--orange-light)' : '2px solid transparent',
              whiteSpace: 'nowrap', transition: 'color 0.2s',
            }}>{t.label}</button>
        ))}
      </div>

      <main className="page-content" style={{ padding: '16px' }}>

        {/* ── OVERVIEW TAB ── */}
        {activeTab === 'overview' && (
          <>
            {/* Metrics Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 16 }}>
              {[
                { key: 'totalRevenue',    label: 'Ingresos hoy',      icon: '💵' },
                { key: 'activeOrders',    label: 'Pedidos activos',   icon: '📦' },
                { key: 'deliveredToday',  label: 'Entregas hoy',      icon: '✅' },
                { key: 'avgDeliveryMin',  label: 'Tiempo prom.',      icon: '⏱️' },
              ].map(m => {
                const data = MOCK_METRICS[m.key];
                return (
                  <div key={m.key} className="metric-card anim-fade-up">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <span style={{ fontSize: '1.3rem' }}>{m.icon}</span>
                      <span className={`metric-change ${data.change >= 0 ? 'up' : 'down'}`}>
                        {data.change >= 0 ? '↑' : '↓'} {Math.abs(data.change)}{data.unit}
                      </span>
                    </div>
                    <div className="metric-value">
                      {data.isCurrency ? formatCurrency(data.value) : data.value}{data.unit === 'min' ? ' min' : ''}
                    </div>
                    <div className="metric-label">{m.label}</div>
                  </div>
                );
              })}
            </div>

            {/* Weekly Revenue Chart */}
            <div className="card anim-fade-up delay-2" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <div className="section-label">Esta semana</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                    Ingresos diarios
                  </div>
                </div>
                <span className="badge badge-green">↑ 12.4% vs semana ant.</span>
              </div>

              {/* Simple Bar Chart */}
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 100 }}>
                {WEEKLY_DATA.map((val, i) => (
                  <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <div style={{
                      width: '100%', borderRadius: 4,
                      height: `${(val / maxBar) * 80}px`,
                      background: i === WEEKLY_DATA.length - 1
                        ? 'linear-gradient(180deg, var(--orange), var(--orange-light))'
                        : 'linear-gradient(180deg, var(--green), var(--green-light))',
                      boxShadow: i === WEEKLY_DATA.length - 1 ? '0 0 10px var(--orange-glow)' : '0 0 6px var(--green-glow)',
                      transition: 'height 0.4s var(--ease-out)',
                    }}/>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{WEEK_DAYS[i]}</span>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Mín: {formatCurrency(42000)}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Máx: {formatCurrency(95000)}</span>
              </div>
            </div>

            {/* Live Drivers Status */}
            <div className="card anim-fade-up delay-3">
              <div style={{ marginBottom: 12 }}>
                <div className="section-label">En tiempo real</div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Repartidores activos
                </div>
              </div>
              {MOCK_DRIVERS.map(d => {
                const st = DRIVER_STATUS[d.status];
                return (
                  <div key={d.id} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '10px 0', borderBottom: '1px solid var(--glass-border)',
                  }}>
                    <div style={{ position: 'relative' }}>
                      <div style={{
                        width: 36, height: 36, borderRadius: 10, background: 'var(--glass-md)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem',
                      }}>🚴</div>
                      <span className={`status-dot ${d.status}`} style={{
                        position: 'absolute', top: -2, right: -2,
                      }}/>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>{d.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {st.label} · {d.orders} pedidos · 🔋{d.battery}%
                      </div>
                    </div>
                    {d.route && <span className="badge badge-blue">{d.route}</span>}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ── ORDERS TAB ── */}
        {activeTab === 'orders' && (
          <div className="anim-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div className="section-title" style={{ fontSize: '1.2rem' }}>Pedidos recientes</div>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/admin/orders')}>Ver todos</button>
            </div>
            {MOCK_RECENT_ORDERS.map(order => {
              const st = STATUS_MAP[order.status] || STATUS_MAP.pendiente;
              return (
                <div key={order.id} className="card" style={{ marginBottom: 10, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.9rem' }}>
                      {order.id}
                    </span>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    <span>👤 {order.consumer}</span>
                    <span>🚴 {order.driver}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: '0.82rem' }}>
                    <span style={{ color: 'var(--orange-light)', fontWeight: 700 }}>
                      {order.total > 0 ? formatCurrency(order.total) : '—'}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>⏱️ {order.time}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── DRIVERS TAB ── */}
        {activeTab === 'drivers' && (
          <div className="anim-fade-in">
            {/* Map placeholder */}
            <div className="map-container" style={{ height: 220, marginBottom: 16 }}>
              <div className="map-grid"/>
              <div style={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                justifyContent: 'center', flexDirection: 'column', gap: 8,
              }}>
                <div style={{ fontSize: '2rem' }}>🗺️</div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                  Mapa en tiempo real<br/>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Requiere API key de Mapbox/Google Maps</span>
                </p>
                {MOCK_DRIVERS.filter(d => d.status !== 'offline').map(d => (
                  <div key={d.id} style={{
                    position: 'absolute',
                    left: `${20 + d.id * 18}%`, top: `${25 + d.id * 12}%`,
                  }}>
                    <div style={{
                      background: d.status === 'online' ? 'var(--green)' : 'var(--warning)',
                      borderRadius: '50%', width: 28, height: 28,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.9rem', border: '2px solid #fff',
                      boxShadow: `0 0 10px ${d.status === 'online' ? 'var(--green-glow)' : 'var(--orange-glow)'}`,
                    }}>🚴</div>
                    <div style={{
                      background: 'rgba(0,0,0,0.8)', color: '#fff', fontSize: '0.6rem',
                      padding: '2px 6px', borderRadius: 4, whiteSpace: 'nowrap', marginTop: 2,
                    }}>{d.name.split(' ')[0]}</div>
                  </div>
                ))}
              </div>
            </div>

            {MOCK_DRIVERS.map(d => {
              const st = DRIVER_STATUS[d.status];
              return (
                <div key={d.id} className="card" style={{ marginBottom: 10, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ position: 'relative' }}>
                      <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--glass-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem' }}>🚴</div>
                      <span className={`status-dot ${d.status}`} style={{ position: 'absolute', bottom: 0, right: 0 }}/>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>{d.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', gap: 12 }}>
                        <span>{st.label}</span>
                        <span>📦 {d.orders} pedidos</span>
                        <span style={{ color: d.battery < 20 ? 'var(--danger)' : 'var(--text-muted)' }}>🔋{d.battery}%</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <button className="btn btn-ghost btn-sm">Ver ruta</button>
                      {d.status === 'online' && <button className="btn btn-secondary btn-sm">Asignar</button>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── FINANCE TAB ── */}
        {activeTab === 'finance' && (
          <div className="anim-fade-in">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 16 }}>
              {[
                { label: 'Ingresos totales', value: formatCurrency(84250), sub: 'Este mes', color: 'var(--green-light)' },
                { label: 'Comisiones',       value: formatCurrency(12637), sub: '15% promedio', color: 'var(--orange-light)' },
                { label: 'Pagos pendientes', value: formatCurrency(4320),  sub: '12 productores', color: 'var(--info)' },
                { label: 'Reembolsos',       value: formatCurrency(850),    sub: '3 pedidos', color: 'var(--danger)' },
              ].map(item => (
                <div key={item.label} className="card" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '1.5rem', fontFamily: 'var(--font-display)', fontWeight: 900, color: item.color }}>{item.value}</div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: 4 }}>{item.label}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>{item.sub}</div>
                </div>
              ))}
            </div>
            <div className="card">
              <div className="section-label" style={{ marginBottom: 8 }}>Comisiones pendientes por pagar</div>
              {[
                { producer: 'Rancho Verde', amount: 1240, products: 'Tomate, Pepino' },
                { producer: 'Granja Sol',   amount: 980,  products: 'Aguacate, Limón' },
                { producer: 'Hortaliza MX', amount: 760,  products: 'Espinaca, Brócoli' },
              ].map(p => (
                <div key={p.producer} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--glass-border)' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{p.producer}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{p.products}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--orange-light)' }}>{formatCurrency(p.amount)}</span>
                    <button className="btn btn-secondary btn-sm">Pagar</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── DARK STORES TAB ── */}
        {activeTab === 'dark-stores' && (
          <AdminDarkStores navigate={navigate} />
        )}

      </main>

      <BottomNav
        items={[
          { icon: '📊', label: 'Resumen',   path: '/admin' },
          { icon: '👥', label: 'Usuarios',  path: '/admin/users' },
          { icon: '📦', label: 'Pedidos',   path: '/admin/orders' },
          { icon: '⚙️',  label: 'Config',   path: '/admin/settings' },
        ]}
        navigate={navigate}
      />
    </div>
  );
}
