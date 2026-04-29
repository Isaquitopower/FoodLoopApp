# Food Loop PWA — Arquitectura del Sistema

## Visión General

Food Loop es una Progressive Web App multi-rol que conecta productores,
consumidores y repartidores mediante tecnología de optimización logística.

---

## Stack Tecnológico

| Capa         | Tecnología                              | Justificación                              |
|------------- |-----------------------------------------|--------------------------------------------|
| Frontend PWA  | React 18 + Vite + Service Workers      | Performance, offline-first, instalable     |
| Estilos      | CSS puro con design tokens (sin Tailwind)| Control total, bundle pequeño              |
| Animaciones  | CSS Animations + transitions           | Sin JS overhead, 60fps                     |
| Backend API  | Node.js + Express                      | Ecosystem maduro, async I/O                |
| Base de datos| PostgreSQL 15 + PostGIS                | Geoespacial nativo, transacciones ACID     |
| Caché        | Redis                                   | Sesiones, rate limiting, pub/sub           |
| Tiempo real  | Socket.IO sobre Redis adapter          | Tracking de repartidores en tiempo real    |
| Email        | Nodemailer + SMTP propio               | Control de deliverabilidad                 |
| Mapas        | Mapbox GL JS o Google Maps API         | Navegación y visualización de rutas        |
| Auth         | JWT (access 15min) + Refresh (7 días) | Stateless + revocación segura              |

---

## Arquitectura de Componentes

```
┌──────────────────────────────────────────────────────────────────┐
│                         CLIENTES PWA                             │
│   Consumer App  │  Producer App  │  Driver App  │  Admin Panel   │
│   (React PWA)   │  (React PWA)   │  (React PWA) │  (React PWA)  │
└────────┬────────┴───────┬────────┴──────┬───────┴──────┬─────────┘
         │                │               │              │
         └────────────────┴──────┬────────┘──────────────┘
                                 │ HTTPS / WSS
                    ┌────────────▼────────────┐
                    │      API Gateway         │
                    │   Rate Limit · CORS      │
                    │   Auth · Logging         │
                    └────────────┬────────────┘
                                 │
            ┌────────────────────┼────────────────────┐
            │                    │                    │
   ┌────────▼────────┐  ┌────────▼────────┐  ┌───────▼────────┐
   │   Auth Service  │  │ Products Service │  │  Orders Service │
   │  JWT · bcrypt   │  │ PostGIS queries  │  │  Transactions  │
   │  Email verify   │  │ Expiry tracking  │  │  Assignments   │
   └────────┬────────┘  └────────┬─────────┘  └───────┬────────┘
            │                    │                     │
   ┌────────▼────────┐  ┌────────▼────────┐  ┌────────▼────────┐
   │  Logistics Svc  │  │   Notification  │  │  Payment Svc    │
   │  Dijkstra / A*  │  │  Socket.IO      │  │  Commissions    │
   │  Route batching │  │  Push / Email   │  │  Payouts        │
   └────────┬────────┘  └────────┬────────┘  └────────┬────────┘
            │                    │                     │
            └────────────────────┴──────────┬──────────┘
                                            │
                           ┌────────────────┼──────────────┐
                           │                │              │
                  ┌────────▼──────┐  ┌──────▼──────┐  ┌───▼──────┐
                  │  PostgreSQL   │  │    Redis     │  │  S3/CDN  │
                  │  + PostGIS    │  │  Cache/PubSub│  │  Images  │
                  └───────────────┘  └─────────────┘  └──────────┘
```

---

## Modelo de Datos Simplificado

```
users ──┬──< producer_profiles
        ├──< driver_profiles
        ├──< orders (consumer_id)
        ├──< orders (driver_id)
        └──< notifications

products ──< order_items >── orders ──< route_stops >── delivery_routes
              │
              └── dark_stores (pickup point)
```

---

## Flujo de un Pedido

```
1. CONSUMER crea pedido → POST /orders
   └─ Valida stock (FOR UPDATE en transacción)
   └─ Descuenta inventario
   └─ Crea order + order_items

2. Sistema notifica al PRODUCER
   └─ WebSocket event → producer actualiza estado a 'preparing'

3. LOGISTICS ENGINE asigna repartidor
   └─ Consulta drivers disponibles con geolocalización
   └─ Calcula distancia Haversine
   └─ Aplica A* / Dijkstra para optimizar ruta con múltiples paradas
   └─ Asigna pedido al driver más cercano con menor carga

4. DRIVER recibe notificación
   └─ Ve ruta optimizada en mapa
   └─ Confirma recogida → 'in_transit'
   └─ Confirma entrega → 'delivered'

5. SISTEMA liquida comisiones
   └─ Trigger SQL calcula 12% de comisión
   └─ Registra en payments table
   └─ Notifica al productor pago pendiente
```

---

## Algoritmos de Optimización

### A* (A Estrella)
- **Uso**: Ruta más corta entre dos puntos con grafo de calles
- **Heurística**: Distancia Haversine al destino
- **Complejidad**: O(E log V) con heap binario

### Dijkstra
- **Uso**: Ruta más corta cuando no hay heurística disponible
- **Fallback**: Cuando Mapbox/Google no retorna grafo de calles

### Nearest Neighbor TSP (Heurístico)
- **Uso**: Ordenar múltiples entregas de un mismo repartidor
- **Resultado**: Aprox. 20-25% sobre el óptimo, O(n²), muy rápido

### Smart Recommendations
- **Score**: (1/distancia × 3) + (stock/100 × 2) + (1/diasRestantes × 5)
- **Prioriza**: Cercanía + exceso de stock + proximidad a caducar

---

## Seguridad — Capas de Protección

