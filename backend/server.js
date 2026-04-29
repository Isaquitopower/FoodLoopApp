/**
 * ================================================================
 * Food Loop — Backend API (Node.js + Express)
 * Arquitectura de referencia con seguridad production-ready
 * ================================================================
 *
 * Stack: Node.js · Express · PostgreSQL + PostGIS · JWT · bcrypt
 *
 * Para ejecutar:
 *   npm install
 *   cp .env.example .env   # configurar variables
 *   npm run db:migrate
 *   npm start
 * ================================================================
 */

// ── Dependencias ─────────────────────────────────────────────
const express       = require('express');
const helmet        = require('helmet');
const cors          = require('cors');
const rateLimit     = require('express-rate-limit');
const slowDown      = require('express-slow-down');
const morgan        = require('morgan');
const compression   = require('compression');
const jwt           = require('jsonwebtoken');
const bcrypt        = require('bcryptjs');
const { body, param, query, validationResult } = require('express-validator');
const { Pool }      = require('pg');
const winston       = require('winston');
const crypto        = require('crypto');
const nodemailer    = require('nodemailer');

// ── Environment Variables ────────────────────────────────────
// NUNCA hardcodear credenciales. Usar variables de entorno.
const {
  PORT           = 4000,
  NODE_ENV       = 'development',
  DATABASE_URL,
  JWT_SECRET,             // min 32 chars aleatorio
  JWT_REFRESH_SECRET,     // diferente al JWT_SECRET
  JWT_EXPIRES_IN         = '15m',
  JWT_REFRESH_EXPIRES_IN = '7d',
  BCRYPT_ROUNDS          = 12,
  SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS,
  FRONTEND_URL           = 'https://app.foodloop.mx',
  ALLOWED_ORIGINS        = 'https://app.foodloop.mx,https://foodloop.mx',
  ENCRYPT_KEY,            // 32 bytes para AES-256
} = process.env;

// Validar variables críticas
['JWT_SECRET', 'JWT_REFRESH_SECRET', 'DATABASE_URL', 'ENCRYPT_KEY'].forEach(key => {
  if (!process.env[key]) {
    console.error(`[SECURITY] Variable ${key} no configurada. Abortando.`);
    process.exit(1);
  }
});

// ── Logger ────────────────────────────────────────────────────
const logger = winston.createLogger({
  level: NODE_ENV === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log',   level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    ...(NODE_ENV !== 'production' ? [new winston.transports.Console({ format: winston.format.simple() })] : []),
  ],
});

// ── Database Pool ─────────────────────────────────────────────
const db = new Pool({
  connectionString: DATABASE_URL,
  ssl: NODE_ENV === 'production' ? { rejectUnauthorized: true } : false,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

db.on('error', (err) => logger.error('DB pool error', { error: err.message }));

// ── Data Encryption (AES-256-GCM) ────────────────────────────
// Para campos sensibles: teléfono, dirección exacta
const ALGO = 'aes-256-gcm';
const KEY  = Buffer.from(ENCRYPT_KEY, 'hex'); // 32 bytes

function encryptField(text) {
  const iv  = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGO, KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

function decryptField(encrypted) {
  const [ivHex, tagHex, data] = encrypted.split(':');
  const decipher = crypto.createDecipheriv(ALGO, KEY, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  let decrypted = decipher.update(data, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

// ── JWT Helpers ───────────────────────────────────────────────
function signAccessToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
    issuer: 'foodloop-api',
    audience: 'foodloop-app',
  });
}

function signRefreshToken(payload) {
  return jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN,
    issuer: 'foodloop-api',
    audience: 'foodloop-app',
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET, {
    issuer: 'foodloop-api',
    audience: 'foodloop-app',
  });
}

function verifyRefreshToken(token) {
  return jwt.verify(token, JWT_REFRESH_SECRET, {
    issuer: 'foodloop-api',
    audience: 'foodloop-app',
  });
}

// ── App Setup ─────────────────────────────────────────────────
const app = express();

// Seguridad de headers HTTP
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:  ["'self'"],
      scriptSrc:   ["'self'"],
      styleSrc:    ["'self'", 'https://fonts.googleapis.com'],
      fontSrc:     ["'self'", 'https://fonts.gstatic.com'],
      imgSrc:      ["'self'", 'data:', 'https:'],
      connectSrc:  ["'self'", 'https://api.foodloop.mx'],
      frameSrc:    ["'none'"],
      objectSrc:   ["'none'"],
    },
  },
  hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true },
}));

