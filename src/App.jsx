/**
 * Food Loop PWA — App Root
 * Router principal con protección por roles (RBAC)
 */

import React, { Suspense, lazy, useState, useEffect } from 'react';
import { AuthProvider, useAuth, ROLES } from './contexts/AuthContext.jsx';
import './styles/globals.css';

// ── Lazy-loaded pages ─────────────────────────────────────────
const AuthPage          = lazy(() => import('./pages/AuthPage.jsx'));
const ConsumerHome      = lazy(() => import('./pages/consumer/ConsumerHome.jsx'));
const Marketplace       = lazy(() => import('./pages/consumer/Marketplace.jsx'));
const Cart              = lazy(() => import('./pages/consumer/Cart.jsx'));
const Orders            = lazy(() => import('./pages/consumer/Orders.jsx'));
const Profile           = lazy(() => import('./pages/consumer/Profile.jsx'));
const ProducerDashboard = lazy(() => import('./pages/producer/ProducerDashboard.jsx'));
const ProductManager    = lazy(() => import('./pages/stubs.jsx').then(m => ({default: m.ProductManager})));
const DriverDashboard   = lazy(() => import('./pages/driver/DriverDashboard.jsx'));
const DriverRoute       = lazy(() => import('./pages/stubs.jsx').then(m => ({default: m.DriverRoute})));
const AdminDashboard    = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminUsers        = lazy(() => import('./pages/stubs.jsx').then(m => ({default: m.AdminUsers})));
const AdminOrders       = lazy(() => import('./pages/stubs.jsx').then(m => ({default: m.AdminOrders})));
const NotFound          = lazy(() => import('./pages/stubs.jsx').then(m => ({default: m.NotFound})));

// ── Loading Screen ────────────────────────────────────────────
function Splash({ message = 'Cargando...' }) {
  return (
    <div style={{ minHeight: '100vh', background: '#0a0f0a', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
      <div style={{ fontSize: '2.4rem', fontWeight: 900, background: 'linear-gradient(135deg, #4CAF50, #F57C00)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>FOOD LOOP</div>
      <div style={{ width: 40, height: 40, borderRadius: '50%', border: '3px solid rgba(76,175,80,0.3)', borderTopColor: '#4CAF50', animation: 'spin 0.8s linear infinite' }}></div>
      <p style={{ color: 'rgba(240,240,240,0.6)', fontSize: '0.82rem' }}>{message}</p>
    </div>
  );
}

// ── Simple client-side router ────────────────────────────────
function useRouter() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = (to) => {
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo(0, 0);
  };
  return { path, navigate };
}

// ── Main Router Component ─────────────────────────────────────
function AppRouter() {
  const auth = useAuth();
  const { user, loading, isAuthenticated } = auth;
  const { path, navigate } = useRouter();

  useEffect(() => { window.navigate = navigate; }, [navigate]);

  if (loading) return <Splash message="Verificando sesión..." />;

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<Splash />}>
        <AuthPage navigate={navigate} />
      </Suspense>
    );
  }

  const role = user?.role;

  const renderPage = () => {
    // Admin routes
    if (role === ROLES.ADMIN) {
      if (path === '/' || path === '/admin')          return <AdminDashboard navigate={navigate} />;
      if (path === '/admin/users')                    return <AdminUsers navigate={navigate} />;
      if (path === '/admin/orders')                   return <AdminOrders navigate={navigate} />;
    }

    // Producer routes
    if (role === ROLES.PRODUCER) {
      if (path === '/' || path === '/producer')       return <ProducerDashboard navigate={navigate} />;
      if (path === '/producer/products')              return <ProductManager navigate={navigate} />;
    }

    // Driver routes
    if (role === ROLES.DRIVER) {
      if (path === '/' || path === '/driver')         return <DriverDashboard navigate={navigate} />;
      if (path.startsWith('/driver/route'))           return <DriverRoute navigate={navigate} path={path} />;
    }

    // Consumer routes (default)
    if (path === '/' || path === '/home')             return <ConsumerHome navigate={navigate} />;
    if (path === '/marketplace')                      return <Marketplace navigate={navigate} />;
    if (path === '/cart')                             return <Cart navigate={navigate} />;
    if (path === '/orders')                           return <Orders navigate={navigate} />;
    if (path === '/profile')                          return <Profile navigate={navigate} />;

    return <NotFound navigate={navigate} />;
  };

  return (
    <Suspense fallback={<Splash />}>
      {renderPage()}
    </Suspense>
  );
}

// ── Root App ──────────────────────────────────────────────────
export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
