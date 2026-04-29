/**
 * Food Loop PWA — Driver Dashboard
 * Panel del repartidor: pedidos asignados, rutas optimizadas, estado
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import BottomNav from '../../components/BottomNav.jsx';
import { assignDriversToOrders, nearestNeighborTSP } from '../../utils/routeOptimization.js';
import { formatCurrency } from '../../utils/formatters.js';

const MOCK_ASSIGNED_ORDERS = [
  {
    id: 'FL-0892', consumer: 'María López', address: 'Av. Central 45, Col. Centro',
    lat: 16.758, lng: -93.112, items: ['Tomate 2kg', 'Pepino 1kg'],
    total: 95, status: 'en_camino', distance: '1.2 km', eta: '8 min',
  },
  {
    id: 'FL-0893', consumer: 'Carlos Rivera', address: 'Calle 5 #23, Fracc. Sur',
    lat: 16.751, lng: -93.119, items: ['Aguacate 1kg', 'Manzana 1kg'],
    total: 130, status: 'pendiente', distance: '2.4 km', eta: '14 min',
  },
];

const MOCK_ROUTE = {
  stops: [
    { id: 'start',   label: 'Dark Store Tuxtla', type: 'store', completed: true },
    { id: 'FL-0892', label: 'María López',        type: 'delivery', completed: false },
    { id: 'FL-0893', label: 'Carlos Rivera',      type: 'delivery', completed: false },
  ],
  totalDistanceKm: 3.6,
  estimatedMinutes: 22,
};

const STATUS_MAP = {
  en_camino:  { label: 'En camino',  cls: 'badge-blue'   },
  pendiente:  { label: 'Pendiente',  cls: 'badge-gray'   },
  entregado:  { label: 'Entregado',  cls: 'badge-green'  },
  recogido:   { label: 'Recogido',   cls: 'badge-orange' },
};

export default function DriverDashboard({ navigate }) {
  const { user, logout } = useAuth();
  const [available, setAvailable] = useState(true);
  const [orders, setOrders]       = useState(MOCK_ASSIGNED_ORDERS);
  const [activeTab, setActiveTab] = useState('orders');
  const [earnings] = useState({ today: 185, week: 1240, pending: 320 });

  const toggleAvailability = () => setAvailable(a => !a);

  const confirmDelivery = (orderId) => {
    setOrders(prev => prev.map(o =>
      o.id === orderId ? { ...o, status: 'entregado' } : o
    ));
  };

  const pendingOrders    = orders.filter(o => o.status !== 'entregado');
  const completedOrders  = orders.filter(o => o.status === 'entregado');

  return (
    <div className="page-root">
      {/* Header */}
      <header className="page-header" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10,
            background: available ? 'var(--green-glass)' : 'rgba(244,67,54,0.15)',
            border: `1px solid ${available ? 'rgba(76,175,80,0.3)' : 'rgba(244,67,54,0.3)'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem',
          }}>🚴</div>
          <div>
            <div className="page-header-title">{user?.name || 'Repartidor'}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem' }}>
              <span className={`status-dot ${available ? 'online' : 'offline'}`}/>
              <span style={{ color: 'var(--text-muted)' }}>{available ? 'Disponible' : 'Inactivo'}</span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={toggleAvailability} className={`btn btn-sm ${available ? 'btn-secondary' : 'btn-ghost'}`}>
            {available ? '✅ Activo' : '⏸ Pausado'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={logout}>Salir</button>
        </div>
      </header>

      {/* Tabs */}
      <div style={{
        display: 'flex', borderBottom: '1px solid var(--glass-border)',
        background: 'rgba(10,15,10,0.6)', backdropFilter: 'blur(10px)',
      }}>
        {[
          { id: 'orders', label: `📦 Pedidos (${pendingOrders.length})` },
          { id: 'route',  label: '🗺️ Ruta' },
          { id: 'stats',  label: '💰 Ganancias' },
        ].map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            style={{
              flex: 1, background: 'none', border: 'none',
              color: activeTab === t.id ? 'var(--orange-light)' : 'var(--text-muted)',
              padding: '12px 8px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600,
              borderBottom: activeTab === t.id ? '2px solid var(--orange-light)' : '2px solid transparent',
              transition: 'color 0.2s',
            }}>{t.label}</button>
        ))}
      </div>

      <main className="page-content" style={{ padding: '16px' }}>

        {/* ── ORDERS TAB ── */}
        {activeTab === 'orders' && (
          <div className="anim-fade-in">
            {pendingOrders.length === 0 && !available && (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: '3rem', marginBottom: 12 }}>⏸️</div>
                <p style={{ fontWeight: 600 }}>Estás en pausa</p>
                <p style={{ fontSize: '0.85rem', marginTop: 6 }}>Activa tu disponibilidad para recibir pedidos</p>
                <button className="btn btn-secondary" style={{ marginTop: 16 }} onClick={toggleAvailability}>
                  Activarme
                </button>
              </div>
            )}

            {pendingOrders.length === 0 && available && (
              <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                <div style={{ fontSize: '3rem', marginBottom: 12 }}>🎉</div>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>¡Todo entregado!</p>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 6 }}>
                  Esperando nuevos pedidos...
                </p>
                <div style={{ marginTop: 16, animation: 'pulse-glow-green 2s infinite', borderRadius: 'var(--radius-md)' }}>
                  <div className="badge badge-green" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
                    ⏳ En cola de asignación
                  </div>
                </div>
              </div>
            )}

            {pendingOrders.map((order, i) => {
              const st = STATUS_MAP[order.status];
              return (
                <div key={order.id} className={`card anim-fade-up delay-${i + 1}`} style={{ marginBottom: 12, position: 'relative', overflow: 'hidden' }}>
                  {order.status === 'en_camino' && (
                    <div style={{
                      position: 'absolute', top: 0, left: 0, right: 0, height: 2,
                      background: 'linear-gradient(90deg, var(--green), var(--orange))',
                      animation: 'pulse-glow-green 2s infinite',
                    }}/>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>
                        {order.id}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        👤 {order.consumer}
                      </div>
                    </div>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </div>

                  <div style={{ background: 'var(--glass)', borderRadius: 'var(--radius-sm)', padding: '10px 12px', marginBottom: 12 }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>📍 Dirección</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>{order.address}</div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {order.items.map(item => (
                      <span key={item} className="badge badge-gray">{item}</span>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 16, marginBottom: 14, fontSize: '0.82rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ color: 'var(--text-muted)' }}>📏</span>
                      <span style={{ fontWeight: 600 }}>{order.distance}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ color: 'var(--text-muted)' }}>⏱️</span>
                      <span style={{ fontWeight: 600 }}>{order.eta}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ color: 'var(--text-muted)' }}>💵</span>
                      <span style={{ fontWeight: 700, color: 'var(--orange-light)' }}>{formatCurrency(order.total)}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${order.lat},${order.lng}`}
                      target="_blank" rel="noopener noreferrer"
                      className="btn btn-ghost btn-sm" style={{ flex: 1 }}>
                      🗺️ Navegar
                    </a>
                    {order.status !== 'entregado' && (
                      <button className="btn btn-secondary btn-sm" style={{ flex: 1 }}
                        onClick={() => confirmDelivery(order.id)}>
                        ✅ Confirmar entrega
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {completedOrders.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div className="section-label" style={{ marginBottom: 8 }}>Completados hoy</div>
                {completedOrders.map(order => (
                  <div key={order.id} className="card" style={{
                    padding: '12px 14px', marginBottom: 8,
                    opacity: 0.6, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}>
                    <div>
                      <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{order.id}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginLeft: 8 }}>{order.consumer}</span>
                    </div>
                    <span className="badge badge-green">✅ Entregado</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── ROUTE TAB ── */}
        {activeTab === 'route' && (
          <div className="anim-fade-in">
            {/* Route Summary */}
            <div className="card" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div className="section-label" style={{ margin: 0 }}>Ruta optimizada</div>
                <span className="badge badge-green">🤖 A*</span>
              </div>
              <div style={{ display: 'flex', gap: 16 }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.4rem', color: 'var(--orange-light)' }}>
                    {MOCK_ROUTE.totalDistanceKm} km
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Distancia total</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.4rem', color: 'var(--green-light)' }}>
                    {MOCK_ROUTE.estimatedMinutes} min
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Tiempo estimado</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.4rem', color: 'var(--text-primary)' }}>
                    {MOCK_ROUTE.stops.length - 1}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Paradas</div>
                </div>
              </div>
            </div>

            {/* Map Placeholder */}
            <div className="map-container" style={{ height: 200, marginBottom: 16 }}>
              <div className="map-grid"/>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: '2rem' }}>🗺️</div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                  Mapa interactivo<br/>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Integrar Mapbox / Google Maps</span>
                </p>
                {/* Fake route dots */}
                {[{ l: '20%', t: '30%', label: 'Dark Store', color: 'var(--orange)' },
                  { l: '50%', t: '55%', label: 'Parada 1', color: 'var(--green)' },
                  { l: '75%', t: '40%', label: 'Parada 2', color: 'var(--green)' }].map((dot, i) => (
                  <div key={i} style={{ position: 'absolute', left: dot.l, top: dot.t }}>
                    <div style={{
                      width: 12, height: 12, borderRadius: '50%', background: dot.color,
                      boxShadow: `0 0 8px ${dot.color}`, border: '2px solid #fff',
                    }}/>
                  </div>
                ))}
              </div>
            </div>

            {/* Stop list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {MOCK_ROUTE.stops.map((stop, i) => (
                <div key={stop.id} style={{ display: 'flex', gap: 12 }}>
                  {/* Timeline */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 24 }}>
                    <div style={{
                      width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
                      background: stop.completed ? 'var(--green)' : stop.type === 'store' ? 'var(--orange)' : 'var(--glass-md)',
                      border: `2px solid ${stop.completed ? 'var(--green)' : 'var(--glass-border)'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.65rem', color: '#fff', fontWeight: 700,
                      boxShadow: stop.completed ? '0 0 8px var(--green-glow)' : 'none',
                    }}>
                      {stop.completed ? '✓' : i + 1}
                    </div>
                    {i < MOCK_ROUTE.stops.length - 1 && (
                      <div style={{ width: 2, flex: 1, minHeight: 24, background: stop.completed ? 'var(--green)' : 'var(--glass-border)', margin: '2px 0' }}/>
                    )}
                  </div>
                  {/* Content */}
                  <div style={{ flex: 1, paddingBottom: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.88rem', fontWeight: 600, color: stop.completed ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                        {stop.type === 'store' ? '🏪' : '📦'} {stop.label}
                      </span>
                      {stop.completed && <span className="badge badge-green" style={{ fontSize: '0.62rem' }}>✓</span>}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {stop.type === 'store' ? 'Recoger pedidos' : `Entregar ${stop.id}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── STATS TAB ── */}
        {activeTab === 'stats' && (
          <div className="anim-fade-in">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 16 }}>
              {[
                { label: 'Hoy',         value: formatCurrency(earnings.today),   icon: '📅', color: 'var(--green-light)' },
                { label: 'Esta semana', value: formatCurrency(earnings.week),    icon: '📊', color: 'var(--orange-light)' },
                { label: 'Pendiente',   value: formatCurrency(earnings.pending), icon: '⏳', color: 'var(--info)' },
                { label: 'Entregas',    value: `${completedOrders.length + 8}`, icon: '✅', color: 'var(--success)' },
              ].map(s => (
                <div key={s.label} className="card" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '1.4rem', marginBottom: 4 }}>{s.icon}</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.4rem', color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{s.label}</div>
                </div>
              ))}
            </div>
            <div className="card">
              <div className="section-label" style={{ marginBottom: 8 }}>Últimos pagos</div>
              {[
                { date: 'Hoy 14:30',     amount: 185,  status: 'pagado' },
                { date: 'Ayer 18:00',    amount: 210,  status: 'pagado' },
                { date: '11 ago 16:45',  amount: 175,  status: 'pagado' },
              ].map((p, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--glass-border)' }}>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{p.date}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--green-light)' }}>+{formatCurrency(p.amount)}</span>
                    <span className="badge badge-green">{p.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </main>

      <BottomNav
        items={[
          { icon: '🏠', label: 'Inicio',  path: '/driver' },
          { icon: '📦', label: 'Pedidos', path: '/driver' },
          { icon: '🗺️', label: 'Ruta',    path: '/driver/route' },
          { icon: '👤', label: 'Perfil',  path: '/driver/profile' },
        ]}
        navigate={navigate}
      />
    </div>
  );
}