// CORS estricto
const allowedOrigins = ALLOWED_ORIGINS.split(',');
app.use(cors({
  origin: (origin, cb) => {
    if (NODE_ENV === 'development' || !origin || allowedOrigins.includes(origin)) cb(null, true);
    else cb(new Error(`Origen no permitido: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Requested-With'],
}));

app.use(compression());
app.use(express.json({ limit: '50kb' })); // Limitar payload para prevenir DoS
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// Deshabilitar X-Powered-By
app.disable('x-powered-by');

// HTTP request logging (sin datos sensibles)
app.use(morgan((tokens, req, res) => {
  // No loguear el body completo (puede contener contraseñas)
  return JSON.stringify({
    method: tokens.method(req, res),
    url:    tokens.url(req, res),
    status: tokens.status(req, res),
    ms:     tokens['response-time'](req, res),
    ip:     req.ip,
  });
}, { stream: { write: msg => logger.http(msg.trim()) } }));

// ── Rate Limiting ─────────────────────────────────────────────

// Rate limit global
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Intenta en 15 minutos.' },
  skip: (req) => req.ip === '127.0.0.1', // Skip localhost en dev
}));

// Rate limit estricto para auth (anti-brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10, // Máximo 10 intentos de login por 15 min por IP
  message: { error: 'Demasiados intentos de autenticación. Espera 15 minutos.' },
  skipSuccessfulRequests: true,
});

// Slow-down progresivo (añade delay después de 5 intentos)
const authSlowDown = slowDown({
  windowMs: 15 * 60 * 1000,
  delayAfter: 5,
  delayMs: (used) => (used - 5) * 500, // 500ms adicional por intento extra
});

// ── CSRF Token ────────────────────────────────────────────────
app.get('/api/v1/csrf-token', (req, res) => {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie('csrf_token', token, {
    httpOnly: false, // El cliente necesita leerlo
    secure: NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 3_600_000, // 1 hora
  });
  res.json({ csrfToken: token });
});

// ── Input Sanitization Middleware ─────────────────────────────
function sanitize(str) {
  if (typeof str !== 'string') return str;
  return str.trim().replace(/[<>&"'`]/g, c => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;',
    '"': '&quot;', "'": '&#x27;', '`': '&#x60;',
  }[c]));
}

function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    const sanitized = {};
    for (const [key, val] of Object.entries(req.body)) {
      sanitized[key] = typeof val === 'string' ? sanitize(val) : val;
    }
    req.body = sanitized;
  }
  next();
}
app.use(sanitizeBody);

// ── Validation Error Handler ──────────────────────────────────
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      error: 'Datos inválidos',
      fields: errors.array().map(e => ({ field: e.path, message: e.msg })),
    });
  }
  next();
}

// ── Auth Middleware ───────────────────────────────────────────
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token de autenticación requerido' });
    }

    const token = authHeader.slice(7);
    const payload = verifyAccessToken(token);

    // Verificar que el usuario existe y no fue revocado
    const result = await db.query(
      'SELECT id, name, email, role, verified, active FROM users WHERE id = $1 AND active = true',
      [payload.sub]
    );

    if (!result.rows[0]) {
      return res.status(401).json({ error: 'Usuario no encontrado o inactivo' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expirado', code: 'TOKEN_EXPIRED' });
    }
    logger.warn('Auth error', { error: err.message, ip: req.ip });
    return res.status(401).json({ error: 'Token inválido' });
  }
}

