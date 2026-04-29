/**
 * Food Loop — Backend Mock para Desarrollo
 * Simula las respuestas de API para testing sin backend real
 */

import http from 'http';
import url from 'url';

const PORT = 4000;

// Mock users para testing
const mockUsers = {
  'consumer@example.com': {
    id: 'user-1',
    name: 'Juan Consumidor',
    email: 'consumer@example.com',
    role: 'consumer',
    verified: true,
    phone: '+506 8765 4321',
    address: '200m norte del parque central',
    city: 'San José',
  },
  'producer@example.com': {
    id: 'user-2',
    name: 'María Productora',
    email: 'producer@example.com',
    role: 'producer',
    verified: true,
    phone: '+506 8765 4322',
    address: 'Hacienda Las Flores',
    city: 'Cartago',
  },
  'driver@example.com': {
    id: 'user-3',
    name: 'Carlos Repartidor',
    email: 'driver@example.com',
    role: 'driver',
    verified: true,
    phone: '+506 8765 4323',
    address: 'Apto 101, Edificio Centro',
    city: 'San José',
  },
  'admin@example.com': {
    id: 'user-4',
    name: 'Admin',
    email: 'admin@example.com',
    role: 'admin',
    verified: true,
    phone: '+506 8765 4324',
    address: 'Oficina Principal',
    city: 'San José',
  },
};

// Productos mock
const mockProducts = {
  'product-1': { id: 'product-1', name: 'Jitomate Saladet', price: 35, producer: 'user-2', image: '🍅' },
  'product-2': { id: 'product-2', name: 'Lechuga Fresca', price: 20, producer: 'user-2', image: '🥬' },
  'product-3': { id: 'product-3', name: 'Zanahoria', price: 25, producer: 'user-2', image: '🥕' },
  'product-4': { id: 'product-4', name: 'Cebolla Blanca', price: 30, producer: 'user-2', image: '🧅' },
  'product-5': { id: 'product-5', name: 'Papaya', price: 40, producer: 'user-2', image: '🍈' },
  'product-6': { id: 'product-6', name: 'Manzana Roja', price: 50, producer: 'user-2', image: '🍎' },
  'product-7': { id: 'product-7', name: 'Plátano Chiapas', price: 25, producer: 'user-2', image: '🍌' },
  'product-8': { id: 'product-8', name: 'Aguacate Hass', price: 80, producer: 'user-2', image: '🥑' },
};

// Dark Stores (Bodegas)
const mockDarkStores = {
  'store-1': {
    id: 'store-1',
    name: 'Dark Store Centro',
    address: 'Calle Central #100, San José',
    lat: 9.9281,
    lng: -84.0907,
    phone: '+506 2222-1111',
    stock: {
      'product-1': 50, 'product-2': 40, 'product-3': 30,
      'product-4': 60, 'product-5': 25, 'product-6': 35,
      'product-7': 45, 'product-8': 20,
    },
  },
  'store-2': {
    id: 'store-2',
    name: 'Dark Store Escazú',
    address: 'Avenida Escazú #200, San José',
    lat: 9.9281,
    lng: -84.1178,
    phone: '+506 2222-2222',
    stock: {
      'product-1': 40, 'product-2': 35, 'product-3': 25,
      'product-4': 50, 'product-5': 30, 'product-6': 40,
      'product-7': 50, 'product-8': 15,
    },
  },
};

// Carrito por usuario
const userCarts = new Map();

// Órdenes por usuario
const userOrders = new Map();

function generateToken(userId) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 900, // 15 min
    })
  ).toString('base64');
  const signature = Buffer.from('mock_signature').toString('base64');
  return `${header}.${payload}.${signature}`;
}

