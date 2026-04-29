import React from 'react';

export default function App() {
  return (
    <div style={{ 
      width: '100%', 
      height: '100vh',
      background: '#0a0f0a',
      color: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      fontSize: '2rem',
      fontFamily: "'Montserrat', Arial, sans-serif"
    }}>
      <h1 style={{ marginBottom: 20 }}>✅ Food Loop</h1>
      <p style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.6)' }}>
        Verificando autenticación...
      </p>
    </div>
  );
}