// RBAC — verifica que el usuario tenga el rol requerido
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      logger.warn('Unauthorized access attempt', {
        userId: req.user?.id, role: req.user?.role,
        requiredRoles: roles, path: req.path,
      });
      return res.status(403).json({ error: 'No tienes permiso para esta acción' });
    }
    next();
  };
}

// ── Email Service ─────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  host: SMTP_HOST, port: parseInt(SMTP_PORT || '587'),
  auth: { user: SMTP_USER, pass: SMTP_PASS },
  secure: SMTP_PORT === '465',
});

async function sendVerificationEmail(email, name, token) {
  const url = `${FRONTEND_URL}/verify-email?token=${token}`;
  await transporter.sendMail({
    from: `"Food Loop" <noreply@foodloop.mx>`,
    to: email,
    subject: '✅ Verifica tu cuenta en Food Loop',
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:24px">
        <h1 style="color:#2E7D32">¡Bienvenido a Food Loop, ${name}!</h1>
        <p>Haz clic en el siguiente enlace para verificar tu correo electrónico:</p>
        <a href="${url}" style="display:inline-block;padding:12px 24px;background:#F57C00;color:#fff;border-radius:50px;text-decoration:none;font-weight:bold">
          Verificar mi cuenta
        </a>
        <p style="color:#999;font-size:12px;margin-top:24px">
          Este enlace expira en 24 horas. Si no creaste esta cuenta, ignora este correo.
        </p>
      </div>
    `,
  });
}

async function sendPasswordResetEmail(email, token) {
  const url = `${FRONTEND_URL}/reset-password?token=${token}`;
  await transporter.sendMail({
    from: `"Food Loop" <noreply@foodloop.mx>`,
    to: email,
    subject: '🔐 Restablecer contraseña — Food Loop',
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:24px">
        <h2 style="color:#2E7D32">Restablecer contraseña</h2>
        <p>Recibimos una solicitud para restablecer tu contraseña.</p>
        <a href="${url}" style="display:inline-block;padding:12px 24px;background:#F57C00;color:#fff;border-radius:50px;text-decoration:none;font-weight:bold">
          Restablecer contraseña
        </a>
        <p style="color:#999;font-size:12px;margin-top:24px">
          Este enlace expira en 1 hora. Si no solicitaste esto, puedes ignorar este correo.
        </p>
      </div>
    `,
  });
}

// ════════════════════════════════════════════════════════
// ── API ROUTES ──────────────────────────────────────────
// ════════════════════════════════════════════════════════

const router = express.Router();

// ── Health Check ──────────────────────────────────────────────
router.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'error', message: 'Database unavailable' });
  }
});

// ── Development: Seed Products (SOLO EN DESARROLLO) ──────────
if (NODE_ENV === 'development') {
  router.post('/dev/seed-products', async (req, res) => {
    try {
      // Obtener almacén productor
      const producer = await db.query("SELECT id FROM users WHERE role = 'producer' LIMIT 1");
      if (!producer.rows.length) {
        return res.status(400).json({ error: 'No hay usuario productor disponible' });
      }
      
      const producerId = producer.rows[0].id;
      const products = [
        ['Jitomate Saladet', 'vegetables', 35, 45, 'kg', true],
        ['Lechuga Fresca', 'vegetables', 20, 35, 'pieza', true],
        ['Zanahoria', 'vegetables', 25, 28, 'kg', false],
        ['Cebolla Blanca', 'vegetables', 30, 50, 'kg', false],
        ['Papaya', 'fruits', 40, 18, 'pieza', true],
        ['Manzana Roja', 'fruits', 50, 42, 'kg', true],
        ['Plátano Chiapas', 'fruits', 25, 65, 'kg', false],
        ['Aguacate Hass', 'fruits', 80, 22, 'kg', true],
      ];

      const inserted = [];
      for (const [name, cat, price, stock, unit, organic] of products) {
        const result = await db.query(
          `INSERT INTO products (producer_id, name, category, price, stock, unit, location, expiry_date, organic, active)
           VALUES ($1, $2, $3, $4, $5, $6, ST_MakePoint(-93.115, 16.752), NOW() + INTERVAL '7 days', $7, true)
           RETURNING id, name, stock`,
          [producerId, name, cat, price, stock, unit, organic]
        );
        inserted.push(result.rows[0]);
      }
      
      res.json({ success: true, count: inserted.length, products: inserted });
    } catch (err) {
      logger.error('Seed error', { error: err.message });
      res.status(500).json({ error: err.message });
    }
  });
}

