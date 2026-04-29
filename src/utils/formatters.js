/**
 * Utilidades para formateo consistente en la aplicación
 */

/**
 * Formatea un número como moneda (Pesos Mexicanos - MXN)
 * @param {number} amount - Cantidad a formatear
 * @returns {string} - Cantidad formateada (ej. $1,250.00)
 */
export const formatCurrency = (amount) => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
};

/**
 * Formatea una fecha y hora al estándar local
 * @param {string|Date} date - Fecha a formatear
 * @returns {string} - Fecha formateada (ej. 15 de oct, 14:30)
 */
export const formatDateTime = (date) => {
  const d = new Date(date);
  return d.toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Formatea solo la fecha
 * @param {string|Date} date - Fecha a formatear
 * @returns {string} - Fecha formateada (ej. 15 de oct de 2023)
 */
export const formatDate = (date) => {
  const d = new Date(date);
  return d.toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

/**
 * Formatea minutos en una cadena legible de horas y minutos
 * @param {number} minutes - Minutos totales
 * @returns {string} - Tiempo formateado (ej. 1h 15m o 45 min)
 */
export const formatTime = (minutes) => {
  const mins = Number(minutes) || 0;
  if (mins < 60) return `${mins} min`;
  
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};
