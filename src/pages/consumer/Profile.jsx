import React, { useState, useEffect } from 'react';
import BottomNav from '../../components/BottomNav.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { api } from '../../contexts/AuthContext.jsx';

// Dark stores data - mismo que en Marketplace
const DARK_STORES = [
  { id: 'store-1', name: 'Dark Store Centro', lat: 9.9281, lng: -84.0907, address: 'San José Centro', phone: '+506 2222-1234' },
  { id: 'store-2', name: 'Dark Store Escazú', lat: 9.9281, lng: -84.1178, address: 'Escazú, San José', phone: '+506 2288-5678' },
];

// Función para calcular distancia (Haversine)
const calcDistance = (lat1, lng1, lat2, lng2) => {
  const R = 6371; // km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Encuentra el dark store más cercano
const findNearestStore = (lat, lng) => {
  return DARK_STORES.reduce((nearest, store) => {
    const distance = calcDistance(lat, lng, store.lat, store.lng);
    return !nearest || distance < nearest.distance ? { ...store, distance } : nearest;
  }, null);
};

export default function Profile({ navigate }) {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [nearestStore, setNearestStore] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  // Cargar perfil
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const data = await api.get('/profile');
        setProfile(data.user);
        setFormData({
          name: data.user.name || '',
          email: data.user.email || '',
          phone: data.user.phone || '',
          address: data.user.address || '',
          city: data.user.city || '',
        });
      } catch (err) {
        setError(typeof err === 'object' ? err.message : 'Error al cargar perfil');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSaveProfile = async () => {
    if (!formData.name || !formData.phone) {
      setError('Nombre y teléfono son requeridos');
      return;
    }

    try {
      setError(null);
      const data = await api.patch('/profile', {
        name: formData.name,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
      });
      setProfile(data.user);
      setIsEditing(false);
      setSuccess('Perfil actualizado exitosamente');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(typeof err === 'object' ? err.message : 'Error al guardar perfil');
    }
  };

  const handleChangePassword = async () => {
    if (!passwordData.currentPassword || !passwordData.newPassword) {
      setError('Todos los campos son requeridos');
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }

    if (passwordData.newPassword.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres');
      return;
    }

    try {
      setError(null);
      await api.post('/profile/change-password', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setShowChangePassword(false);
      setSuccess('Contraseña cambiada exitosamente');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(typeof err === 'object' ? err.message : 'Error al cambiar contraseña');
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/auth');
    } catch (err) {
      setError('Error al cerrar sesión');
    }
  };

  const handleGetLocation = async () => {
    setGettingLocation(true);
    setError(null);
    
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation({ lat: latitude, lng: longitude });
          
          // Encontrar tienda más cercana
          const nearest = findNearestStore(latitude, longitude);
          setNearestStore(nearest);
          
          setGettingLocation(false);
          setSuccess('Ubicación obtenida correctamente');
          setTimeout(() => setSuccess(null), 3000);
        },
        (err) => {
          setError('No se pudo obtener tu ubicación. Verifica los permisos.');
          setGettingLocation(false);
        }
      );
    } else {
      setError('La geolocalización no está disponible en este navegador');
      setGettingLocation(false);
    }
  };

  if (loading) {
    return (
      <div className="page-root">
        <main className="page-content" style={{ padding: 16, textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: 16, marginTop: 32 }}>⏳</div>
          <p style={{ color: 'var(--text-muted)' }}>Cargando perfil...</p>
        </main>
      </div>
    );
  }

  return (
    <div className="page-root">
      <header className="page-header">
        <button className="btn btn-ghost btn-sm btn-icon" onClick={() => navigate('/home')}>←</button>
        <div className="page-header-title">👤 Mi Perfil</div>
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

        {/* Avatar y nombre */}
        <div style={{
          textAlign: 'center',
          marginBottom: 24,
          padding: 20,
          background: 'var(--bg-surface)',
          borderRadius: 12,
        }}>
          <div style={{
            width: 80,
            height: 80,
            background: 'linear-gradient(135deg, var(--green), var(--orange))',
            borderRadius: '50%',
            margin: '0 auto 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2.5rem',
          }}>
            👤
          </div>
          <h2 style={{
            color: 'var(--text-primary)',
            margin: '0 0 8px 0',
          }}>
            {formData.name}
          </h2>
          <p style={{
            color: 'var(--text-secondary)',
            margin: 0,
            fontSize: '0.9rem',
          }}>
            {formData.email}
          </p>
          <p style={{
            color: 'var(--green)',
            margin: '8px 0 0 0',
            fontSize: '0.85rem',
            fontWeight: 600,
            textTransform: 'uppercase',
          }}>
            {user?.role === 'consumer' ? '🛒 Consumidor' :
             user?.role === 'producer' ? '🌾 Productor' :
             user?.role === 'driver' ? '🚴 Repartidor' :
             user?.role === 'admin' ? '👑 Administrador' : 'Usuario'}
          </p>
        </div>

        {/* Información personal */}
        <h3 style={{
          color: 'var(--text-primary)',
          marginBottom: 12,
          fontSize: '1rem',
          fontWeight: 600,
        }}>
          Información Personal
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
          {isEditing ? (
            <>
              <input
                type="text"
                name="name"
                placeholder="Nombre completo"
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
                type="email"
                name="email"
                placeholder="Email"
                value={formData.email}
                disabled
                style={{
                  background: 'var(--bg-base)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 6,
                  padding: '10px 12px',
                  color: 'var(--text-secondary)',
                  fontSize: '0.95rem',
                  opacity: 0.6,
                  cursor: 'not-allowed',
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
                type="text"
                name="city"
                placeholder="Ciudad"
                value={formData.city}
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
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn btn-primary"
                  onClick={handleSaveProfile}
                  style={{ flex: 1 }}
                >
                  Guardar cambios
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => setIsEditing(false)}
                  style={{ flex: 1 }}
                >
                  Cancelar
                </button>
              </div>
            </>
          ) : (
            <>
              <div style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: 12,
              }}>
                <p style={{ color: 'var(--text-secondary)', margin: '0 0 4px 0', fontSize: '0.9rem' }}>
                  Teléfono
                </p>
                <p style={{ color: 'var(--text-primary)', margin: 0, fontWeight: 500 }}>
                  {formData.phone || 'No especificado'}
                </p>
              </div>

              <div style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: 12,
              }}>
                <p style={{ color: 'var(--text-secondary)', margin: '0 0 4px 0', fontSize: '0.9rem' }}>
                  Dirección
                </p>
                <p style={{ color: 'var(--text-primary)', margin: 0, fontWeight: 500 }}>
                  {formData.address || 'No especificada'}
                </p>
              </div>

              <div style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: 12,
              }}>
                <p style={{ color: 'var(--text-secondary)', margin: '0 0 4px 0', fontSize: '0.9rem' }}>
                  Ciudad
                </p>
                <p style={{ color: 'var(--text-primary)', margin: 0, fontWeight: 500 }}>
                  {formData.city || 'No especificada'}
                </p>
              </div>

              <button
                className="btn btn-primary"
                onClick={() => setIsEditing(true)}
                style={{ width: '100%' }}
              >
                ✏️ Editar perfil
              </button>
            </>
          )}
        </div>

        {/* Mi ubicación habitual */}
        <h3 style={{
          color: 'var(--text-primary)',
          marginBottom: 12,
          fontSize: '1rem',
          fontWeight: 600,
        }}>
          📍 Mi Ubicación Habitual
        </h3>

        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          marginBottom: 24,
        }}>
          <button
            className="btn btn-secondary"
            onClick={handleGetLocation}
            disabled={gettingLocation}
            style={{ width: '100%' }}
          >
            {gettingLocation ? '⏳ Obteniendo ubicación...' : '📍 Obtener mi ubicación actual'}
          </button>

          {userLocation && (
            <>
              <div style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: 12,
              }}>
                <p style={{ color: 'var(--text-secondary)', margin: '0 0 4px 0', fontSize: '0.9rem' }}>
                  Latitud
                </p>
                <p style={{ color: 'var(--text-primary)', margin: 0, fontWeight: 500, fontSize: '0.9rem' }}>
                  {userLocation.lat.toFixed(6)}
                </p>
              </div>

              <div style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: 12,
              }}>
                <p style={{ color: 'var(--text-secondary)', margin: '0 0 4px 0', fontSize: '0.9rem' }}>
                  Longitud
                </p>
                <p style={{ color: 'var(--text-primary)', margin: 0, fontWeight: 500, fontSize: '0.9rem' }}>
                  {userLocation.lng.toFixed(6)}
                </p>
              </div>

              {nearestStore && (
                <div style={{
                  background: 'var(--green)',
                  color: '#fff',
                  borderRadius: 8,
                  padding: 12,
                }}>
                  <p style={{ margin: '0 0 8px 0', fontWeight: 600 }}>🏪 Tu dark store más cercana:</p>
                  <p style={{ margin: '0 0 4px 0', fontWeight: 700, fontSize: '1rem' }}>
                    {nearestStore.name}
                  </p>
                  <p style={{ margin: '0 0 4px 0', opacity: 0.9 }}>
                    📍 {nearestStore.address}
                  </p>
                  <p style={{ margin: '0 0 4px 0', opacity: 0.9 }}>
                    ☎️ {nearestStore.phone}
                  </p>
                  <p style={{ margin: 0, opacity: 0.8, fontSize: '0.9rem' }}>
                    📏 {nearestStore.distance.toFixed(1)} km de distancia
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Seguridad */}
        <h3 style={{
          color: 'var(--text-primary)',
          marginBottom: 12,
          fontSize: '1rem',
          fontWeight: 600,
        }}>
          Seguridad
        </h3>

        {!showChangePassword ? (
          <button
            className="btn btn-secondary"
            onClick={() => setShowChangePassword(true)}
            style={{ width: '100%', marginBottom: 24 }}
          >
            🔐 Cambiar contraseña
          </button>
        ) : (
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: 8,
            padding: 16,
            marginBottom: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}>
            <input
              type="password"
              name="currentPassword"
              placeholder="Contraseña actual"
              value={passwordData.currentPassword}
              onChange={handlePasswordChange}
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
              type="password"
              name="newPassword"
              placeholder="Nueva contraseña (mín. 8 caracteres)"
              value={passwordData.newPassword}
              onChange={handlePasswordChange}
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
              type="password"
              name="confirmPassword"
              placeholder="Confirmar nueva contraseña"
              value={passwordData.confirmPassword}
              onChange={handlePasswordChange}
              style={{
                background: 'var(--bg-base)',
                border: '1px solid var(--border-color)',
                borderRadius: 6,
                padding: '10px 12px',
                color: 'var(--text-primary)',
                fontSize: '0.95rem',
              }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-primary"
                onClick={handleChangePassword}
                style={{ flex: 1 }}
              >
                Cambiar contraseña
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setShowChangePassword(false)}
                style={{ flex: 1 }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Cerrar sesión */}
        <button
          className="btn"
          onClick={handleLogout}
          style={{
            width: '100%',
            background: 'rgba(239, 68, 68, 0.1)',
            color: '#ef4444',
            border: '1px solid #ef4444',
          }}
        >
          🚪 Cerrar sesión
        </button>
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
