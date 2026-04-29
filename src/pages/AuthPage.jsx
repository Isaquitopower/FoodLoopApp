/**
 * Food Loop PWA — Auth Page
 * Login / Registro con validación, feedback visual y seguridad
 */

import React, { useState, useRef } from 'react';
import { useAuth, validateEmail, validatePassword, ROLES } from '../contexts/AuthContext.jsx';

const ROLE_OPTIONS = [
  { value: ROLES.CONSUMER,  label: '🛒 Consumidor',  desc: 'Compra productos frescos' },
  { value: ROLES.PRODUCER,  label: '🌾 Productor',   desc: 'Vende tus cosechas' },
  { value: ROLES.DRIVER,    label: '🚴 Repartidor',  desc: '¡Reparte y gana!' },
];

export default function AuthPage({ navigate }) {
  const { login, register, error, loading, clearError } = useAuth();
  const [mode, setMode]         = useState('login'); // 'login' | 'register' | 'verify'
  const [step, setStep]         = useState(1);        // register steps
  const [showPass, setShowPass] = useState(false);
  const [success, setSuccess]   = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const [form, setForm] = useState({
    name: '', email: '', password: '', passwordConfirm: '',
    role: ROLES.CONSUMER, phone: '',
  });

  const formRef = useRef(null);

  const update = (field) => (e) => {
    clearError?.();
    setFieldErrors(fe => ({ ...fe, [field]: null }));
    setForm(f => ({ ...f, [field]: e.target.value }));
  };

  // ── Validar campos en tiempo real ───────────────────────
  const validateField = (field, value) => {
    if (field === 'email' && value && !validateEmail(value)) return 'Email inválido';
    if (field === 'password' && value && !validatePassword(value))
      return 'Mín 8 chars, 1 mayúscula, 1 número, 1 especial';
    if (field === 'passwordConfirm' && value && value !== form.password) return 'Las contraseñas no coinciden';
    return null;
  };

  const handleBlur = (field) => (e) => {
    const err = validateField(field, e.target.value);
    if (err) setFieldErrors(fe => ({ ...fe, [field]: err }));
  };

  // ── Login ────────────────────────────────────────────────
  const handleLogin = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.email)    errs.email    = 'Requerido';
    if (!form.password) errs.password = 'Requerido';
    if (Object.keys(errs).length) { setFieldErrors(errs); return; }
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch {}
  };

  // ── Register ─────────────────────────────────────────────
  const handleRegister = async (e) => {
    e.preventDefault();
    if (step === 1) {
      // Validar step 1
      const errs = {};
      if (!form.name)  errs.name  = 'Tu nombre es requerido';
      if (!form.email || !validateEmail(form.email)) errs.email = 'Email inválido';
      if (Object.keys(errs).length) { setFieldErrors(errs); return; }
      setStep(2); return;
    }
    if (step === 2) {
      const errs = {};
      if (!validatePassword(form.password)) errs.password = 'Contraseña insegura';
      if (form.password !== form.passwordConfirm) errs.passwordConfirm = 'No coinciden';
      if (Object.keys(errs).length) { setFieldErrors(errs); return; }
      setStep(3); return;
    }
    // Step 3: Enviar
    try {
      await register(form);
      setMode('verify');
      setSuccess(`Te enviamos un correo a ${form.email}. Verifica tu cuenta para continuar.`);
    } catch {}
  };

  const goLogin    = () => { setMode('login');    setStep(1); clearError?.(); setFieldErrors({}); };
  const goRegister = () => { setMode('register'); setStep(1); clearError?.(); setFieldErrors({}); };

  return (
    <div style={{
      minHeight: '100dvh', background: 'var(--bg-base)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '20px 16px',
      backgroundImage: `
        radial-gradient(ellipse 70% 50% at 20% 50%, rgba(46,125,50,0.12) 0%, transparent 70%),
        radial-gradient(ellipse 50% 40% at 80% 60%, rgba(245,124,0,0.08) 0%, transparent 60%)
      `,
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '2rem',
            background: 'linear-gradient(135deg, #4CAF50, #F57C00)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            backgroundClip: 'text', marginBottom: 8,
          }}>FOOD LOOP</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            {mode === 'login' ? 'Bienvenido de vuelta' : mode === 'verify' ? '¡Casi listo!' : 'Únete al movimiento'}
          </p>
        </div>

        {/* Card */}
        <div className="card card-elevated" style={{ padding: '28px 24px' }}>

          {/* ── Email Verification ── */}
          {mode === 'verify' && (
            <div style={{ textAlign: 'center', padding: '16px 0' }} className="anim-scale-in">
              <div style={{ fontSize: '3rem', marginBottom: 16 }}>📧</div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>
                Verifica tu correo
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: 24 }}>
                {success}
              </p>
              <button className="btn btn-ghost w-full" onClick={goLogin}>
                Volver al inicio
              </button>
            </div>
          )}

          {/* ── Login Form ── */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} noValidate className="anim-fade-in">
              <div className="input-group">
                <label className="input-label">Email <span>*</span></label>
                <input
                  type="email" className={`input ${fieldErrors.email ? 'error' : ''}`}
                  placeholder="tu@email.com" value={form.email}
                  onChange={update('email')} onBlur={handleBlur('email')}
                  autoComplete="email" inputMode="email"
                />
                {fieldErrors.email && <span className="input-error">{fieldErrors.email}</span>}
              </div>

              <div className="input-group" style={{ position: 'relative' }}>
                <label className="input-label">Contraseña <span>*</span></label>
                <input
                  type={showPass ? 'text' : 'password'}
                  className={`input ${fieldErrors.password ? 'error' : ''}`}
                  placeholder="Tu contraseña" value={form.password}
                  onChange={update('password')} autoComplete="current-password"
                  style={{ paddingRight: 44 }}
                />
                <button type="button" onClick={() => setShowPass(s => !s)}
                  style={{
                    position: 'absolute', right: 12, top: 34, background: 'none',
                    border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1rem',
                  }}>{showPass ? '🙈' : '👁️'}</button>
                {fieldErrors.password && <span className="input-error">{fieldErrors.password}</span>}
              </div>

              {error && (
                <div style={{
                  background: 'rgba(244,67,54,0.12)', border: '1px solid rgba(244,67,54,0.25)',
                  borderRadius: 'var(--radius-sm)', padding: '10px 12px',
                  fontSize: '0.83rem', color: '#ff6b6b', marginBottom: 16,
                }}>{error}</div>
              )}

              <button type="submit" className="btn btn-primary w-full btn-lg" disabled={loading}
                style={{ marginTop: 4 }}>
                {loading ? '⏳ Verificando...' : 'Iniciar sesión'}
              </button>

              <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                ¿No tienes cuenta?{' '}
                <button type="button" onClick={goRegister}
                  style={{ background: 'none', border: 'none', color: 'var(--green-light)', cursor: 'pointer', fontWeight: 600 }}>
                  Regístrate gratis
                </button>
              </p>
            </form>
          )}

          {/* ── Register Form (Multi-step) ── */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} noValidate className="anim-fade-in">
              {/* Step indicator */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
                {[1,2,3].map(s => (
                  <div key={s} style={{
                    flex: 1, height: 3, borderRadius: 3,
                    background: s <= step ? 'var(--green-light)' : 'var(--glass-md)',
                    boxShadow: s === step ? '0 0 8px var(--green-glow)' : 'none',
                    transition: 'background 0.3s, box-shadow 0.3s',
                  }}/>
                ))}
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 16 }}>
                Paso {step} de 3 — {['Tus datos', 'Seguridad', 'Tu rol'][step - 1]}
              </p>

              {/* Step 1: Datos básicos */}
              {step === 1 && (
                <>
                  <div className="input-group">
                    <label className="input-label">Nombre completo <span>*</span></label>
                    <input type="text" className={`input ${fieldErrors.name ? 'error' : ''}`}
                      placeholder="Ana García" value={form.name} onChange={update('name')}
                      autoComplete="name" />
                    {fieldErrors.name && <span className="input-error">{fieldErrors.name}</span>}
                  </div>
                  <div className="input-group">
                    <label className="input-label">Email <span>*</span></label>
                    <input type="email" className={`input ${fieldErrors.email ? 'error' : ''}`}
                      placeholder="ana@email.com" value={form.email}
                      onChange={update('email')} onBlur={handleBlur('email')}
                      autoComplete="email" inputMode="email" />
                    {fieldErrors.email && <span className="input-error">{fieldErrors.email}</span>}
                  </div>
                  <div className="input-group">
                    <label className="input-label">Teléfono (opcional)</label>
                    <input type="tel" className="input" placeholder="+52 961 000 0000"
                      value={form.phone} onChange={update('phone')} inputMode="tel" autoComplete="tel" />
                  </div>
                </>
              )}

              {/* Step 2: Contraseña */}
              {step === 2 && (
                <>
                  <div className="input-group" style={{ position: 'relative' }}>
                    <label className="input-label">Contraseña <span>*</span></label>
                    <input type={showPass ? 'text' : 'password'}
                      className={`input ${fieldErrors.password ? 'error' : ''}`}
                      placeholder="Mín 8 chars" value={form.password}
                      onChange={update('password')} onBlur={handleBlur('password')}
                      autoComplete="new-password" style={{ paddingRight: 44 }} />
                    <button type="button" onClick={() => setShowPass(s => !s)}
                      style={{ position: 'absolute', right: 12, top: 34, background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                      {showPass ? '🙈' : '👁️'}
                    </button>
                    {fieldErrors.password && <span className="input-error">{fieldErrors.password}</span>}
                  </div>
                  <div className="input-group">
                    <label className="input-label">Confirmar contraseña <span>*</span></label>
                    <input type="password" className={`input ${fieldErrors.passwordConfirm ? 'error' : ''}`}
                      placeholder="Repite tu contraseña" value={form.passwordConfirm}
                      onChange={update('passwordConfirm')} onBlur={handleBlur('passwordConfirm')}
                      autoComplete="new-password" />
                    {fieldErrors.passwordConfirm && <span className="input-error">{fieldErrors.passwordConfirm}</span>}
                  </div>
                  <PasswordStrength password={form.password} />
                </>
              )}

              {/* Step 3: Rol */}
              {step === 3 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {ROLE_OPTIONS.map(opt => (
                    <label key={opt.value} style={{
                      display: 'flex', alignItems: 'center', gap: 14,
                      padding: '14px 16px',
                      background: form.role === opt.value ? 'rgba(46,125,50,0.12)' : 'var(--glass)',
                      border: `1px solid ${form.role === opt.value ? 'rgba(46,125,50,0.4)' : 'var(--glass-border)'}`,
                      borderRadius: 'var(--radius-md)', cursor: 'pointer',
                      transition: 'all 0.2s',
                      boxShadow: form.role === opt.value ? '0 0 12px var(--green-glow)' : 'none',
                    }}>
                      <input type="radio" name="role" value={opt.value}
                        checked={form.role === opt.value} onChange={update('role')}
                        style={{ accentColor: 'var(--green-light)' }} />
                      <div>
                        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                          {opt.label}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{opt.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {error && (
                <div style={{
                  background: 'rgba(244,67,54,0.12)', border: '1px solid rgba(244,67,54,0.25)',
                  borderRadius: 'var(--radius-sm)', padding: '10px 12px',
                  fontSize: '0.83rem', color: '#ff6b6b', margin: '16px 0 0',
                }}>{error}</div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                {step > 1 && (
                  <button type="button" className="btn btn-ghost" style={{ flex: 1 }}
                    onClick={() => setStep(s => s - 1)}>← Atrás</button>
                )}
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                  {loading ? '⏳ Creando cuenta...' : step < 3 ? 'Continuar →' : '🌱 Crear cuenta'}
                </button>
              </div>

              <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                ¿Ya tienes cuenta?{' '}
                <button type="button" onClick={goLogin}
                  style={{ background: 'none', border: 'none', color: 'var(--orange-light)', cursor: 'pointer', fontWeight: 600 }}>
                  Iniciar sesión
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Password Strength Indicator ───────────────────────────────
function PasswordStrength({ password }) {
  const checks = [
    { label: 'Mínimo 8 caracteres', pass: password.length >= 8 },
    { label: '1 mayúscula',         pass: /[A-Z]/.test(password) },
    { label: '1 número',            pass: /\d/.test(password) },
    { label: '1 símbolo especial',  pass: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(password) },
  ];
  const score = checks.filter(c => c.pass).length;
  const labels = ['', 'Débil', 'Regular', 'Buena', 'Fuerte'];
  const colors = ['', '#F44336', '#FF9800', '#FFEB3B', '#4CAF50'];

  if (!password) return null;

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        {[1,2,3,4].map(i => (
          <div key={i} style={{
            flex: 1, height: 3, borderRadius: 3,
            background: i <= score ? colors[score] : 'var(--glass-md)',
            transition: 'background 0.3s',
          }}/>
        ))}
      </div>
      <p style={{ fontSize: '0.75rem', color: colors[score], marginBottom: 6, fontWeight: 600 }}>
        {score > 0 && `Contraseña ${labels[score]}`}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {checks.map(c => (
          <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem',
            color: c.pass ? 'var(--success)' : 'var(--text-muted)' }}>
            <span>{c.pass ? '✓' : '○'}</span> {c.label}
          </div>
        ))}
      </div>
    </div>
  );
}
