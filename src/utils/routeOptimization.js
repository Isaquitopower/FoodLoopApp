/**
 * Food Loop — Route Optimization Engine
 * Implementa Dijkstra + A* para asignación óptima de rutas de entrega
 * y batching de múltiples pedidos por repartidor
 */

// ── Haversine Distance (km entre dos coords GPS) ──────────────
export function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radio Tierra en km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg) { return (deg * Math.PI) / 180; }

// ── Graph node con coordenadas ─────────────────────────────────
class GeoNode {
  constructor(id, lat, lng, label = '') {
    this.id = id; this.lat = lat; this.lng = lng; this.label = label;
  }
}

// ── Priority Queue (Min-Heap) para Dijkstra / A* ───────────────
class MinHeap {
  constructor() { this.heap = []; }

  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }

  pop() {
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }

  get size() { return this.heap.length; }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.heap[parent].priority <= this.heap[i].priority) break;
      [this.heap[parent], this.heap[i]] = [this.heap[i], this.heap[parent]];
      i = parent;
    }
  }

  _sinkDown(i) {
    const n = this.heap.length;
    while (true) {
      let min = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.heap[l].priority < this.heap[min].priority) min = l;
      if (r < n && this.heap[r].priority < this.heap[min].priority) min = r;
      if (min === i) break;
      [this.heap[min], this.heap[i]] = [this.heap[i], this.heap[min]];
      i = min;
    }
  }
}

// ── Dijkstra ──────────────────────────────────────────────────
/**
 * @param {Map<string, Array<{to: string, weight: number}>>} graph  grafo de adyacencia
 * @param {string} start  nodo origen
 * @param {string} end    nodo destino
 * @returns {{ dist: number, path: string[] }}
 */
export function dijkstra(graph, start, end) {
  const dist   = new Map();
  const prev   = new Map();
  const pq     = new MinHeap();
  const visited = new Set();

  for (const node of graph.keys()) dist.set(node, Infinity);
  dist.set(start, 0);
  pq.push({ id: start, priority: 0 });

  while (pq.size > 0) {
    const { id: u } = pq.pop();
    if (visited.has(u)) continue;
    visited.add(u);
    if (u === end) break;

    for (const { to: v, weight } of (graph.get(u) || [])) {
      if (visited.has(v)) continue;
      const alt = dist.get(u) + weight;
      if (alt < dist.get(v)) {
        dist.set(v, alt);
        prev.set(v, u);
        pq.push({ id: v, priority: alt });
      }
    }
  }

  // Reconstruir camino
  const path = [];
  let cur = end;
  while (cur) { path.unshift(cur); cur = prev.get(cur); }
  return { dist: dist.get(end) ?? Infinity, path: path[0] === start ? path : [] };
}

// ── A* ────────────────────────────────────────────────────────
/**
 * @param {Map<string, GeoNode>} nodes        mapa id → GeoNode
 * @param {Map<string, Array<{to: string, weight: number}>>} graph
 * @param {string} start
 * @param {string} end
 * @returns {{ dist: number, path: string[] }}
 */
export function aStar(nodes, graph, start, end) {
  const endNode  = nodes.get(end);
  const heuristic = (id) => {
    const n = nodes.get(id);
    if (!n || !endNode) return 0;
    return haversineDistance(n.lat, n.lng, endNode.lat, endNode.lng);
  };

  const gScore = new Map();
  const fScore = new Map();
  const prev   = new Map();
  const openSet = new MinHeap();
  const closedSet = new Set();

  for (const id of nodes.keys()) { gScore.set(id, Infinity); fScore.set(id, Infinity); }
  gScore.set(start, 0);
  fScore.set(start, heuristic(start));
  openSet.push({ id: start, priority: fScore.get(start) });

  while (openSet.size > 0) {
    const { id: current } = openSet.pop();
    if (closedSet.has(current)) continue;
    if (current === end) {
      const path = [];
      let c = end;
      while (c) { path.unshift(c); c = prev.get(c); }
      return { dist: gScore.get(end), path };
    }

    closedSet.add(current);

    for (const { to: neighbor, weight } of (graph.get(current) || [])) {
      if (closedSet.has(neighbor)) continue;
      const tentativeG = gScore.get(current) + weight;
      if (tentativeG < gScore.get(neighbor)) {
        prev.set(neighbor, current);
        gScore.set(neighbor, tentativeG);
        const f = tentativeG + heuristic(neighbor);
        fScore.set(neighbor, f);
        openSet.push({ id: neighbor, priority: f });
      }
    }
  }

  return { dist: Infinity, path: [] };
}

