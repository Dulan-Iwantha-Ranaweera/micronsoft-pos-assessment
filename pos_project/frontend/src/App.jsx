import React, { useState } from 'react';
import POS from './pages/POS';
import Analytics from './pages/Analytics';
import './App.css';

export default function App() {
  const [page, setPage] = useState('pos');

  return (
    <div className="app">
      <nav className="navbar">
        <div className="nav-brand">
          <span className="nav-logo">⚡</span>
          <span className="nav-title">Micronsoft POS</span>
        </div>
        <div className="nav-tabs">
          <button
            className={`nav-tab ${page === 'pos' ? 'active' : ''}`}
            onClick={() => setPage('pos')}
          >
            🛒 Point of Sale
          </button>
          <button
            className={`nav-tab ${page === 'analytics' ? 'active' : ''}`}
            onClick={() => setPage('analytics')}
          >
            📊 Analytics
          </button>
        </div>
      </nav>
      <main className="main-content">
        {page === 'pos' ? <POS /> : <Analytics />}
      </main>
    </div>
  );
}