// ══════════════════════════════════════════════
// AUTH ROUTES
// ══════════════════════════════════════════════

// POST /auth/register
router.post('/auth/register',
  authLimiter, authSlowDown,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Nombre: 2–100 caracteres'),
    body('email').isEmail().normalizeEmail().withMessage('Email inválido'),
    body('password')
      .matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]).{8,}$/)
      .withMessage('Contraseña insegura'),
    body('passwordConfirm').custom((val, { req }) => val === req.body.password)
      .withMessage('Las contraseñas no coinciden'),
    body('role').isIn(['producer', 'consumer', 'driver']).withMessage('Rol inválido'),
    body('phone').optional().isMobilePhone().withMessage('Teléfono inválido'),
  ],
  validate,
  async (req, res) => {
    const { name, email, password, role, phone } = req.body;
    try {
      // Verificar email único
      const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        // Usar mensaje genérico para no revelar si el email existe (timing attack)
        return res.status(409).json({ error: 'No se pudo completar el registro. Verifica tus datos.' });
      }

      // Hash contraseña
      const passwordHash = await bcrypt.hash(password, parseInt(BCRYPT_ROUNDS));

      // Token de verificación (expiración 24h)
      const verifyToken     = crypto.randomBytes(32).toString('hex');
      const verifyTokenHash = crypto.createHash('sha256').update(verifyToken).digest('hex');
      const verifyExpires   = new Date(Date.now() + 24 * 3_600_000);

      // Encriptar datos sensibles
      const encryptedPhone = phone ? encryptField(phone) : null;

      const result = await db.query(`
        INSERT INTO users (name, email, password_hash, role, phone_encrypted,
                           verify_token_hash, verify_expires, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        RETURNING id
      `, [name, email, passwordHash, role, encryptedPhone, verifyTokenHash, verifyExpires]);

      // Enviar email (no bloquear respuesta)
      sendVerificationEmail(email, name, verifyToken).catch(err =>
        logger.error('Email send error', { error: err.message })
      );

      logger.info('New user registered', { userId: result.rows[0].id, role });
      res.status(201).json({ message: 'Cuenta creada. Revisa tu correo para verificar tu cuenta.' });

    } catch (err) {
      logger.error('Register error', { error: err.message });
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  }
);

// POST /auth/verify-email
router.post('/auth/verify-email',
  [body('token').isLength({ min: 64, max: 64 }).withMessage('Token inválido')],
  validate,
  async (req, res) => {
    const tokenHash = crypto.createHash('sha256').update(req.body.token).digest('hex');
    const result = await db.query(
      'SELECT id FROM users WHERE verify_token_hash = $1 AND verify_expires > NOW() AND verified = false',
      [tokenHash]
    );
    if (!result.rows[0]) {
      return res.status(400).json({ error: 'Token inválido o expirado' });
    }
    await db.query(
      'UPDATE users SET verified = true, verify_token_hash = NULL, verify_expires = NULL WHERE id = $1',
      [result.rows[0].id]
    );
    res.json({ message: 'Email verificado correctamente. Ya puedes iniciar sesión.' });
  }
);

