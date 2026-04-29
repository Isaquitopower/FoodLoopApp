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
      fontSize: '2rem',
      fontFamily: 'Arial, sans-serif'
    }}>
      <div>
        <h1>✅ Food Loop está funcionando</h1>
        <p style={{ marginTop: 20, fontSize: '1rem', color: 'rgba(255,255,255,0.6)' }}>
          La aplicación está cargando correctamente
        </p>
      </div>
    </div>
  );
}
