-- Script SQL para agregar 8 productos con stock a la base de datos
-- Ejecutar: psql -U usuario -d foodloop < backend/seed-products.sql

BEGIN TRANSACTION;

-- Obtener el ID del primer productor disponible
WITH producer AS (
  SELECT id FROM users WHERE role = 'producer' LIMIT 1
)

-- Insertar 8 productos con stock
INSERT INTO products (producer_id, name, category, price, stock, unit, location, expiry_date, organic, active)
VALUES
-- Vegetales
((SELECT id FROM producer), 'Tomate Orgánico', 'vegetables', 2500, 45, 'kg', ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '7 days', true, true),
((SELECT id FROM producer), 'Lechuga Fresca', 'vegetables', 1500, 35, 'pieza', ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '5 days', true, true),
((SELECT id FROM producer), 'Zanahoria', 'vegetables', 1800, 28, 'kg', ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '10 days', false, true),
((SELECT id FROM producer), 'Cebolla', 'vegetables', 1200, 50, 'kg', ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '14 days', false, true),
-- Frutas
((SELECT id FROM producer), 'Papaya', 'fruits', 3500, 18, 'pieza', ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '3 days', true, true),
((SELECT id FROM producer), 'Manzana', 'fruits', 2800, 42, 'kg', ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '12 days', true, true),
((SELECT id FROM producer), 'Plátano', 'fruits', 1500, 65, 'kg', ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '4 days', false, true),
((SELECT id FROM producer), 'Aguacate', 'fruits', 3200, 22, 'pieza', ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '6 days', true, true);

COMMIT;

-- Verificación
SELECT id, name, stock FROM products WHERE active = true AND stock > 0 ORDER BY name;

