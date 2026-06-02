import React, { useRef } from 'react';
import './Receipt.css';

export default function Receipt({ receipt, onClose }) {
  const receiptRef = useRef();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="receipt-overlay">
      <div className="receipt-actions no-print">
        <button className="btn btn-primary" onClick={handlePrint}>🖨 Print Receipt</button>
        <button className="btn btn-ghost" onClick={onClose}>← New Sale</button>
      </div>

      <div className="receipt-wrapper" ref={receiptRef}>
        <div className="receipt-paper">
          {/* Header */}
          <div className="receipt-header">
            <div className="receipt-logo">⚡</div>
            <div className="receipt-store">MICRONSOFT POS</div>
            <div className="receipt-sub">Fast. Reliable. Atomic.</div>
            <div className="receipt-divider">{'─'.repeat(32)}</div>
          </div>

          {/* Meta */}
          <div className="receipt-meta">
            <div className="receipt-meta-row">
              <span>RECEIPT #</span>
              <span className="receipt-mono">{receipt.receipt_number}</span>
            </div>
            <div className="receipt-meta-row">
              <span>DATE</span>
              <span className="receipt-mono">
                {new Date(receipt.created_at).toLocaleDateString('en-US', {
                  month: 'short', day: '2-digit', year: 'numeric'
                })}
              </span>
            </div>
            <div className="receipt-meta-row">
              <span>TIME</span>
              <span className="receipt-mono">
                {new Date(receipt.created_at).toLocaleTimeString('en-US', {
                  hour: '2-digit', minute: '2-digit', second: '2-digit'
                })}
              </span>
            </div>
          </div>

          <div className="receipt-divider">{'─'.repeat(32)}</div>

          {/* Items */}
          <div className="receipt-items-header">
            <span>ITEM</span>
            <span>QTY</span>
            <span>TOTAL</span>
          </div>
          <div className="receipt-divider">{'- '.repeat(16)}</div>

          {receipt.items.map((item, i) => (
            <div key={i} className="receipt-item">
              <div className="receipt-item-name">{item.name}</div>
              <div className="receipt-item-detail">
                <span>@ ${item.unit_price.toFixed(2)}</span>
                <span>x{item.qty}</span>
                <span>${item.subtotal.toFixed(2)}</span>
              </div>
            </div>
          ))}

          <div className="receipt-divider">{'─'.repeat(32)}</div>

          {/* Total */}
          <div className="receipt-total-section">
            <div className="receipt-total-row">
              <span>SUBTOTAL</span>
              <span>${receipt.total.toFixed(2)}</span>
            </div>
            <div className="receipt-total-row">
              <span>TAX (0%)</span>
              <span>$0.00</span>
            </div>
            <div className="receipt-divider">{'─'.repeat(32)}</div>
            <div className="receipt-grand-total">
              <span>TOTAL</span>
              <span>${receipt.total.toFixed(2)}</span>
            </div>
          </div>

          <div className="receipt-divider">{'═'.repeat(32)}</div>

          {/* Footer */}
          <div className="receipt-footer">
            <div>✓ TRANSACTION COMPLETE</div>
            <div>Thank you for your purchase!</div>
            <div className="receipt-barcode">
              {'|'.repeat(28)}
            </div>
            <div className="receipt-mono" style={{ fontSize: '0.6rem' }}>
              {receipt.receipt_number}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