```
Layer 1 — Infraestructura
  ✅ HTTPS obligatorio (HSTS preload)
  ✅ Cloudflare / WAF en producción
  ✅ Variables de entorno para secretos (nunca en código)

Layer 2 — API Gateway
  ✅ Rate limiting: 200 req/15min global, 10 req/15min en auth
  ✅ Slow-down progresivo después de 5 intentos
  ✅ CORS estricto (lista blanca de orígenes)
  ✅ Helmet.js (headers HTTP seguros)
  ✅ Payload limit: 50KB (anti-DoS)

Layer 3 — Autenticación
  ✅ JWT access token: 15 min
  ✅ JWT refresh token: 7 días (httpOnly cookie)
  ✅ Rotación de refresh tokens (token binding)
  ✅ Registro de tokens en DB (permite revocación)
  ✅ Verificación de email antes de primer login
  ✅ Respuestas de timing constante (anti-timing attack en login)

Layer 4 — Autorización
  ✅ RBAC (producer / consumer / driver / admin)
  ✅ Row Level Security en PostgreSQL
  ✅ Verificación de propiedad en cada mutación

Layer 5 — Datos
  ✅ bcrypt con 12 rounds para contraseñas
  ✅ AES-256-GCM para datos sensibles (teléfono, dirección)
  ✅ Hash SHA-256 para tokens almacenados en DB
  ✅ Sanitización XSS en todos los inputs
  ✅ Parameterized queries (previene SQL Injection)
  ✅ CSRF token en mutaciones

Layer 6 — Frontend
  ✅ Content Security Policy estricto
  ✅ No almacenar datos sensibles en localStorage
  ✅ CSRF token en headers
  ✅ Validación en frontend + backend (doble capa)
  ✅ Access token en memoria (sessionStorage), refresh en httpOnly cookie

Layer 7 — Auditoría
  ✅ Audit log de todas las acciones críticas
  ✅ Logging con Winston (sin datos sensibles)
  ✅ Alertas automáticas ante patrones sospechosos
```

---

## Capacidades PWA

| Feature            | Implementación                                |
|--------------------|-----------------------------------------------|
| Offline            | Service Worker + Cache First / Network First  |
| Instalable         | Web App Manifest con iconos                   |
| Push Notifications | Web Push API + VAPID keys                     |
| Background Sync    | SyncManager API para pedidos offline          |
| Updates            | Auto-update con banner de notificación        |
| Responsive         | Mobile-first, breakpoints 375/768/1024/1440   |

---

## Variables de Entorno Requeridas

```bash
# .env (NUNCA comitear al repositorio)

# Base de datos
DATABASE_URL=postgresql://user:pass@host:5432/foodloop

# JWT (min 32 chars aleatorios — generar con: openssl rand -hex 32)
JWT_SECRET=<64-char-hex>
JWT_REFRESH_SECRET=<64-char-diferente>
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Encriptación de datos sensibles (32 bytes = 64 hex chars)
ENCRYPT_KEY=<64-char-hex>

# SMTP
SMTP_HOST=smtp.tudominio.mx
SMTP_PORT=587
SMTP_USER=noreply@foodloop.mx
SMTP_PASS=<password>

# URLs
FRONTEND_URL=https://app.foodloop.mx
ALLOWED_ORIGINS=https://app.foodloop.mx,https://foodloop.mx

# Mapas
VITE_MAPBOX_TOKEN=pk.xxx
VITE_API_URL=https://api.foodloop.mx/v1

# Redis
REDIS_URL=redis://localhost:6379

# bcrypt
BCRYPT_ROUNDS=12
```

---

## Estructura del Proyecto

```
foodloop-pwa/
├── public/
│   ├── index.html
│   ├── manifest.json          ← PWA Manifest
│   ├── sw.js                  ← Service Worker
│   └── icons/                 ← App icons
│
├── src/
│   ├── main.jsx               ← Entry point + SW registration
│   ├── App.jsx                ← Router + AuthProvider
│   ├── styles/
│   │   └── globals.css        ← Design system tokens
│   ├── contexts/
│   │   └── AuthContext.jsx    ← JWT auth, RBAC, token refresh
│   ├── utils/
│   │   └── routeOptimization.js ← Dijkstra, A*, TSP, recommendations
│   ├── components/
│   │   └── BottomNav.jsx      ← Navegación mobile
│   └── pages/
│       ├── AuthPage.jsx       ← Login / Registro multi-step
│       ├── consumer/
│       │   ├── ConsumerHome.jsx
│       │   └── Marketplace.jsx ← Búsqueda + filtros + carrito
│       ├── producer/
│       │   └── ProducerDashboard.jsx ← Inventario + pedidos
│       ├── driver/
│       │   └── DriverDashboard.jsx   ← Rutas + entregas
│       └── admin/
│           └── AdminDashboard.jsx    ← Métricas + supervisión
│
└── backend/
    ├── server.js              ← API Express completa con seguridad
    └── schema.sql             ← PostgreSQL + PostGIS + RLS
```

---

## Próximos Pasos para Producción

1. **Configurar Mapbox/Google Maps** — Reemplazar placeholders con integración real
2. **Implementar Redis** — Para sesiones, rate limiting distribuido y WebSockets
3. **WebSockets con Socket.IO** — Tracking en tiempo real de repartidores
4. **Pasarela de pagos** — Integrar Stripe o Conekta (México)
5. **CI/CD** — GitHub Actions → pruebas → deploy a Railway/Render/DigitalOcean
6. **Tests** — Jest + React Testing Library + Supertest para API
7. **Monitoreo** — Sentry (errores) + Grafana/Prometheus (métricas)
8. **Completar páginas stub** — Cart, OrderTracking, ProductManager, DriverRoute