// ── Build Geo Graph ───────────────────────────────────────────
/**
 * Construye un grafo completo conectando todos los nodos con pesos = distancia haversine
 * Útil cuando no hay un grafo de calles disponible (fallback)
 */
export function buildGeoGraph(nodeList) {
  const nodes = new Map();
  const graph = new Map();

  for (const n of nodeList) {
    const node = new GeoNode(n.id, n.lat, n.lng, n.label);
    nodes.set(n.id, node);
    graph.set(n.id, []);
  }

  for (const a of nodeList) {
    for (const b of nodeList) {
      if (a.id === b.id) continue;
      const w = haversineDistance(a.lat, a.lng, b.lat, b.lng);
      graph.get(a.id).push({ to: b.id, weight: w });
    }
  }

  return { nodes, graph };
}

// ── Nearest Neighbor TSP (Heurística para múltiples entregas) ─
/**
 * Resuelve aproximadamente el TSP para una ruta de repartidor con múltiples paradas
 * @param {GeoNode} start         nodo de origen (dark store)
 * @param {GeoNode[]} deliveries  lista de destinos
 * @returns {{ order: GeoNode[], totalDistance: number }}
 */
export function nearestNeighborTSP(start, deliveries) {
  const remaining = [...deliveries];
  const route = [start];
  let totalDist = 0;
  let current = start;

  while (remaining.length > 0) {
    let minDist = Infinity;
    let nearest = null;
    let nearestIdx = -1;

    for (let i = 0; i < remaining.length; i++) {
      const d = haversineDistance(current.lat, current.lng, remaining[i].lat, remaining[i].lng);
      if (d < minDist) { minDist = d; nearest = remaining[i]; nearestIdx = i; }
    }

    route.push(nearest);
    totalDist += minDist;
    current = nearest;
    remaining.splice(nearestIdx, 1);
  }

  // Regresar al origen
  totalDist += haversineDistance(current.lat, current.lng, start.lat, start.lng);

  return { order: route, totalDistance: totalDist };
}

// ── Assign Drivers to Orders ──────────────────────────────────
/**
 * Asigna automáticamente repartidores disponibles a pedidos pendientes
 * basándose en: geolocalización, disponibilidad y distancia a dark stores
 *
 * @param {Array} orders    Pedidos pendientes { id, lat, lng, priority }
 * @param {Array} drivers   Repartidores activos { id, lat, lng, maxOrders, currentOrders }
 * @param {Array} darkStores Dark stores { id, lat, lng, inventory }
 * @returns {Map<string, { driver, ordersAssigned, route }>}
 */
