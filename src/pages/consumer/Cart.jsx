import React, { useState, useEffect } from 'react';
import BottomNav from '../../components/BottomNav.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { api } from '../../contexts/AuthContext.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function Cart({ navigate }) {
  const { user, logout } = useAuth();
  const [cartItems, setCartItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [showCheckoutOptions, setShowCheckoutOptions] = useState(false);
  const [deliveryOption, setDeliveryOption] = useState('same-day'); // 'same-day' o 'scheduled'
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [userLocation, setUserLocation] = useState(null);
  const [gettingLocation, setGettingLocation] = useState(false);

  // Cargar carrito
  useEffect(() => {
    const fetchCart = async () => {
      try {
        setLoading(true);
        const data = await api.get('/cart');
        setCartItems(data.items || []);
        setTotal(data.total || 0);
      } catch (err) {
        setError(typeof err === 'object' ? err.message : 'Error al cargar el carrito');
      } finally {
        setLoading(false);
      }
    };
    fetchCart();
  }, []);

  const handleQuantityChange = async (productId, newQuantity) => {
    if (newQuantity <= 0) {
      handleRemoveItem(productId);
      return;
    }

    try {
      const data = await api.patch(`/cart/items/${productId}`, { quantity: newQuantity });
      setCartItems(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(typeof err === 'object' ? err.message : 'Error al actualizar cantidad');
    }
  };

  const handleRemoveItem = async (productId) => {
    try {
      const data = await api.delete(`/cart/items/${productId}`);
      setCartItems(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(typeof err === 'object' ? err.message : 'Error al remover producto');
    }
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) {
      setError('El carrito está vacío');
      return;
    }

    try {
      setProcessing(true);
      setError(null);
      
      // Preparar datos de entrega
      let scheduledDelivery = null;
      if (deliveryOption === 'scheduled' && scheduledDate && scheduledTime) {
        scheduledDelivery = `${scheduledDate}T${scheduledTime}:00`;
      }

      const orderData = {
        items: cartItems,
        total,
        scheduledDelivery,
      };

      // Agregar ubicación si está disponible
      if (userLocation) {
        orderData.userLocation = userLocation;
      }

      const data = await api.post('/orders', orderData);
      setCartItems([]);
      setTotal(0);
      setShowCheckoutOptions(false);
      setError(null);
      // Navegar a órdenes después de 1 segundo
      setTimeout(() => navigate('/orders'), 1000);
    } catch (err) {
      setError(typeof err === 'object' ? err.message : 'Error al procesar compra');
    } finally {
      setProcessing(false);
    }
  };

  const handleGetLocation = () => {
    setGettingLocation(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          setGettingLocation(false);
        },
        () => {
          setError('No se pudo obtener tu ubicación. Intenta de nuevo.');
          setGettingLocation(false);
        }
      );
    } else {
      setError('Geolocalización no disponible en tu navegador');
      setGettingLocation(false);
    }
  };

  return (
    <div className="page-root">
      <header className="page-header">
        <button className="btn btn-ghost btn-sm btn-icon" onClick={() => navigate('/home')}>←</button>
        <div className="page-header-title">🛒 Carrito</div>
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
            <p style={{ color: 'var(--text-muted)' }}>Cargando carrito...</p>
          </div>
        ) : cartItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <div style={{ fontSize: '4rem', marginBottom: 16 }}>🛒</div>
            <h3 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Carrito vacío</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>Agrega productos desde el marketplace</p>
            <button
              className="btn btn-primary"
              onClick={() => navigate('/marketplace')}
            >
              Ir al Marketplace
            </button>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {cartItems.map((item) => (
                <div
                  key={item.id}
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    padding: 12,
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                  }}
                >
                  <div style={{
                    fontSize: '2rem',
                    minWidth: 48,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    {item.image}
                  </div>

                  <div style={{ flex: 1 }}>
                    <h4 style={{ color: 'var(--text-primary)', margin: '0 0 4px 0' }}>
                      {item.name}
                    </h4>
                    <p style={{ color: 'var(--green)', margin: '4px 0', fontSize: '0.95rem', fontWeight: 600 }}>
                      {formatCurrency(item.price)}
                    </p>
                  </div>

                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: 8,
                  }}>
                    <div style={{
                      display: 'flex',
                      gap: 4,
                      background: 'var(--bg-base)',
                      borderRadius: 6,
                      padding: '4px 8px',
                    }}>
                      <button
                        className="btn btn-ghost btn-xs btn-icon"
                        onClick={() => handleQuantityChange(item.id, item.quantity - 1)}
                        disabled={processing}
                      >
                        −
                      </button>
                      <span style={{
                        minWidth: 24,
                        textAlign: 'center',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem',
                      }}>
                        {item.quantity}
                      </span>
                      <button
                        className="btn btn-ghost btn-xs btn-icon"
                        onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                        disabled={processing}
                      >
                        +
                      </button>
                    </div>
                    <button
                      className="btn btn-ghost btn-xs"
                      onClick={() => handleRemoveItem(item.id)}
                      disabled={processing}
                      style={{ color: '#ef4444' }}
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Total y Checkout */}
            <div style={{
              position: 'fixed',
              bottom: 80,
              left: 0,
              right: 0,
              background: 'var(--bg-base)',
              borderTop: '1px solid var(--border-color)',
              padding: 16,
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 12,
                paddingBottom: 12,
                borderBottom: '1px solid var(--border-color)',
              }}>
                <span style={{ color: 'var(--text-secondary)' }}>Total:</span>
                <span style={{
                  color: 'var(--green)',
                  fontSize: '1.2rem',
                  fontWeight: 700,
                }}>
                  {formatCurrency(total)}
                </span>
              </div>
              <button
                className="btn btn-primary btn-block"
                onClick={() => setShowCheckoutOptions(true)}
                disabled={processing || cartItems.length === 0}
                style={{
                  opacity: processing ? 0.7 : 1,
                  pointerEvents: processing ? 'none' : 'auto',
                }}
              >
                📦 Proceder al Checkout
              </button>
            </div>
          </>
        )}
      </main>

      {/* Modal de opciones de entrega */}
      {showCheckoutOptions && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16,
        }}>
          <div style={{
            background: 'var(--bg-surface)',
            borderRadius: 12,
            padding: 24,
            maxWidth: 450,
            width: '100%',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 10px 40px rgba(0, 0, 0, 0.5)',
          }}>
            <h2 style={{
              color: 'var(--text-primary)',
              margin: '0 0 20px 0',
              fontSize: '1.3rem',
              fontWeight: 600,
            }}>
              📦 Opciones de Entrega
            </h2>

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

            {/* Ubicación */}
            <div style={{ marginBottom: 20 }}>
              <p style={{
                color: 'var(--text-secondary)',
                margin: '0 0 12px 0',
                fontSize: '0.95rem',
                fontWeight: 600,
              }}>
                📍 Tu Ubicación
              </p>
              {userLocation ? (
                <div style={{
                  background: 'var(--bg-base)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 8,
                  padding: 12,
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                }}>
                  Ubicación capturada ✅
                  <br />
                  <small style={{ color: 'var(--text-secondary)' }}>
                    Lat: {userLocation.lat.toFixed(4)}, Lng: {userLocation.lng.toFixed(4)}
                  </small>
                </div>
              ) : (
                <button
                  className="btn btn-primary btn-block"
                  onClick={handleGetLocation}
                  disabled={gettingLocation}
                  style={{ marginBottom: 0 }}
                >
                  {gettingLocation ? '⏳ Obteniendo...' : '📍 Permitir acceso a ubicación'}
                </button>
              )}
            </div>

            {/* Opción de entrega */}
            <div style={{ marginBottom: 20 }}>
              <p style={{
                color: 'var(--text-secondary)',
                margin: '0 0 12px 0',
                fontSize: '0.95rem',
                fontWeight: 600,
              }}>
                ⏰ Tipo de Entrega
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  background: deliveryOption === 'same-day' ? 'var(--green)' : 'var(--bg-base)',
                  borderRadius: 8,
                  cursor: 'pointer',
                  color: deliveryOption === 'same-day' ? '#fff' : 'var(--text-primary)',
                  transition: 'all 0.2s',
                }}>
                  <input
                    type="radio"
                    name="delivery"
                    value="same-day"
                    checked={deliveryOption === 'same-day'}
                    onChange={(e) => setDeliveryOption(e.target.value)}
                    style={{ cursor: 'pointer' }}
                  />
                  <div>
                    <strong>🚀 Entrega Hoy</strong>
                    <div style={{ fontSize: '0.8rem', opacity: 0.8 }}>
                      Si pides antes de las 2 PM, hoy mismo. Sino, mañana.
                    </div>
                  </div>
                </label>

                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  background: deliveryOption === 'scheduled' ? 'var(--orange)' : 'var(--bg-base)',
                  borderRadius: 8,
                  cursor: 'pointer',
                  color: deliveryOption === 'scheduled' ? '#fff' : 'var(--text-primary)',
                  transition: 'all 0.2s',
                }}>
                  <input
                    type="radio"
                    name="delivery"
                    value="scheduled"
                    checked={deliveryOption === 'scheduled'}
                    onChange={(e) => setDeliveryOption(e.target.value)}
                    style={{ cursor: 'pointer' }}
                  />
                  <strong>📅 Programar para después</strong>
                </label>
              </div>

              {/* Fecha y hora si es scheduled */}
              {deliveryOption === 'scheduled' && (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    style={{
                      padding: '10px 12px',
                      background: 'var(--bg-base)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 6,
                      color: 'var(--text-primary)',
                    }}
                  />
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    style={{
                      padding: '10px 12px',
                      background: 'var(--bg-base)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 6,
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Botones de acción */}
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-secondary btn-block"
                onClick={() => setShowCheckoutOptions(false)}
                disabled={processing}
              >
                Cancelar
              </button>
              <button
                className="btn btn-primary btn-block"
                onClick={handleCheckout}
                disabled={processing || (deliveryOption === 'scheduled' && (!scheduledDate || !scheduledTime))}
              >
                {processing ? '⏳ Procesando...' : '🛒 Confirmar Compra'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav items={[
        { icon: '🏠', label: 'Inicio', path: '/home' },
        { icon: '🌿', label: 'Productos', path: '/marketplace' },
        { icon: '🛒', label: 'Carrito', path: '/cart' },
        { icon: '👤', label: 'Perfil', path: '/profile' },
      ]} navigate={navigate} />
    </div>
  );
}
