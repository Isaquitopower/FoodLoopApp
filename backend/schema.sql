-- ================================================================
-- Food Loop — Database Schema
-- PostgreSQL 15+ con PostGIS para soporte geoespacial
-- ================================================================
-- Ejecutar: psql -U postgres -d foodloop -f schema.sql
-- ================================================================

-- Extensiones
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ================================================================
-- USERS
-- ================================================================
CREATE TABLE IF NOT EXISTS users (
    id                   BIGSERIAL       PRIMARY KEY,
    uuid                 UUID            NOT NULL DEFAULT uuid_generate_v4() UNIQUE,
    name                 VARCHAR(100)    NOT NULL,
    email                VARCHAR(255)    NOT NULL UNIQUE,
    password_hash        VARCHAR(60)     NOT NULL,  -- bcrypt hash
    role                 VARCHAR(20)     NOT NULL CHECK (role IN ('producer','consumer','driver','admin')),

    -- Datos sensibles cifrados (AES-256-GCM)
    phone_encrypted      TEXT,

    -- Verificación de email
    verified             BOOLEAN         NOT NULL DEFAULT false,
    verify_token_hash    VARCHAR(64),               -- SHA-256 del token
    verify_expires       TIMESTAMPTZ,

    -- Recuperación de contraseña
    reset_token_hash     VARCHAR(64),
    reset_expires        TIMESTAMPTZ,

    -- Estado
    active               BOOLEAN         NOT NULL DEFAULT true,
    suspended_reason     TEXT,
    last_login           TIMESTAMPTZ,

    created_at           TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_users_email    ON users(email);
CREATE INDEX idx_users_role     ON users(role);
CREATE INDEX idx_users_active   ON users(active);

-- ================================================================
-- REFRESH TOKENS (permite revocación)
-- ================================================================
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id          BIGSERIAL   PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(64) NOT NULL UNIQUE,  -- SHA-256 del token
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked     BOOLEAN     NOT NULL DEFAULT false,
    ip          INET,
    user_agent  VARCHAR(200),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rt_token_hash ON refresh_tokens(token_hash);
CREATE INDEX idx_rt_user_id    ON refresh_tokens(user_id);

-- Limpieza automática de tokens expirados (ejecutar como cron)
-- DELETE FROM refresh_tokens WHERE expires_at < NOW() OR revoked = true;

-- ================================================================
-- PRODUCERS (perfil extendido)
-- ================================================================
CREATE TABLE IF NOT EXISTS producer_profiles (
    user_id          BIGINT       PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    farm_name        VARCHAR(200),
    description      TEXT,
    certifications   TEXT[],       -- ['organico', 'fair_trade']
    location         GEOGRAPHY(POINT, 4326),  -- coordenadas de la granja
    rating           NUMERIC(3,2) DEFAULT 0,
    total_reviews    INT          DEFAULT 0,
    verified_producer BOOLEAN     DEFAULT false,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_producer_location ON producer_profiles USING GIST(location);

-- ================================================================
-- PRODUCTS
-- ================================================================
CREATE TABLE IF NOT EXISTS products (
    id            BIGSERIAL       PRIMARY KEY,
    producer_id   BIGINT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          VARCHAR(100)    NOT NULL,
    description   TEXT,
    category      VARCHAR(50)     NOT NULL,
    unit          VARCHAR(20)     NOT NULL CHECK (unit IN ('kg','g','lt','pieza','manojo')),
    price         NUMERIC(10,2)   NOT NULL CHECK (price > 0),
    stock         NUMERIC(10,3)   NOT NULL DEFAULT 0 CHECK (stock >= 0),
    min_order     NUMERIC(10,3)   DEFAULT 0.5,
    image_url     VARCHAR(500),
    location      GEOGRAPHY(POINT, 4326),  -- ubicación del productor
    expiry_date   DATE,
    organic       BOOLEAN         DEFAULT false,
    active        BOOLEAN         DEFAULT true,
    views         INT             DEFAULT 0,
    created_at    TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_producer   ON products(producer_id);
CREATE INDEX idx_products_category   ON products(category);
CREATE INDEX idx_products_active     ON products(active);
CREATE INDEX idx_products_location   ON products USING GIST(location);
CREATE INDEX idx_products_expiry     ON products(expiry_date);
CREATE INDEX idx_products_search     ON products USING GIN(to_tsvector('spanish', name || ' ' || COALESCE(description, '')));

-- ================================================================
-- DARK STORES (almacenes intermedios)
-- ================================================================
CREATE TABLE IF NOT EXISTS dark_stores (
    id           BIGSERIAL          PRIMARY KEY,
    name         VARCHAR(200)       NOT NULL,
    address      TEXT,
    location     GEOGRAPHY(POINT, 4326) NOT NULL,
    capacity_kg  NUMERIC(10,2),
    active       BOOLEAN            DEFAULT true,
    created_at   TIMESTAMPTZ        NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_dark_store_location ON dark_stores USING GIST(location);

-- ================================================================
-- DRIVERS (perfil extendido)
-- ================================================================
CREATE TABLE IF NOT EXISTS driver_profiles (
    user_id          BIGINT    PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type     VARCHAR(30) CHECK (vehicle_type IN ('bicycle','motorcycle','car','cargo_bike')),
    vehicle_plate    VARCHAR(20),
    license_number   TEXT,         -- cifrado en aplicación
    available        BOOLEAN   DEFAULT false,
    current_location GEOGRAPHY(POINT, 4326),
    dark_store_id    BIGINT    REFERENCES dark_stores(id),
    max_orders       INT       DEFAULT 3,
    current_orders   INT       DEFAULT 0,
    rating           NUMERIC(3,2) DEFAULT 0,
    total_deliveries INT       DEFAULT 0,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_driver_location  ON driver_profiles USING GIST(current_location);
CREATE INDEX idx_driver_available ON driver_profiles(available);

-- ================================================================
-- ORDERS
-- ================================================================
CREATE TABLE IF NOT EXISTS orders (
    id                        BIGSERIAL     PRIMARY KEY,
    consumer_id               BIGINT        NOT NULL REFERENCES users(id),
    driver_id                 BIGINT        REFERENCES users(id),
    dark_store_id             BIGINT        REFERENCES dark_stores(id),

    status                    VARCHAR(30)   NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending','confirmed','preparing','ready','in_transit','delivered','cancelled','refunded')),

    total                     NUMERIC(10,2) NOT NULL CHECK (total >= 0),
    delivery_fee              NUMERIC(10,2) DEFAULT 0,
    platform_commission       NUMERIC(10,2) DEFAULT 0,

    -- Dirección cifrada (datos sensibles del consumidor)
    delivery_address_encrypted TEXT         NOT NULL,
    delivery_location         GEOGRAPHY(POINT, 4326),

    scheduled_at              TIMESTAMPTZ,
    confirmed_at              TIMESTAMPTZ,
    picked_up_at              TIMESTAMPTZ,
    delivered_at              TIMESTAMPTZ,

    notes                     TEXT,
    cancellation_reason       TEXT,

    created_at                TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_consumer  ON orders(consumer_id);
CREATE INDEX idx_orders_driver    ON orders(driver_id);
CREATE INDEX idx_orders_status    ON orders(status);
CREATE INDEX idx_orders_location  ON orders USING GIST(delivery_location);
CREATE INDEX idx_orders_created   ON orders(created_at DESC);

-- ================================================================
-- ORDER ITEMS
-- ================================================================
CREATE TABLE IF NOT EXISTS order_items (
    id          BIGSERIAL     PRIMARY KEY,
    order_id    BIGINT        NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id  BIGINT        NOT NULL REFERENCES products(id),
    producer_id BIGINT        NOT NULL REFERENCES users(id),
    quantity    NUMERIC(10,3) NOT NULL CHECK (quantity > 0),
    unit_price  NUMERIC(10,2) NOT NULL,
    subtotal    NUMERIC(10,2) NOT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_items_order    ON order_items(order_id);
CREATE INDEX idx_order_items_producer ON order_items(producer_id);

-- ================================================================
-- PAYMENTS
-- ================================================================
CREATE TABLE IF NOT EXISTS payments (
    id               BIGSERIAL     PRIMARY KEY,
    order_id         BIGINT        NOT NULL REFERENCES orders(id),
    amount           NUMERIC(10,2) NOT NULL,
    method           VARCHAR(30)   CHECK (method IN ('card','cash','wallet','transfer')),
    status           VARCHAR(20)   CHECK (status IN ('pending','completed','failed','refunded')),
    gateway_ref      VARCHAR(200),  -- referencia del procesador de pago
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_order ON payments(order_id);

-- ================================================================
-- DELIVERY ROUTES (rutas optimizadas)
-- ================================================================
CREATE TABLE IF NOT EXISTS delivery_routes (
    id               BIGSERIAL   PRIMARY KEY,
    driver_id        BIGINT      NOT NULL REFERENCES users(id),
    status           VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active','completed','cancelled')),
    algorithm        VARCHAR(20) DEFAULT 'nearest_neighbor', -- dijkstra, a_star, nearest_neighbor
    total_distance_m INT,
    estimated_time_s INT,
    actual_time_s    INT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at     TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS route_stops (
    id               BIGSERIAL   PRIMARY KEY,
    route_id         BIGINT      NOT NULL REFERENCES delivery_routes(id) ON DELETE CASCADE,
    order_id         BIGINT      REFERENCES orders(id),
    stop_type        VARCHAR(20) CHECK (stop_type IN ('pickup','delivery','darkstore')),
    stop_order       INT         NOT NULL,
    location         GEOGRAPHY(POINT, 4326),
    estimated_arrival TIMESTAMPTZ,
    actual_arrival   TIMESTAMPTZ,
    completed        BOOLEAN     DEFAULT false
);

CREATE INDEX idx_route_stops_route ON route_stops(route_id);

-- ================================================================
-- NOTIFICATIONS
-- ================================================================
CREATE TABLE IF NOT EXISTS notifications (
    id          BIGSERIAL   PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type        VARCHAR(50) NOT NULL,  -- 'order_update', 'low_stock', 'payment'
    title       VARCHAR(200) NOT NULL,
    body        TEXT,
    data        JSONB,
    read        BOOLEAN     DEFAULT false,
    sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, read);

-- ================================================================
-- AUDIT LOG (registro de actividad para seguridad)
-- ================================================================
CREATE TABLE IF NOT EXISTS audit_log (
    id          BIGSERIAL   PRIMARY KEY,
    user_id     BIGINT      REFERENCES users(id),
    action      VARCHAR(100) NOT NULL,
    entity      VARCHAR(50),
    entity_id   BIGINT,
    ip          INET,
    user_agent  VARCHAR(200),
    metadata    JSONB,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_user    ON audit_log(user_id);
CREATE INDEX idx_audit_action  ON audit_log(action);
CREATE INDEX idx_audit_created ON audit_log(created_at DESC);

-- ================================================================
-- FUNCTIONS & TRIGGERS
-- ================================================================

-- Auto-actualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at    BEFORE UPDATE ON users    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_orders_updated_at   BEFORE UPDATE ON orders   FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Calcular comisión automáticamente al confirmar pago
CREATE OR REPLACE FUNCTION calculate_commission()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'delivered' AND OLD.status != 'delivered' THEN
        NEW.platform_commission = ROUND(NEW.total * 0.12, 2); -- 12% comisión
        NEW.delivered_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_order_commission
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION calculate_commission();

-- ================================================================
-- ROW LEVEL SECURITY (RLS)
-- ================================================================
ALTER TABLE products   ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders     ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- Los productores ven solo sus propios productos (para UPDATE/DELETE)
CREATE POLICY products_producer_policy ON products
    FOR ALL TO foodloop_app
    USING (producer_id = current_setting('app.user_id')::BIGINT OR
           current_setting('app.user_role') = 'admin');

-- Los consumidores ven solo sus pedidos
CREATE POLICY orders_consumer_policy ON orders
    FOR SELECT TO foodloop_app
    USING (consumer_id = current_setting('app.user_id')::BIGINT OR
           driver_id   = current_setting('app.user_id')::BIGINT OR
           current_setting('app.user_role') = 'admin');

-- ================================================================
-- SEED DATA (solo desarrollo)
-- ================================================================

-- Admin por defecto (contraseña: Admin@1234! — cambiar inmediatamente)
INSERT INTO users (name, email, password_hash, role, verified, active)
VALUES (
    'Admin Food Loop',
    'admin@foodloop.mx',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/Levuv3G.Fy2dFBHEy', -- Admin@1234!
    'admin',
    true,
    true
) ON CONFLICT (email) DO NOTHING;

-- ================================================================
-- INDEXES PARA PERFORMANCE
-- ================================================================

-- Búsqueda de productos por proximidad + precio + categoría (query más común)
CREATE INDEX idx_products_geo_price ON products(active, category, price)
    WHERE active = true AND stock > 0;

-- Pedidos activos por repartidor (query frecuente en driver app)
CREATE INDEX idx_orders_driver_active ON orders(driver_id, status)
    WHERE status IN ('confirmed','preparing','ready','in_transit');
