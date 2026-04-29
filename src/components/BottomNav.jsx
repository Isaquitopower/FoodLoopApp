/**
 * Food Loop PWA — BottomNav Component
 * Navegación inferior mobile-first con indicador activo
 */

import React from 'react';

export default function BottomNav({ items = [], navigate }) {
  const currentPath = window.location.pathname;

  return (
    <nav className="bottom-nav" role="navigation" aria-label="Navegación principal">
      {items.map(item => {
        const isActive = currentPath === item.path ||
          (item.path !== '/' && currentPath.startsWith(item.path));
        return (
          <button
            key={item.path}
            className={`nav-item ${isActive ? 'active' : ''}`}
            onClick={() => navigate(item.path)}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
          >
            <span className="nav-icon" role="img" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