export function assignDriversToOrders(orders, drivers, darkStores) {
  const assignments = new Map();
  const unassigned  = [...orders].sort((a, b) => (b.priority || 0) - (a.priority || 0));
  const available   = drivers.filter(d => d.available && d.currentOrders < d.maxOrders);

  if (available.length === 0 || unassigned.length === 0) {
    return { assignments, unassigned };
  }

  // Fase 1: Asignar cada pedido al repartidor disponible más cercano
  for (const order of unassigned) {
    let bestDriver = null;
    let bestScore  = Infinity;

    for (const driver of available) {
      if (driver.currentOrders >= driver.maxOrders) continue;

      const driverDist = haversineDistance(driver.lat, driver.lng, order.lat, order.lng);

      // Penalización por carga actual (más pedidos = score peor)
      const loadFactor = 1 + (driver.currentOrders / driver.maxOrders) * 0.5;
      const score = driverDist * loadFactor;

      if (score < bestScore) { bestScore = score; bestDriver = driver; }
    }

    if (bestDriver) {
      if (!assignments.has(bestDriver.id)) {
        assignments.set(bestDriver.id, { driver: bestDriver, ordersAssigned: [], route: null });
      }
      assignments.get(bestDriver.id).ordersAssigned.push(order);
      bestDriver.currentOrders += 1;
    }
  }

  // Fase 2: Optimizar rutas de cada repartidor asignado
  for (const [driverId, assignment] of assignments) {
    const { driver, ordersAssigned } = assignment;

    // Encontrar dark store más cercana al primer pedido
    let nearestStore = null;
    let minStoreDist = Infinity;
    for (const store of darkStores) {
      const d = haversineDistance(driver.lat, driver.lng, store.lat, store.lng);
      if (d < minStoreDist) { minStoreDist = d; nearestStore = store; }
    }

    const startNode = new GeoNode('start', driver.lat, driver.lng, 'Repartidor');
    const deliveryNodes = ordersAssigned.map(o =>
      new GeoNode(o.id, o.lat, o.lng, `Pedido #${o.id}`)
    );

    const { order: optimizedOrder, totalDistance } = nearestNeighborTSP(startNode, deliveryNodes);

    assignment.route = {
      darkStore:      nearestStore,
      stops:          optimizedOrder,
      totalDistanceKm: Math.round(totalDistance * 10) / 10,
      estimatedMinutes: Math.round(totalDistance / 25 * 60), // ~25 km/h promedio urbano
    };
  }

  return { assignments, unassigned: [] };
}

// ── Batch Delivery Optimizer ──────────────────────────────────
/**
 * Agrupa pedidos cercanos en batches para un mismo repartidor
 * @param {Array} orders   { id, lat, lng }
 * @param {number} maxBatchDistanceKm  Radio máximo para agrupar
 * @param {number} maxBatchSize        Pedidos máx por batch
 */
export function batchOrders(orders, maxBatchDistanceKm = 2, maxBatchSize = 5) {
  const batches = [];
  const assigned = new Set();

  for (let i = 0; i < orders.length; i++) {
    if (assigned.has(i)) continue;
    const batch = [orders[i]];
    assigned.add(i);

    for (let j = i + 1; j < orders.length && batch.length < maxBatchSize; j++) {
      if (assigned.has(j)) continue;
      const dist = haversineDistance(orders[i].lat, orders[i].lng, orders[j].lat, orders[j].lng);
      if (dist <= maxBatchDistanceKm) {
        batch.push(orders[j]);
        assigned.add(j);
      }
    }

    batches.push(batch);
  }

  return batches;
}

// ── Expiring Soon Prioritization ──────────────────────────────
/**
 * Prioriza productos próximos a caducar para moverlos primero
 * @param {Array} products  { id, expiryDate, stock, ... }
 * @returns {Array} productos ordenados por urgencia
 */
export function prioritizeExpiringProducts(products) {
  const now = Date.now();
  return products
    .map(p => ({
      ...p,
      daysLeft: Math.max(0, Math.floor((new Date(p.expiryDate) - now) / 86_400_000)),
    }))
    .sort((a, b) => {
      // Primero los que caducan más pronto
      if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
      // Si igual, los de mayor stock (más urgente mover)
      return b.stock - a.stock;
    });
}

// ── Smart Recommendations ──────────────────────────────────────
/**
 * Recomienda productos basándose en:
 * 1. Cercanía al consumidor
 * 2. Stock elevado (exceso a liquidar)
 * 3. Próximos a caducar
 */
export function getSmartRecommendations(products, consumerLat, consumerLng, limit = 10) {
  const now = Date.now();
  const scored = products.map(p => {
    const distKm    = haversineDistance(consumerLat, consumerLng, p.producerLat, p.producerLng);
    const daysLeft  = Math.max(1, Math.floor((new Date(p.expiryDate) - now) / 86_400_000));
    const stockScore = Math.min(p.stock / 100, 1); // Normalizado 0-1

    // Score: más cerca, más stock, más próximo a caducar = score más alto
    const score = (1 / distKm) * 3 + stockScore * 2 + (1 / daysLeft) * 5;

    return { ...p, distKm: Math.round(distKm * 10) / 10, daysLeft, score };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