// POST /auth/login
router.post('/auth/login',
  authLimiter, authSlowDown,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8, max: 128 }),
  ],
  validate,
  async (req, res) => {
    const { email, password } = req.body;
    try {
      const result = await db.query(
        'SELECT id, name, email, role, password_hash, verified, active FROM users WHERE email = $1',
        [email]
      );

      const user = result.rows[0];

      // Siempre hacer bcrypt.compare (timing attack mitigation)
      const dummyHash = '$2b$12$invalidhashfordummycomparison00000000000000000000';
      const passwordMatch = await bcrypt.compare(password, user?.password_hash || dummyHash);

      if (!user || !passwordMatch) {
        logger.warn('Failed login attempt', { email, ip: req.ip });
        return res.status(401).json({ error: 'Credenciales incorrectas' });
      }

      if (!user.verified) {
        return res.status(403).json({ error: 'Verifica tu correo electrónico antes de continuar', code: 'EMAIL_NOT_VERIFIED' });
      }
      if (!user.active) {
        return res.status(403).json({ error: 'Cuenta suspendida. Contacta soporte.', code: 'ACCOUNT_SUSPENDED' });
      }

      // Generar tokens
      const tokenPayload = { sub: user.id, role: user.role, name: user.name };
      const accessToken  = signAccessToken(tokenPayload);
      const refreshToken = signRefreshToken({ sub: user.id });

      // Guardar refresh token hash en DB (permite revocación)
      const refreshHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      await db.query(
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip, user_agent)
         VALUES ($1, $2, NOW() + INTERVAL '7 days', $3, $4)`,
        [user.id, refreshHash, req.ip, req.headers['user-agent']?.slice(0, 200)]
      );

      // Actualizar last_login
      await db.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

      logger.info('User logged in', { userId: user.id, role: user.role });

      // En producción: enviar refreshToken como httpOnly cookie
      res.cookie('refresh_token', refreshToken, {
        httpOnly: true,
        secure: NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 3_600_000,
        path: '/api/v1/auth',
      });

      res.json({
        accessToken,
        expiresIn: 15 * 60 * 1000,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      });

    } catch (err) {
      logger.error('Login error', { error: err.message });
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  }
);

// POST /auth/refresh
router.post('/auth/refresh', async (req, res) => {
  // En producción: leer de httpOnly cookie
  const token = req.cookies?.refresh_token || req.body.refreshToken;
  if (!token) return res.status(401).json({ error: 'Refresh token requerido' });

  try {
    const payload   = verifyRefreshToken(token);
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const stored = await db.query(
      'SELECT id, user_id FROM refresh_tokens WHERE token_hash = $1 AND expires_at > NOW() AND revoked = false',
      [tokenHash]
    );

    if (!stored.rows[0] || stored.rows[0].user_id !== payload.sub) {
      return res.status(401).json({ error: 'Refresh token inválido o expirado' });
    }

    const user = await db.query(
      'SELECT id, name, email, role FROM users WHERE id = $1 AND active = true',
      [payload.sub]
    );
    if (!user.rows[0]) return res.status(401).json({ error: 'Usuario no encontrado' });

    const newAccessToken  = signAccessToken({ sub: user.rows[0].id, role: user.rows[0].role, name: user.rows[0].name });
    const newRefreshToken = signRefreshToken({ sub: user.rows[0].id });

    // Rotar refresh token (invalidar el anterior)
    await db.query('UPDATE refresh_tokens SET revoked = true WHERE id = $1', [stored.rows[0].id]);
    const newHash = crypto.createHash('sha256').update(newRefreshToken).digest('hex');
    await db.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip)
       VALUES ($1, $2, NOW() + INTERVAL '7 days', $3)`,
      [user.rows[0].id, newHash, req.ip]
    );

    res.cookie('refresh_token', newRefreshToken, {
      httpOnly: true, secure: NODE_ENV === 'production',
      sameSite: 'strict', maxAge: 7 * 24 * 3_600_000, path: '/api/v1/auth',
    });

    res.json({ accessToken: newAccessToken, expiresIn: 15 * 60 * 1000 });
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
});

