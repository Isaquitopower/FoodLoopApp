/**
 * Food Loop PWA — Marketplace (Consumer)
 * Catálogo de productos con integración a carrito del backend
 */

import React, { useState, useMemo, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { api } from '../../contexts/AuthContext.jsx';
import BottomNav from '../../components/BottomNav.jsx';
import { formatCurrency } from '../../utils/formatters.js';

// ── Productos locales (no dependen del backend para iniciar) ────
const LOCAL_PRODUCTS = [
  { id: 'product-1', name: 'Jitomate Saladet', price: 35, image: '🍅' },
  { id: 'product-2', name: 'Lechuga Fresca', price: 20, image: '🥬' },
  { id: 'product-3', name: 'Zanahoria', price: 25, image: '🥕' },
  { id: 'product-4', name: 'Cebolla Blanca', price: 30, image: '🧅' },
  { id: 'product-5', name: 'Papaya', price: 40, image: '🍈' },
  { id: 'product-6', name: 'Manzana Roja', price: 50, image: '🍎' },
  { id: 'product-7', name: 'Plátano Chiapas', price: 25, image: '🍌' },
  { id: 'product-8', name: 'Aguacate Hass', price: 80, image: '🥑' },
];

const SORT_OPTIONS = [
  { value: 'name',   label: '📝 Nombre' },
  { value: 'price_asc',   label: '💰 Precio: menor' },
  { value: 'price_desc',  label: '💰 Precio: mayor' },
];

export default function Marketplace({ navigate }) {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [cartCount, setCartCount] = useState(0);
  const [error, setError] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [loading, setLoading] = useState(true);

  // Cargar productos del API
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        const data = await api.get('/products');
        setProducts(data.products || []);
      } catch (err) {
        console.error('Error cargando productos:', err);
        // Fallback a LOCAL_PRODUCTS si falla
        setProducts(LOCAL_PRODUCTS.map((p, i) => ({
          ...p,
          stock: [50, 40, 30, 60, 25, 35, 45, 20][i] // Stock por defecto si falla
        })));
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  // Cargar carrito para mostrar cantidad inicial
  useEffect(() => {
    const fetchCart = async () => {
      try {
        const data = await api.get('/cart');
        setCartCount(data.itemCount || 0);
      } catch {}
    };
    fetchCart();
  }, []);

  // ── Filter + Sort ──────────────────────────────────────
  const filtered = useMemo(() => {
    let result = products.filter(p => {
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    switch (sortBy) {
      case 'price_asc':   return result.sort((a, b) => a.price - b.price);
      case 'price_desc':  return result.sort((a, b) => b.price - a.price);
      default:            return result.sort((a, b) => a.name.localeCompare(b.name));
    }
  }, [search, sortBy, products]);

  const handleAddToCart = async () => {
    if (!selectedProduct || selectedQuantity <= 0) return;

    try {
      setAddingToCart(true);
      setError(null);
      const data = await api.post('/cart/items', {
        productId: selectedProduct.id,
        quantity: selectedQuantity,
      });
      
      console.log('Respuesta de agregar al carrito:', data);
      setCartCount(data.itemCount || (data.items || []).length);
      
      // Cerrar modal
      setSelectedProduct(null);
      setSelectedQuantity(1);
    } catch (err) {
      setError(typeof err === 'object' ? err.message : 'Error al agregar al carrito');
    } finally {
      setAddingToCart(false);
    }
  };

  return (
    <div className="page-root">
      {/* Header */}
      <header className="page-header" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="page-header-title">🌿 Marketplace</div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/cart')}
            style={{ position: 'relative' }}>
            🛒 Carrito
            {cartCount > 0 && (
              <span style={{
                position: 'absolute', top: -4, right: -4, background: 'var(--orange)',
                color: '#fff', borderRadius: '50%', width: 18, height: 18,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.65rem', fontWeight: 700,
              }}>{cartCount}</span>
            )}
          </button>
        </div>
        {/* Search bar */}
        <div style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: '0.9rem' }}>🔍</span>
          <input
            type="search" className="input" placeholder="Buscar productos..."
            value={search} onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: 36, paddingRight: 12 }}
          />
        </div>
      </header>

      <main className="page-content" style={{ padding: '12px 16px', paddingBottom: 100 }}>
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
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '3rem', marginBottom: 12 }}>⏳</div>
            <p style={{ fontWeight: 600 }}>Cargando productos...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '3rem', marginBottom: 12 }}>🔍</div>
            <p style={{ fontWeight: 600 }}>Sin resultados</p>
            <p style={{ fontSize: '0.85rem', marginTop: 4 }}>Prueba con otra búsqueda</p>
          </div>
        ) : (
          <>
            {/* Filters row */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
              <select className="select" value={sortBy} onChange={e => setSortBy(e.target.value)}
                style={{ flex: 1, fontSize: '0.82rem', padding: '6px 10px', minHeight: 36 }}>
                {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {filtered.map((p, i) => (
                <div key={p.id} className={`card anim-fade-up delay-${(i % 5) + 1}`}
                  style={{ padding: 12, cursor: 'pointer', transition: 'all 0.2s', opacity: (p.stock || 0) <= 0 ? 0.5 : 1 }} 
                  onClick={() => {
                    if ((p.stock || 0) > 0) {
                      setSelectedProduct(p);
                      setSelectedQuantity(1);
                    }
                  }}>
                  <div style={{ fontSize: '2.5rem', textAlign: 'center', marginBottom: 8 }}>{p.image}</div>

                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 2 }}>
                    {p.name}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.1rem', color: 'var(--green)' }}>
                      {formatCurrency(p.price)}
                    </div>
                  </div>

                  {/* Stock indicator */}
                  <div style={{
                    marginBottom: 8,
                    padding: '6px 8px',
                    background: (p.stock || 0) > 10 ? 'var(--green)' : (p.stock || 0) > 0 ? 'var(--orange)' : '#ef4444',
                    borderRadius: 4,
                    textAlign: 'center',
                    color: '#fff',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                  }}>
                    {(p.stock || 0) > 0 ? `${p.stock} disponibles` : '❌ Sin stock'}
                  </div>

                  <button
                    className="btn btn-primary btn-sm btn-block"
                    onClick={(e) => {
                      e.stopPropagation();
                      if ((p.stock || 0) > 0) {
                        setSelectedProduct(p);
                        setSelectedQuantity(1);
                      }
                    }}
                    disabled={(p.stock || 0) <= 0}
                    style={{ width: '100%', opacity: (p.stock || 0) <= 0 ? 0.5 : 1 }}
                  >
                    {(p.stock || 0) > 0 ? '+ Agregar' : 'Sin stock'}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      {/* Modal de cantidad */}
      {selectedProduct && (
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
        }}>
          <div style={{
            background: 'var(--bg-surface)',
            borderRadius: 12,
            padding: 24,
            maxWidth: 400,
            width: '90%',
            boxShadow: '0 10px 40px rgba(0, 0, 0, 0.5)',
          }}>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{ fontSize: '4rem', marginBottom: 16 }}>{selectedProduct.image}</div>
              <h2 style={{
                color: 'var(--text-primary)',
                margin: '0 0 8px 0',
                fontSize: '1.2rem',
              }}>
                {selectedProduct.name}
              </h2>
              <p style={{
                color: 'var(--green)',
                margin: 0,
                fontSize: '1.5rem',
                fontWeight: 700,
              }}>
                {formatCurrency(selectedProduct.price)}
              </p>
            </div>

            <div style={{
              background: 'var(--bg-base)',
              borderRadius: 8,
              padding: 16,
              marginBottom: 20,
            }}>
              <p style={{
                color: 'var(--text-secondary)',
                margin: '0 0 12px 0',
                fontSize: '0.9rem',
                textAlign: 'center',
              }}>
                ¿Qué cantidad deseas?
              </p>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
              }}>
                <button
                  className="btn btn-ghost"
                  onClick={() => setSelectedQuantity(Math.max(1, selectedQuantity - 1))}
                  disabled={selectedQuantity <= 1}
                  style={{ width: 40, height: 40 }}
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={selectedQuantity}
                  onChange={(e) => setSelectedQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  style={{
                    width: 60,
                    textAlign: 'center',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 6,
                    padding: '8px 12px',
                    color: 'var(--text-primary)',
                    fontSize: '1.1rem',
                    fontWeight: 700,
                  }}
                />
                <button
                  className="btn btn-primary"
                  onClick={() => setSelectedQuantity(selectedQuantity + 1)}
                  style={{ width: 40, height: 40 }}
                >
                  +
                </button>
              </div>

              <p style={{
                color: 'var(--green)',
                textAlign: 'center',
                margin: '12px 0 0 0',
                fontSize: '0.95rem',
                fontWeight: 600,
              }}>
                Total: {formatCurrency(selectedProduct.price * selectedQuantity)}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-secondary btn-block"
                onClick={() => setSelectedProduct(null)}
                disabled={addingToCart}
              >
                Cancelar
              </button>
              <button
                className="btn btn-primary btn-block"
                onClick={handleAddToCart}
                disabled={addingToCart}
              >
                {addingToCart ? '⏳ Agregando...' : '✅ Agregar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav
        items={[
          { icon: '🏠', label: 'Inicio',    path: '/home' },
          { icon: '🌿', label: 'Productos', path: '/marketplace' },
          { icon: '📦', label: 'Pedidos',   path: '/orders' },
          { icon: '👤', label: 'Perfil',    path: '/profile' },
        ]}
        navigate={navigate}
      />
    </div>
  );
}