async function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => (data += chunk));
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  // CORS headers - permitir desde cualquier origen en desarrollo
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token, X-Requested-With, Accept');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  try {
    // ── AUTH ENDPOINTS ──────────────────────────────────────
    if (pathname === '/v1/auth/login' && req.method === 'POST') {
      const body = await parseBody(req);
      const { email, password } = body;

      if (!email || !password) {
        res.writeHead(400);
        res.end(JSON.stringify({ message: 'Email y contraseña requeridos' }));
        return;
      }

      const user = mockUsers[email];
      if (!user) {
        res.writeHead(401);
        res.end(JSON.stringify({ message: 'Email o contraseña incorrectos' }));
        return;
      }

      const accessToken = generateToken(user.id);
      const refreshToken = generateToken(user.id);

      res.writeHead(200);
      res.end(
        JSON.stringify({
          accessToken,
          refreshToken,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          },
          expiresIn: 900,
        })
      );
      return;
    }

    if (pathname === '/v1/auth/register' && req.method === 'POST') {
      const body = await parseBody(req);
      const { name, email, password, role } = body;

      if (mockUsers[email]) {
        res.writeHead(409);
        res.end(JSON.stringify({ message: 'El email ya está registrado' }));
        return;
      }

      const userId = `user-${Date.now()}`;
      const newUser = { id: userId, name, email, role, verified: false };
      mockUsers[email] = newUser;

      res.writeHead(201);
      res.end(JSON.stringify({ message: 'Usuario registrado. Verifica tu correo para continuar.' }));
      return;
    }

    if (pathname === '/v1/auth/me' && req.method === 'GET') {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        res.writeHead(401);
        res.end(JSON.stringify({ message: 'No autorizado' }));
        return;
      }

      // En desarrollo, retorna el primer usuario
      const user = Object.values(mockUsers)[0];
      res.writeHead(200);
      res.end(
        JSON.stringify({
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          },
        })
      );
      return;
    }

    if (pathname === '/v1/auth/refresh' && req.method === 'POST') {
      const body = await parseBody(req);
      const user = Object.values(mockUsers)[0];
      const accessToken = generateToken(user.id);

      res.writeHead(200);
      res.end(
        JSON.stringify({
          accessToken,
          expiresIn: 900,
        })
      );
      return;
    }

    // ── PRODUCTS ENDPOINTS ──────────────────────────────────
    if (pathname === '/v1/products' && req.method === 'GET') {
      // Agregar stock total a cada producto
      const productsWithStock = Object.values(mockProducts).map(product => {
        const totalStock = Object.values(mockDarkStores).reduce((sum, store) => {
          return sum + (store.stock[product.id] || 0);
        }, 0);
        return { ...product, stock: totalStock };
      });
      res.writeHead(200);
      res.end(JSON.stringify({ products: productsWithStock }));
      return;
    }

    // ── DARK STORES ENDPOINTS ──────────────────────────────
    if (pathname === '/v1/dark-stores' && req.method === 'GET') {
      res.writeHead(200);
      res.end(JSON.stringify({ stores: Object.values(mockDarkStores) }));
      return;
    }

    if (pathname.match(/^\/v1\/dark-stores\/[^\/]+$/) && req.method === 'GET') {
      const storeId = pathname.split('/').pop();
      const store = mockDarkStores[storeId];
      if (!store) {
        res.writeHead(404);
        res.end(JSON.stringify({ message: 'Dark store no encontrada' }));
        return;
      }
      res.writeHead(200);
      res.end(JSON.stringify({ store }));
      return;
    }

    // Función auxiliar para calcular distancia (Haversine)
    function calcDistance(lat1, lng1, lat2, lng2) {
      const R = 6371; // km
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLng = (lng2 - lng1) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLng/2) * Math.sin(dLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      return R * c;
    }

    // Encontrar dark store más cercano
    function findNearestStore(userLat, userLng) {
      let nearest = null;
      let minDist = Infinity;
      Object.values(mockDarkStores).forEach(store => {
        const dist = calcDistance(userLat, userLng, store.lat, store.lng);
        if (dist < minDist) {
          minDist = dist;
          nearest = { ...store, distance: dist.toFixed(2) };
        }
      });
      return nearest;
    }

    // ── CART ENDPOINTS ──────────────────────────────────────
    if (pathname === '/v1/cart' && req.method === 'GET') {
      const user = Object.values(mockUsers)[0];
      const cartItems = userCarts.get(user.id) || [];
      const total = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      
      res.writeHead(200);
      res.end(JSON.stringify({
        items: cartItems,
        total,
        itemCount: cartItems.length,
      }));
      return;
    }

    if (pathname === '/v1/cart/items' && req.method === 'POST') {
      const user = Object.values(mockUsers)[0];
      const body = await parseBody(req);
      const { productId, quantity } = body;

      if (!productId || !quantity) {
        res.writeHead(400);
        res.end(JSON.stringify({ message: 'productId y quantity requeridos' }));
        return;
      }

      const product = mockProducts[productId];
      if (!product) {
        res.writeHead(404);
        res.end(JSON.stringify({ message: 'Producto no encontrado' }));
        return;
      }

      const cart = userCarts.get(user.id) || [];
      const existingItem = cart.find(item => item.id === productId);

      if (existingItem) {
        existingItem.quantity += quantity;
      } else {
        cart.push({
          id: productId,
          ...product,
          quantity,
        });
      }

      userCarts.set(user.id, cart);
      const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

      res.writeHead(200);
      res.end(JSON.stringify({
        message: 'Producto agregado al carrito',
        items: cart,
        total,
        itemCount: cart.length,
      }));
      return;
    }

    if (pathname.match(/^\/v1\/cart\/items\//) && req.method === 'DELETE') {
      const user = Object.values(mockUsers)[0];
      const productId = pathname.split('/').pop();
      const cart = userCarts.get(user.id) || [];

      userCarts.set(user.id, cart.filter(item => item.id !== productId));
      const updatedCart = userCarts.get(user.id);
      const total = updatedCart.reduce((sum, item) => sum + item.price * item.quantity, 0);

      res.writeHead(200);
      res.end(JSON.stringify({
        message: 'Producto removido del carrito',
        items: updatedCart,
        total,
        itemCount: updatedCart.length,
      }));
      return;
    }

    if (pathname.match(/^\/v1\/cart\/items\//) && req.method === 'PATCH') {
      const user = Object.values(mockUsers)[0];
      const productId = pathname.split('/').pop();
      const body = await parseBody(req);
      const { quantity } = body;

      const cart = userCarts.get(user.id) || [];
      const item = cart.find(i => i.id === productId);

      if (!item) {
        res.writeHead(404);
        res.end(JSON.stringify({ message: 'Item no encontrado en carrito' }));
        return;
      }

      if (quantity <= 0) {
        userCarts.set(user.id, cart.filter(i => i.id !== productId));
      } else {
        item.quantity = quantity;
      }

      const updatedCart = userCarts.get(user.id);
      const total = updatedCart.reduce((sum, i) => sum + i.price * i.quantity, 0);

      res.writeHead(200);
      res.end(JSON.stringify({
        message: 'Carrito actualizado',
        items: updatedCart,
        total,
        itemCount: updatedCart.length,
      }));
      return;
    }

    // ── ORDERS ENDPOINTS ────────────────────────────────────
    if (pathname === '/v1/orders' && req.method === 'POST') {
      const user = Object.values(mockUsers)[0];
      const body = await parseBody(req);
      const { items, total, userLocation, scheduledDelivery } = body;

      if (!items || items.length === 0) {
        res.writeHead(400);
        res.end(JSON.stringify({ message: 'El carrito está vacío' }));
        return;
      }

      // Asignar dark store más cercano
      const nearestStore = userLocation 
        ? findNearestStore(userLocation.lat, userLocation.lng)
        : Object.values(mockDarkStores)[0]; // Default al primer store

      const orderId = `order-${Date.now()}`;
      
      // Calcular fecha de entrega
      let estimatedDelivery = new Date(Date.now());
      if (scheduledDelivery) {
        estimatedDelivery = new Date(scheduledDelivery);
      } else {
        // Mismo día (si es antes de las 2 PM), sino mañana
        const now = new Date();
        if (now.getHours() < 14) {
          // Hoy en 4-6 horas
          estimatedDelivery = new Date(Date.now() + 5 * 60 * 60 * 1000);
        } else {
          // Mañana 9-11 AM
          estimatedDelivery = new Date(Date.now() + 24 * 60 * 60 * 1000);
          estimatedDelivery.setHours(9, 0, 0, 0);
        }
      }

      const newOrder = {
        id: orderId,
        userId: user.id,
        items,
        total,
        status: 'pending',
        darkStore: nearestStore,
        scheduledDelivery: scheduledDelivery || null,
        createdAt: new Date().toISOString(),
        estimatedDelivery: estimatedDelivery.toISOString(),
        sameDay: !scheduledDelivery,
      };

      const orders = userOrders.get(user.id) || [];
      orders.push(newOrder);
      userOrders.set(user.id, orders);

      // Limpiar carrito
      userCarts.set(user.id, []);

      res.writeHead(201);
      res.end(JSON.stringify({
        message: 'Orden creada exitosamente',
        order: newOrder,
      }));
      return;
    }

    if (pathname === '/v1/orders' && req.method === 'GET') {
      const user = Object.values(mockUsers)[0];
      const orders = userOrders.get(user.id) || [];

      res.writeHead(200);
      res.end(JSON.stringify({ orders }));
      return;
    }

    if (pathname.match(/^\/v1\/orders\//) && req.method === 'GET') {
      const user = Object.values(mockUsers)[0];
      const orderId = pathname.split('/').pop();
      const orders = userOrders.get(user.id) || [];
      const order = orders.find(o => o.id === orderId);

      if (!order) {
        res.writeHead(404);
        res.end(JSON.stringify({ message: 'Orden no encontrada' }));
        return;
      }

      res.writeHead(200);
      res.end(JSON.stringify({ order }));
      return;
    }

    // ── PROFILE ENDPOINTS ───────────────────────────────────
    if (pathname === '/v1/profile' && req.method === 'GET') {
      const user = Object.values(mockUsers)[0];
      res.writeHead(200);
      res.end(JSON.stringify({ user }));
      return;
    }

    if (pathname === '/v1/profile' && req.method === 'PATCH') {
      const user = Object.values(mockUsers)[0];
      const body = await parseBody(req);

      // Actualizar datos del usuario
      if (body.name) user.name = body.name;
      if (body.phone) user.phone = body.phone;
      if (body.address) user.address = body.address;
      if (body.city) user.city = body.city;

      res.writeHead(200);
      res.end(JSON.stringify({
        message: 'Perfil actualizado exitosamente',
        user,
      }));
      return;
    }

    if (pathname === '/v1/profile/change-password' && req.method === 'POST') {
      const user = Object.values(mockUsers)[0];
      const body = await parseBody(req);
      const { currentPassword, newPassword } = body;

      if (!currentPassword || !newPassword) {
        res.writeHead(400);
        res.end(JSON.stringify({ message: 'Contraseña actual y nueva requeridas' }));
        return;
      }

      // En desarrollo, aceptar cualquier contraseña
      res.writeHead(200);
      res.end(JSON.stringify({
        message: 'Contraseña cambiada exitosamente',
      }));
      return;
    }

    // 404 para rutas no encontradas
    res.writeHead(404);
    res.end(JSON.stringify({ message: 'Ruta no encontrada' }));
  } catch (err) {
    console.error('Error:', err);
    res.writeHead(500);
    res.end(JSON.stringify({ message: 'Error del servidor' }));
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔════════════════════════════════════════╗
║  🍎 Food Loop Backend Mock (Dev)      ║
║  Escuchando en http://0.0.0.0:${PORT}     ║
╚════════════════════════════════════════╝

📝 Usuarios de prueba:
  🛒 Consumidor: consumer@example.com (cualquier contraseña)
  🌾 Productor: producer@example.com
  🚴 Repartidor: driver@example.com
  👑 Admin: admin@example.com

🛠️  Endpoints disponibles:
  GET    /v1/products
  GET    /v1/cart
  POST   /v1/cart/items
  DELETE /v1/cart/items/:productId
  PATCH  /v1/cart/items/:productId
  POST   /v1/orders
  GET    /v1/orders
  GET    /v1/orders/:orderId
  GET    /v1/profile
  PATCH  /v1/profile
  POST   /v1/profile/change-password
  `);
});