// POST /auth/logout
router.post('/auth/logout', authenticate, async (req, res) => {
  const token = req.cookies?.refresh_token || req.body.refreshToken;
  if (token) {
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    await db.query('UPDATE refresh_tokens SET revoked = true WHERE token_hash = $1', [hash]);
  }
  res.clearCookie('refresh_token', { path: '/api/v1/auth' });
  logger.info('User logged out', { userId: req.user.id });
  res.json({ message: 'Sesión cerrada' });
});

// GET /auth/me
router.get('/auth/me', authenticate, (req, res) => {
  const { id, name, email, role, verified } = req.user;
  res.json({ user: { id, name, email, role, verified } });
});

// POST /auth/forgot-password
router.post('/auth/forgot-password',
  authLimiter,
  [body('email').isEmail().normalizeEmail()],
  validate,
  async (req, res) => {
    const { email } = req.body;
    // Siempre responder igual (no revelar si el email existe)
    res.json({ message: 'Si ese correo existe, recibirás un enlace para restablecer tu contraseña.' });
    try {
      const user = await db.query('SELECT id, name FROM users WHERE email = $1 AND active = true', [email]);
      if (!user.rows[0]) return;
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetHash  = crypto.createHash('sha256').update(resetToken).digest('hex');
      await db.query(
        'UPDATE users SET reset_token_hash = $1, reset_expires = NOW() + INTERVAL \'1 hour\' WHERE id = $2',
        [resetHash, user.rows[0].id]
      );
      await sendPasswordResetEmail(email, resetToken);
    } catch (err) {
      logger.error('Forgot password error', { error: err.message });
    }
  }
);

// ══════════════════════════════════════════════
// PRODUCTS ROUTES (PostgreSQL + PostGIS)
// ══════════════════════════════════════════════

