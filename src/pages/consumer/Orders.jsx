import React, { useState, useEffect } from 'react';
import BottomNav from '../../components/BottomNav.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { api } from '../../contexts/AuthContext.jsx';
import { formatCurrency, formatDate } from '../../utils/formatters.js';

export default function Orders({ navigate }) {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Cargar órdenes
  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setLoading(true);
        const data = await api.get('/orders');
        setOrders(data.orders || []);
      } catch (err) {
        setError(typeof err === 'object' ? err.message : 'Error al cargar órdenes');
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, []);

  const getStatusColor = (status) => {
    const colors = {
      pending: '#f59e0b',
      confirmed: '#3b82f6',
      shipped: '#8b5cf6',
      delivered: '#10b981',
      cancelled: '#ef4444',
    };
    return colors[status] || '#6b7280';
  };

  const getStatusLabel = (status) => {
    const labels = {
      pending: 'Pendiente',
      confirmed: 'Confirmado',
      shipped: 'Enviado',
      delivered: 'Entregado',
      cancelled: 'Cancelado',
    };
    return labels[status] || status;
  };

  if (selectedOrder) {
    return (
      <div className="page-root">
        <header className="page-header">
          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setSelectedOrder(null)}>←</button>
          <div className="page-header-title">Detalles de Pedido</div>
        </header>

        <main className="page-content" style={{ padding: 16 }}>
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: 12,
            padding: 16,
            marginBottom: 16,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ color: 'var(--text-primary)', margin: 0 }}>
                Pedido {selectedOrder.id.slice(-8)}
              </h3>
              <span style={{
                background: getStatusColor(selectedOrder.status),
                color: '#fff',
                padding: '4px 8px',
                borderRadius: 4,
                fontSize: '0.8rem',
                fontWeight: 600,
              }}>
                {getStatusLabel(selectedOrder.status)}
              </span>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              fontSize: '0.9rem',
              color: 'var(--text-secondary)',
              marginBottom: 12,
            }}>
              <div>
                <p style={{ margin: '0 0 4px 0' }}>Fecha:</p>
                <p style={{ color: 'var(--text-primary)', margin: 0 }}>
                  {formatDate(selectedOrder.createdAt)}
                </p>
              </div>
              <div>
                <p style={{ margin: '0 0 4px 0' }}>Entrega estimada:</p>
                <p style={{ color: 'var(--text-primary)', margin: 0 }}>
                  {formatDate(selectedOrder.estimatedDelivery)}
                </p>
              </div>
            </div>

            {/* Dark Store info */}
            {selectedOrder.darkStore && (
              <div style={{
                background: 'var(--green)',
                color: '#fff',
                borderRadius: 8,
                padding: 12,
                marginBottom: 12,
                fontSize: '0.9rem',
              }}>
                <p style={{ margin: '0 0 4px 0', fontWeight: 600 }}>📍 Enviado desde:</p>
                <p style={{ margin: '0 0 4px 0', fontWeight: 700 }}>{selectedOrder.darkStore.name}</p>
                <p style={{ margin: '0 0 4px 0', opacity: 0.9 }}>{selectedOrder.darkStore.address}</p>
                <p style={{ margin: 0, opacity: 0.9 }}>☎️ {selectedOrder.darkStore.phone}</p>
              </div>
            )}

            {/* Scheduled delivery info */}
            {selectedOrder.scheduledDelivery && (
              <div style={{
                background: 'var(--orange)',
                color: '#fff',
                borderRadius: 8,
                padding: 12,
                marginBottom: 12,
                fontSize: '0.9rem',
              }}>
                <p style={{ margin: '0 0 4px 0', fontWeight: 600 }}>⏰ Entrega programada para:</p>
                <p style={{ margin: 0, fontWeight: 700 }}>
                  {new Date(selectedOrder.scheduledDelivery).toLocaleDateString('es-MX')} a las{' '}
                  {new Date(selectedOrder.scheduledDelivery).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            )}

            {selectedOrder.sameDay && (
              <div style={{
                background: 'rgba(76, 175, 80, 0.1)',
                border: '1px solid var(--green)',
                color: 'var(--green)',
                borderRadius: 8,
                padding: 12,
                marginBottom: 12,
                fontSize: '0.9rem',
              }}>
                <p style={{ margin: 0, fontWeight: 600 }}>🚀 Entrega mismo día</p>
              </div>
            )}
          </div>

          <h4 style={{ color: 'var(--text-primary)', marginBottom: 12 }}>Productos</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
            {selectedOrder.items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  background: 'var(--bg-base)',
                  borderRadius: 8,
                  padding: 12,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div style={{ fontSize: '1.5rem' }}>{item.image}</div>
                  <div>
                    <p style={{ color: 'var(--text-primary)', margin: '0 0 4px 0', fontWeight: 500 }}>
                      {item.name}
                    </p>
                    <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.9rem' }}>
                      x{item.quantity} @ {formatCurrency(item.price)}
                    </p>
                  </div>
                </div>
                <p style={{ color: 'var(--green)', fontWeight: 600 }}>
                  {formatCurrency(item.price * item.quantity)}
                </p>
              </div>
            ))}
          </div>

          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: 8,
            padding: 16,
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              paddingBottom: 12,
              borderBottom: '1px solid var(--border-color)',
              marginBottom: 12,
            }}>
              <span style={{ color: 'var(--text-secondary)' }}>Subtotal:</span>
              <span style={{ color: 'var(--text-primary)' }}>
                {formatCurrency(selectedOrder.total)}
              </span>
            </div>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              paddingBottom: 12,
              borderBottom: '1px solid var(--border-color)',
              marginBottom: 12,
            }}>
              <span style={{ color: 'var(--text-secondary)' }}>Envío:</span>
              <span style={{ color: 'var(--text-primary)' }}>Gratis</span>
            </div>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
            }}>
              <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Total:</span>
              <span style={{
                color: 'var(--green)',
                fontSize: '1.2rem',
                fontWeight: 700,
              }}>
                {formatCurrency(selectedOrder.total)}
              </span>
            </div>
          </div>
        </main>

        <BottomNav items={[
          { icon: '🏠', label: 'Inicio', path: '/home' },
          { icon: '🌿', label: 'Productos', path: '/marketplace' },
          { icon: '📦', label: 'Pedidos', path: '/orders' },
          { icon: '👤', label: 'Perfil', path: '/profile' },
        ]} navigate={navigate} />
      </div>
    );
  }

  return (
    <div className="page-root">
      <header className="page-header">
        <button className="btn btn-ghost btn-sm btn-icon" onClick={() => navigate('/home')}>←</button>
        <div className="page-header-title">📦 Mis Pedidos</div>
      </header>

      <main className="page-content" style={{ padding: 16 }}>
        {error && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid #ef4444',
            borderRadius: 8,
            padding: 12,
            marginBottom: 16,
            color: '#fca5a5',
            fontSize: '0.9rem',
          }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <div style={{ fontSize: '3rem', marginBottom: 16 }}>⏳</div>
            <p style={{ color: 'var(--text-muted)' }}>Cargando pedidos...</p>
          </div>
        ) : orders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <div style={{ fontSize: '4rem', marginBottom: 16 }}>📦</div>
            <h3 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Sin pedidos</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
              Aún no has realizado ninguna compra
            </p>
            <button
              className="btn btn-primary"
              onClick={() => navigate('/marketplace')}
            >
              Ir al Marketplace
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {orders.map((order) => (
              <div
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 8,
                  padding: 12,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                className="hover:scale-105"
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'start',
                  marginBottom: 8,
                }}>
                  <div>
                    <h4 style={{
                      color: 'var(--text-primary)',
                      margin: '0 0 4px 0',
                      fontSize: '0.95rem',
                      fontWeight: 600,
                    }}>
                      Pedido {order.id.slice(-8)}
                    </h4>
                    <p style={{
                      color: 'var(--text-secondary)',
                      margin: 0,
                      fontSize: '0.85rem',
                    }}>
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <span style={{
                    background: getStatusColor(order.status),
                    color: '#fff',
                    padding: '4px 8px',
                    borderRadius: 4,
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}>
                    {getStatusLabel(order.status)}
                  </span>
                </div>

                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-color)',
                }}>
                  <p style={{
                    color: 'var(--text-secondary)',
                    margin: 0,
                    fontSize: '0.9rem',
                  }}>
                    {order.items.length} producto{order.items.length !== 1 ? 's' : ''}
                  </p>
                  <p style={{
                    color: 'var(--green)',
                    margin: 0,
                    fontWeight: 600,
                  }}>
                    {formatCurrency(order.total)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <BottomNav items={[
        { icon: '🏠', label: 'Inicio', path: '/home' },
        { icon: '🌿', label: 'Productos', path: '/marketplace' },
        { icon: '📦', label: 'Pedidos', path: '/orders' },
        { icon: '👤', label: 'Perfil', path: '/profile' },
      ]} navigate={navigate} />
    </div>
  );
}
