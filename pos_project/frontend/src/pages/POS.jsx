import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Receipt from '../components/Receipt';
import './POS.css';

export default function POS() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    axios.get('/api/products/')
      .then(r => setProducts(r.data))
      .catch(() => setError('Could not load products'))
      .finally(() => setLoading(false));
  }, []);

  const categories = ['All', ...new Set(products.map(p => p.category))];

  const filtered = filter === 'All' ? products : products.filter(p => p.category === filter);

  const addToCart = (product) => {
    if (product.stock === 0) return;
    setCart(prev => {
      const existing = prev.find(i => i.product_id === product.id);
      if (existing) {
        return prev.map(i =>
          i.product_id === product.id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [...prev, {
        product_id: product.id,
        name: product.name,
        price: parseFloat(product.price),
        quantity: 1,
        emoji: product.image_emoji,
      }];
    });
  };

  const updateQty = (product_id, delta) => {
    setCart(prev => {
      const next = prev.map(i =>
        i.product_id === product_id
          ? { ...i, quantity: Math.max(0, i.quantity + delta) }
          : i
      ).filter(i => i.quantity > 0);
      return next;
    });
  };

  const removeItem = (product_id) => {
    setCart(prev => prev.filter(i => i.product_id !== product_id));
  };

  const grandTotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setCheckingOut(true);
    setError('');
    try {
      const res = await axios.post('/api/checkout/', {
        items: cart.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
      });
      setReceipt({ ...res.data, cartSnapshot: cart });
      setCart([]);
      // Refresh products to update stock
      const updated = await axios.get('/api/products/');
      setProducts(updated.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Checkout failed');
    } finally {
      setCheckingOut(false);
    }
  };

  if (receipt) {
    return <Receipt receipt={receipt} onClose={() => setReceipt(null)} />;
  }

  return (
    <div className="pos-layout">
      {/* ── Product Grid ── */}
      <section className="products-section">
        <div className="section-header">
          <h2 className="section-title">Products</h2>
          <div className="category-filters">
            {categories.map(cat => (
              <button
                key={cat}
                className={`filter-chip ${filter === cat ? 'active' : ''}`}
                onClick={() => setFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        {loading ? (
          <div className="loading-grid">
            {[...Array(8)].map((_, i) => <div key={i} className="skeleton-card" />)}
          </div>
        ) : (
          <div className="product-grid">
            {filtered.map(product => {
              const inCart = cart.find(i => i.product_id === product.id);
              return (
                <button
                  key={product.id}
                  className={`product-card ${product.stock === 0 ? 'out-of-stock' : ''} ${inCart ? 'in-cart' : ''}`}
                  onClick={() => addToCart(product)}
                  disabled={product.stock === 0}
                >
                  <div className="product-emoji">{product.image_emoji}</div>
                  <div className="product-name">{product.name}</div>
                  <div className="product-price">${parseFloat(product.price).toFixed(2)}</div>
                  <div className={`product-stock ${product.stock <= 10 ? 'low' : ''}`}>
                    {product.stock === 0 ? 'Out of stock' : `${product.stock} left`}
                  </div>
                  {inCart && (
                    <div className="cart-badge">{inCart.quantity}</div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Cart ── */}
      <aside className="cart-section card">
        <h2 className="section-title">🛒 Cart
          {cart.length > 0 && <span className="badge badge-yellow" style={{ marginLeft: '0.5rem' }}>{cart.length}</span>}
        </h2>

        {cart.length === 0 ? (
          <div className="cart-empty">
            <span style={{ fontSize: '2.5rem' }}>🛒</span>
            <p>Click products to add them</p>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {cart.map(item => (
                <div key={item.product_id} className="cart-item">
                  <div className="cart-item-info">
                    <span className="cart-item-emoji">{item.emoji}</span>
                    <div>
                      <div className="cart-item-name">{item.name}</div>
                      <div className="cart-item-price">${item.price.toFixed(2)} each</div>
                    </div>
                  </div>
                  <div className="cart-item-controls">
                    <button className="qty-btn" onClick={() => updateQty(item.product_id, -1)}>−</button>
                    <span className="qty-display">{item.quantity}</span>
                    <button className="qty-btn" onClick={() => updateQty(item.product_id, 1)}>+</button>
                    <button className="remove-btn" onClick={() => removeItem(item.product_id)}>✕</button>
                  </div>
                  <div className="cart-item-subtotal">
                    ${(item.price * item.quantity).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-footer">
              <div className="grand-total-row">
                <span>Grand Total</span>
                <span className="grand-total-amount">${grandTotal.toFixed(2)}</span>
              </div>
              {error && <div className="error-banner">{error}</div>}
              <button
                className="btn btn-primary checkout-btn"
                onClick={handleCheckout}
                disabled={checkingOut || cart.length === 0}
              >
                {checkingOut ? '⏳ Processing...' : '💳 Checkout'}
              </button>
              <button
                className="btn btn-ghost"
                style={{ width: '100%', marginTop: '0.5rem' }}
                onClick={() => setCart([])}
              >
                Clear Cart
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