// GET /products — búsqueda con filtros geoespaciales
router.get('/products',
  authenticate,
  [
    query('lat').optional().isFloat({ min: -90,  max: 90  }),
    query('lng').optional().isFloat({ min: -180, max: 180 }),
    query('radius').optional().isInt({ min: 1, max: 100 }),
    query('category').optional().isAlpha(),
    query('maxPrice').optional().isFloat({ min: 0 }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validate,
  async (req, res) => {
    const { lat, lng, radius = 20, category, maxPrice, page = 1, limit = 20, search } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    try {
      let query = `
        SELECT p.id, p.name, p.category, p.price, p.stock, p.unit,
               p.expiry_date, p.organic, p.image_url,
               u.name AS producer_name,
               ST_X(p.location::geometry) AS lng,
               ST_Y(p.location::geometry) AS lat,
               ROUND(ST_Distance(p.location, ST_MakePoint($1, $2)::geography) / 1000, 2) AS dist_km
        FROM products p
        JOIN users u ON u.id = p.producer_id
        WHERE p.active = true AND p.stock > 0
      `;
      const params = [parseFloat(lng || -93.115), parseFloat(lat || 16.753)];
      let paramIdx = 3;

      if (lat && lng) {
        query += ` AND ST_DWithin(p.location, ST_MakePoint($1, $2)::geography, $${paramIdx} * 1000)`;
        params.push(parseInt(radius));
        paramIdx++;
      }
      if (category) {
        query += ` AND p.category = $${paramIdx}`;
        params.push(sanitize(category));
        paramIdx++;
      }
      if (maxPrice) {
        query += ` AND p.price <= $${paramIdx}`;
        params.push(parseFloat(maxPrice));
        paramIdx++;
      }
      if (search) {
        query += ` AND (p.name ILIKE $${paramIdx} OR u.name ILIKE $${paramIdx})`;
        params.push(`%${sanitize(search).slice(0, 50)}%`);
        paramIdx++;
      }

      query += ` ORDER BY dist_km ASC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
      params.push(parseInt(limit), offset);

      const result = await db.query(query, params);
      res.json({ products: result.rows, page: parseInt(page), limit: parseInt(limit) });
    } catch (err) {
      logger.error('Products query error', { error: err.message });
      res.status(500).json({ error: 'Error al obtener productos' });
    }
  }
);

// POST /products — crear producto (solo productores)
router.post('/products',
  authenticate,
  requireRole('producer'),
  [
    body('name').trim().isLength({ min: 2, max: 100 }),
    body('category').trim().isAlpha().isLength({ max: 50 }),
    body('price').isFloat({ min: 0.01, max: 99999 }),
    body('stock').isFloat({ min: 0 }),
    body('unit').isIn(['kg', 'g', 'lt', 'pieza', 'manojo']),
    body('lat').isFloat({ min: -90, max: 90 }),
    body('lng').isFloat({ min: -180, max: 180 }),
    body('expiryDate').isISO8601().toDate(),
    body('organic').optional().isBoolean(),
  ],
  validate,
  async (req, res) => {
    const { name, category, price, stock, unit, lat, lng, expiryDate, organic } = req.body;
    try {
      const result = await db.query(`
        INSERT INTO products (producer_id, name, category, price, stock, unit,
                              location, expiry_date, organic, active, created_at)
        VALUES ($1, $2, $3, $4, $5, $6,
                ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography,
                $9, $10, true, NOW())
        RETURNING id
      `, [req.user.id, name, category, price, stock, unit, lng, lat, expiryDate, !!organic]);

      logger.info('Product created', { productId: result.rows[0].id, producerId: req.user.id });
      res.status(201).json({ id: result.rows[0].id, message: 'Producto publicado' });
    } catch (err) {
      logger.error('Create product error', { error: err.message });
      res.status(500).json({ error: 'Error al crear producto' });
    }
  }
);

// ══════════════════════════════════════════════
// ORDERS ROUTES
// ══════════════════════════════════════════════

// POST /orders
router.post('/orders',
  authenticate,
  requireRole('consumer'),
  [
    body('items').isArray({ min: 1 }),
    body('items.*.productId').isInt(),
    body('items.*.quantity').isFloat({ min: 0.1 }),
    body('deliveryAddress').trim().isLength({ min: 5, max: 300 }),
    body('deliveryLat').isFloat({ min: -90,  max: 90 }),
    body('deliveryLng').isFloat({ min: -180, max: 180 }),
    body('scheduledAt').optional().isISO8601(),
  ],
  validate,
  async (req, res) => {
    const { items, deliveryAddress, deliveryLat, deliveryLng, scheduledAt } = req.body;
    const client = await db.connect();
    try {
      await client.query('BEGIN');

      let total = 0;
      const orderItems = [];

      for (const item of items) {
        const product = await client.query(
          'SELECT id, name, price, stock, producer_id FROM products WHERE id = $1 AND active = true FOR UPDATE',
          [item.productId]
        );
        if (!product.rows[0]) throw new Error(`Producto ${item.productId} no encontrado`);
        if (product.rows[0].stock < item.quantity) throw new Error(`Stock insuficiente: ${product.rows[0].name}`);

        const subtotal = product.rows[0].price * item.quantity;
        total += subtotal;
        orderItems.push({ ...product.rows[0], quantity: item.quantity, subtotal });

        // Reducir stock
        await client.query(
          'UPDATE products SET stock = stock - $1 WHERE id = $2',
          [item.quantity, item.productId]
        );
      }

      // Encriptar dirección
      const encryptedAddress = encryptField(deliveryAddress);

      const order = await client.query(`
        INSERT INTO orders (consumer_id, status, total, delivery_address_encrypted,
                            delivery_location, scheduled_at, created_at)
        VALUES ($1, 'pending', $2, $3,
                ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography,
                $6, NOW())
        RETURNING id
      `, [req.user.id, total, encryptedAddress, deliveryLng, deliveryLat, scheduledAt || null]);

      const orderId = order.rows[0].id;

      for (const item of orderItems) {
        await client.query(
          'INSERT INTO order_items (order_id, product_id, producer_id, quantity, unit_price, subtotal) VALUES ($1, $2, $3, $4, $5, $6)',
          [orderId, item.id, item.producer_id, item.quantity, item.price, item.subtotal]
        );
      }

      await client.query('COMMIT');
      logger.info('Order created', { orderId, consumerId: req.user.id, total });
      res.status(201).json({ orderId, total, message: 'Pedido creado exitosamente' });

    } catch (err) {
      await client.query('ROLLBACK');
      logger.error('Create order error', { error: err.message });
      res.status(400).json({ error: err.message || 'Error al crear pedido' });
    } finally {
      client.release();
    }
  }
);

// GET /orders — historial del usuario autenticado
router.get('/orders', authenticate, async (req, res) => {
  try {
    const field = ['consumer', 'driver'].includes(req.user.role) ? `${req.user.role}_id` : 'consumer_id';
    const result = await db.query(
      `SELECT o.id, o.status, o.total, o.created_at, o.scheduled_at,
              d.name AS driver_name,
              json_agg(json_build_object('name', p.name, 'qty', oi.quantity, 'price', oi.unit_price)) AS items
       FROM orders o
       LEFT JOIN users d ON d.id = o.driver_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE o.${field} = $1
       GROUP BY o.id, d.name
       ORDER BY o.created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json({ orders: result.rows });
  } catch (err) {
    logger.error('Get orders error', { error: err.message });
    res.status(500).json({ error: 'Error al obtener pedidos' });
  }
});

// ══════════════════════════════════════════════
// ADMIN ROUTES
// ══════════════════════════════════════════════

// GET /admin/metrics
router.get('/admin/metrics',
  authenticate,
  requireRole('admin'),
  async (req, res) => {
    try {
      const [revenue, orders, users, drivers] = await Promise.all([
        db.query("SELECT COALESCE(SUM(total),0) AS total FROM orders WHERE created_at > NOW() - INTERVAL '30 days'"),
        db.query("SELECT COUNT(*) FILTER (WHERE status NOT IN ('delivered','cancelled')) AS active, COUNT(*) AS total FROM orders WHERE DATE(created_at) = CURRENT_DATE"),
        db.query("SELECT role, COUNT(*) FROM users WHERE active = true GROUP BY role"),
        db.query("SELECT COUNT(*) FILTER (WHERE available = true) AS online FROM drivers"),
      ]);
      res.json({
        revenue:      parseFloat(revenue.rows[0].total),
        activeOrders: parseInt(orders.rows[0].active),
        totalOrders:  parseInt(orders.rows[0].total),
        usersByRole:  users.rows,
        onlineDrivers: parseInt(drivers.rows[0]?.online || 0),
      });
    } catch (err) {
      logger.error('Admin metrics error', { error: err.message });
      res.status(500).json({ error: 'Error al obtener métricas' });
    }
  }
);

// ── Mount router ──────────────────────────────────────────────
app.use('/api/v1', router);

// ── 404 ───────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// ── Global Error Handler ──────────────────────────────────────
app.use((err, req, res, next) => {
  // No exponer detalles internos en producción
  const message = NODE_ENV === 'production' ? 'Error interno del servidor' : err.message;
  logger.error('Unhandled error', { error: err.message, stack: err.stack, path: req.path });
  res.status(err.status || 500).json({ error: message });
});

// ── Start ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  logger.info(`🌿 Food Loop API corriendo en puerto ${PORT} [${NODE_ENV}]`);
});

module.exports = app; // Para tests
