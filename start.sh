#!/bin/bash

# Script para iniciar Food Loop PWA en desarrollo
# Inicia el backend mock y frontend Vite en background

echo "🍎 Food Loop — Iniciando desarrollo..."
echo ""

# Colores
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Obtener el directorio del script
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

# Verificar si ya hay procesos corriendo
if lsof -i :4000 > /dev/null 2>&1; then
  echo "⚠️  Puerto 4000 (backend) ya está en uso. Deteniendo..."
  pkill -f "node backend-mock.js"
  sleep 1
fi

if lsof -i :3001 > /dev/null 2>&1; then
  echo "⚠️  Puerto 3001 (frontend) ya está en uso. Deteniendo..."
  pkill -f "vite"
  sleep 1
fi

# Iniciar backend mock en background
echo -e "${GREEN}✓${NC} Iniciando backend mock en puerto 4000..."
node backend-mock.js &
BACKEND_PID=$!
sleep 2

# Iniciar frontend en background
echo -e "${GREEN}✓${NC} Iniciando frontend en puerto 3001..."
npm run dev &
FRONTEND_PID=$!

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✨ Food Loop está listo!${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "🌐 Frontend: http://127.0.0.1:3001"
echo "🔌 Backend:  http://127.0.0.1:4000"
echo ""
echo "📧 Usuarios de prueba:"
echo "   🛒 consumer@example.com (consumidor)"
echo "   🌾 producer@example.com (productor)"
echo "   🚴 driver@example.com (repartidor)"
echo "   👑 admin@example.com (administrador)"
echo ""
echo "Contraseña: cualquiera"
echo ""
echo "Para detener: Presiona Ctrl+C"
echo ""

# Esperar a Ctrl+C
wait
