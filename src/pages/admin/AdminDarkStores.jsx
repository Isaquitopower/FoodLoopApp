import React, { useState, useEffect } from 'react';
import { api } from '../../contexts/AuthContext.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function AdminDarkStores({ navigate }) {
  const [darkStores, setDarkStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedStore, setSelectedStore] = useState(null);
  const [expandedStore, setExpandedStore] = useState(null);

  // Productos disponibles
  const PRODUCTS = [
    { id: 1, name: 'Jitomate Saladet', price: 35 },
    { id: 2, name: 'Lechuga Fresca', price: 20 },
    { id: 3, name: 'Zanahoria', price: 25 },
    { id: 4, name: 'Cebolla Blanca', price: 30 },
    { id: 5, name: 'Papaya', price: 40 },
    { id: 6, name: 'Manzana Roja', price: 50 },
    { id: 7, name: 'Plátano Chiapas', price: 25 },
    { id: 8, name: 'Aguacate Hass', price: 80 },
  ];

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    phone: '',
    lat: '',
    lng: '',
    inventory: {},
  });

  // Cargar dark stores
  useEffect(() => {
    const fetchDarkStores = async () => {
      try {
        setLoading(true);
        // Simulamos datos, en producción vendría de la API
        const mockStores = [
          {
            id: 'store-1',
            name: 'Dark Store Centro',
            address: 'San José Centro',
            phone: '+506 2222-1234',
            lat: 9.9281,
            lng: -84.0907,
            inventory: {
              1: 25, 2: 30, 3: 40, 4: 20, 5: 15, 6: 18, 7: 50, 8: 12,
            },
          },
          {
            id: 'store-2',
            name: 'Dark Store Escazú',
            address: 'Escazú, San José',
            phone: '+506 2288-5678',
            lat: 9.9281,
            lng: -84.1178,
            inventory: {
              1: 35, 2: 25, 3: 30, 4: 28, 5: 20, 6: 22, 7: 45, 8: 15,
            },
          },
        ];
        setDarkStores(mockStores);
      } catch (err) {
        setError('Error al cargar dark stores');
      } finally {
        setLoading(false);
      }
    };
    fetchDarkStores();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleInventoryChange = (productId, quantity) => {
    setFormData(prev => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        [productId]: parseInt(quantity) || 0,
      },
    }));
  };

  const handleSaveStore = async () => {
    if (!formData.name || !formData.address || !formData.phone || !formData.lat || !formData.lng) {
      setError('Todos los campos son requeridos');
      return;
    }

    try {
      setError(null);
      
      if (selectedStore) {
        // Actualizar
        const updated = darkStores.map(store =>
          store.id === selectedStore.id ? { ...selectedStore, ...formData } : store
        );
        setDarkStores(updated);
      } else {
        // Crear
        const newStore = {
          id: `store-${Date.now()}`,
          ...formData,
        };
        setDarkStores([...darkStores, newStore]);
      }

      setSuccess(selectedStore ? 'Dark store actualizada' : 'Dark store creada exitosamente');
      setTimeout(() => setSuccess(null), 3000);
      setShowForm(false);
      resetForm();
    } catch (err) {
      setError('Error al guardar dark store');
    }
  };

  const handleDeleteStore = (storeId) => {
    if (window.confirm('¿Estás seguro que deseas eliminar este dark store?')) {
      setDarkStores(darkStores.filter(store => store.id !== storeId));
      setSuccess('Dark store eliminada');
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const handleEditStore = (store) => {
    setSelectedStore(store);
    setFormData({
      name: store.name,
      address: store.address,
      phone: store.phone,
      lat: store.lat.toString(),
      lng: store.lng.toString(),
      inventory: store.inventory || {},
    });
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      address: '',
      phone: '',
      lat: '',
      lng: '',
      inventory: {},
    });
    setSelectedStore(null);
  };

  const getTotalStock = (inventory) => {
    return Object.values(inventory).reduce((sum, qty) => sum + qty, 0);
  };

  if (loading) {
    return (
      <div className="page-root">
        <main className="page-content" style={{ padding: 16, textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: 16, marginTop: 32 }}>⏳</div>
          <p style={{ color: 'var(--text-muted)' }}>Cargando dark stores...</p>
        </main>
      </div>
    );
  }

  return (
    <div className="page-root">
      <header className="page-header">
        <button className="btn btn-ghost btn-sm btn-icon" onClick={() => navigate('/admin')}>←</button>
        <div className="page-header-title">🏪 Dark Stores</div>
      </header>

      <main className="page-content" style={{ padding: 16, paddingBottom: 120 }}>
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

        {success && (
          <div style={{
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid #10b981',
            borderRadius: 8,
            padding: 12,
            marginBottom: 16,
            color: '#6ee7b7',
            fontSize: '0.9rem',
          }}>
            {success}
          </div>
        )}

        {!showForm ? (
          <>
            <button
              className="btn btn-primary"
              onClick={() => { resetForm(); setShowForm(true); }}
              style={{ width: '100%', marginBottom: 16 }}
            >
              ➕ Crear nuevo dark store
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {darkStores.map(store => (
                <div
                  key={store.id}
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    overflow: 'hidden',
                  }}
                >
                  {/* Store header */}
                  <div
                    style={{
                      padding: 16,
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                    onClick={() => setExpandedStore(expandedStore === store.id ? null : store.id)}
                  >
                    <div style={{ flex: 1 }}>
                      <h4 style={{ margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
                        {store.name}
                      </h4>
                      <p style={{ margin: '0 0 4px 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                        📍 {store.address}
                      </p>
                      <p style={{ margin: '0 0 4px 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                        📦 Stock total: {getTotalStock(store.inventory || {})} unidades
                      </p>
                      <p style={{ margin: 0, color: 'var(--green)', fontSize: '0.85rem', fontWeight: 500 }}>
                        ☎️ {store.phone}
                      </p>
                    </div>
                    <div style={{ fontSize: '1.5rem' }}>
                      {expandedStore === store.id ? '▼' : '▶'}
                    </div>
                  </div>

                  {/* Store details when expanded */}
                  {expandedStore === store.id && (
                    <div style={{
                      borderTop: '1px solid var(--border-color)',
                      padding: 16,
                      background: 'var(--bg-base)',
                    }}>
                      <div style={{ marginBottom: 16 }}>
                        <h5 style={{ color: 'var(--text-primary)', marginBottom: 12 }}>
                          Inventario por producto:
                        </h5>
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: 12,
                        }}>
                          {PRODUCTS.map(product => (
                            <div
                              key={product.id}
                              style={{
                                background: 'var(--bg-surface)',
                                padding: 12,
                                borderRadius: 6,
                                border: '1px solid var(--border-color)',
                              }}
                            >
                              <p style={{ margin: '0 0 4px 0', color: 'var(--text-primary)', fontWeight: 500 }}>
                                {product.name}
                              </p>
                              <p style={{ margin: '0 0 8px 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                {formatCurrency(product.price)}
                              </p>
                              <p style={{
                                margin: 0,
                                color: (store.inventory?.[product.id] || 0) > 10 ? 'var(--green)' :
                                       (store.inventory?.[product.id] || 0) > 0 ? 'var(--orange)' : '#ef4444',
                                fontWeight: 700,
                                fontSize: '1rem',
                              }}>
                                {store.inventory?.[product.id] || 0} unidades
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className="btn btn-secondary"
                          onClick={() => handleEditStore(store)}
                          style={{ flex: 1 }}
                        >
                          ✏️ Editar
                        </button>
                        <button
                          className="btn"
                          onClick={() => handleDeleteStore(store.id)}
                          style={{
                            flex: 1,
                            background: 'rgba(239, 68, 68, 0.1)',
                            color: '#ef4444',
                            border: '1px solid #ef4444',
                          }}
                        >
                          🗑️ Eliminar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: 8,
            padding: 16,
          }}>
            <h3 style={{ margin: '0 0 16px 0', color: 'var(--text-primary)' }}>
              {selectedStore ? '✏️ Editar Dark Store' : '➕ Crear Dark Store'}
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
              <input
                type="text"
                name="name"
                placeholder="Nombre del dark store"
                value={formData.name}
                onChange={handleInputChange}
                style={{
                  background: 'var(--bg-base)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 6,
                  padding: '10px 12px',
                  color: 'var(--text-primary)',
                  fontSize: '0.95rem',
                }}
              />
              <input
                type="text"
                name="address"
                placeholder="Dirección"
                value={formData.address}
                onChange={handleInputChange}
                style={{
                  background: 'var(--bg-base)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 6,
                  padding: '10px 12px',
                  color: 'var(--text-primary)',
                  fontSize: '0.95rem',
                }}
              />
              <input
                type="tel"
                name="phone"
                placeholder="Teléfono"
                value={formData.phone}
                onChange={handleInputChange}
                style={{
                  background: 'var(--bg-base)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 6,
                  padding: '10px 12px',
                  color: 'var(--text-primary)',
                  fontSize: '0.95rem',
                }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  type="number"
                  name="lat"
                  placeholder="Latitud"
                  step="0.0001"
                  value={formData.lat}
                  onChange={handleInputChange}
                  style={{
                    background: 'var(--bg-base)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 6,
                    padding: '10px 12px',
                    color: 'var(--text-primary)',
                    fontSize: '0.95rem',
                  }}
                />
                <input
                  type="number"
                  name="lng"
                  placeholder="Longitud"
                  step="0.0001"
                  value={formData.lng}
                  onChange={handleInputChange}
                  style={{
                    background: 'var(--bg-base)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 6,
                    padding: '10px 12px',
                    color: 'var(--text-primary)',
                    fontSize: '0.95rem',
                  }}
                />
              </div>

              {/* Inventario */}
              <div style={{ marginTop: 16 }}>
                <h4 style={{ marginBottom: 12, color: 'var(--text-primary)' }}>
                  Stock inicial:
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                }}>
                  {PRODUCTS.map(product => (
                    <div key={product.id} style={{ display: 'flex', flexDirection: 'column' }}>
                      <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                        {product.name}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.inventory[product.id] || 0}
                        onChange={(e) => handleInventoryChange(product.id, e.target.value)}
                        style={{
                          background: 'var(--bg-base)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 4,
                          padding: '6px 8px',
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem',
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-primary"
                onClick={handleSaveStore}
                style={{ flex: 1 }}
              >
                💾 Guardar
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => { setShowForm(false); resetForm(); }}
                style={{ flex: 1 }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
