/* Stubs — cada uno se implementa en su archivo real */
import React from 'react';
import BottomNav from '../components/BottomNav.jsx';

const StubPage = ({ title, icon, navigate, navItems }) => (
  <div className="page-root">
    <header className="page-header">
      <button className="btn btn-ghost btn-sm btn-icon" onClick={() => navigate(-1 || '/')}>←</button>
      <div className="page-header-title">{title}</div>
    </header>
    <main className="page-content" style={{ padding: 32, textAlign: 'center' }}>
      <div style={{ fontSize: '4rem', marginBottom: 16 }}>{icon}</div>
      <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>{title}</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Módulo en desarrollo</p>
    </main>
    {navItems && <BottomNav items={navItems} navigate={navigate} />}
  </div>
);

export function Cart({ navigate }) {
  return <StubPage title="🛒 Carrito" icon="🛒" navigate={navigate} navItems={[
    { icon: '🏠', label: 'Inicio', path: '/home' },
    { icon: '🌿', label: 'Productos', path: '/marketplace' },
    { icon: '📦', label: 'Pedidos', path: '/orders' },
    { icon: '👤', label: 'Perfil', path: '/profile' },
  ]} />;
}

export function OrderTracking({ navigate }) {
  return <StubPage title="📦 Seguimiento" icon="📦" navigate={navigate} navItems={[
    { icon: '🏠', label: 'Inicio', path: '/home' },
    { icon: '🌿', label: 'Productos', path: '/marketplace' },
    { icon: '📦', label: 'Pedidos', path: '/orders' },
    { icon: '👤', label: 'Perfil', path: '/profile' },
  ]} />;
}

export function AdminUsers({ navigate }) {
  return <StubPage title="👥 Usuarios" icon="👥" navigate={navigate} navItems={[
    { icon: '📊', label: 'Resumen', path: '/admin' },
    { icon: '👥', label: 'Usuarios', path: '/admin/users' },
    { icon: '📦', label: 'Pedidos', path: '/admin/orders' },
    { icon: '⚙️', label: 'Config', path: '/admin/settings' },
  ]} />;
}

export function AdminOrders({ navigate }) {
  return <StubPage title="📦 Pedidos" icon="📦" navigate={navigate} navItems={[
    { icon: '📊', label: 'Resumen', path: '/admin' },
    { icon: '👥', label: 'Usuarios', path: '/admin/users' },
    { icon: '📦', label: 'Pedidos', path: '/admin/orders' },
    { icon: '⚙️', label: 'Config', path: '/admin/settings' },
  ]} />;
}

export function ProductManager({ navigate }) {
  return <StubPage title="🌿 Mis productos" icon="🌿" navigate={navigate} navItems={[
    { icon: '📊', label: 'Panel', path: '/producer' },
    { icon: '🌿', label: 'Productos', path: '/producer/products' },
    { icon: '📦', label: 'Pedidos', path: '/producer' },
    { icon: '👤', label: 'Perfil', path: '/producer/profile' },
  ]} />;
}

export function DriverRoute({ navigate }) {
  return <StubPage title="🗺️ Mi ruta" icon="🗺️" navigate={navigate} navItems={[
    { icon: '🏠', label: 'Inicio', path: '/driver' },
    { icon: '📦', label: 'Pedidos', path: '/driver' },
    { icon: '🗺️', label: 'Ruta', path: '/driver/route' },
    { icon: '👤', label: 'Perfil', path: '/driver/profile' },
  ]} />;
}

export function NotFound({ navigate }) {
  return (
    <div className="page-root" style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
      <div style={{ padding: '0 24px' }}>
        <div style={{ fontSize: '5rem', marginBottom: 16 }}>🌿</div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '2rem', color: 'var(--text-primary)', marginBottom: 8 }}>404</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>Esta página no existe</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>Volver al inicio</button>
      </div>
    </div>
  );
}

export default NotFound;
