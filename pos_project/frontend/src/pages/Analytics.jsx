import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Analytics.css';

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    const start = performance.now();
    try {
      const res = await axios.get('/api/analytics/');
      const ms = (performance.now() - start).toFixed(0);
      setData(res.data);
      setElapsed(ms);
    } catch (e) {
      setError('Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAnalytics(); }, []);

  if (loading) return (
    <div className="analytics-loading">
      <div className="spinner" />
      <p>Querying 100k records...</p>
    </div>
  );

  if (error) return <div className="error-banner">{error}</div>;
  if (!data) return null;

  const maxRevenue = Math.max(...data.daily_revenue.map(d => d.revenue), 1);

  return (
    <div className="analytics-layout">
      <div className="analytics-header">
        <h2 className="section-title">📊 Analytics Dashboard</h2>
        <div className="perf-badge">
          ⚡ Loaded in {elapsed}ms
          {elapsed < 500
            ? <span className="badge badge-green" style={{ marginLeft: '0.5rem' }}>✓ Under 500ms</span>
            : <span className="badge badge-red" style={{ marginLeft: '0.5rem' }}>⚠ Over 500ms</span>
          }
        </div>
        <button className="btn btn-ghost" onClick={fetchAnalytics} style={{ marginLeft: 'auto' }}>
          🔄 Refresh
        </button>
      </div>

      <div className="analytics-grid">
        {/* Daily Revenue */}
        <div className="card chart-card">
          <h3 className="card-title">Daily Revenue — Last 30 Days</h3>
          <div className="bar-chart">
            {data.daily_revenue.map((day, i) => (
              <div key={i} className="bar-col" title={`${day.date}: $${day.revenue.toFixed(2)}`}>
                <div
                  className="bar"
                  style={{ height: `${(day.revenue / maxRevenue) * 100}%` }}
                />
                {i % 5 === 0 && (
                  <div className="bar-label">
                    {new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="chart-footer">
            Total: <strong>${data.daily_revenue.reduce((s, d) => s + d.revenue, 0).toFixed(2)}</strong>
            &nbsp;across {data.daily_revenue.length} days
          </div>
        </div>

        {/* Top Products */}
        <div className="card">
          <h3 className="card-title">🏆 Top 5 Products</h3>
          <div className="top-products">
            {data.top_products.map((p, i) => {
              const max = data.top_products[0].revenue;
              return (
                <div key={i} className="top-product-row">
                  <div className="rank">#{i + 1}</div>
                  <div className="product-info">
                    <div className="product-label">{p.product}</div>
                    <div className="product-bar-wrap">
                      <div className="product-bar" style={{ width: `${(p.revenue / max) * 100}%` }} />
                    </div>
                  </div>
                  <div className="product-stats">
                    <div className="stat-revenue">${p.revenue.toFixed(2)}</div>
                    <div className="stat-units">{p.units_sold} units</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
