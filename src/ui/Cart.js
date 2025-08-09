export class Cart {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.items = [];
    this._render();
  }

  addItem(product) {
    // If already in cart, increment qty
    const existing = this.items.find((i) => i.id === product.id);
    if (existing) {
      existing.qty += 1;
    } else {
      this.items.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
    }
    this._render();
  }

  get total() {
    return this.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  }

  _render() {
    const html = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
        <div style="font-weight:700;">Cart</div>
        <button id="clearCartBtn" class="panel-close" aria-label="Clear cart">Clear</button>
      </div>
      <div>
        ${this.items.length === 0 ? '<div style="opacity:.8;">Your cart is empty.</div>' : ''}
        ${this.items
          .map(
            (i) => `
              <div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px dashed rgba(255,255,255,.08);">
                <div style="flex:1 1 auto;">${i.name} × ${i.qty}</div>
                <div style="white-space:nowrap;">$${(i.price * i.qty).toFixed(2)}</div>
              </div>
            `
          )
          .join('')}
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:10px;">
        <div class="price">Total</div>
        <div class="price">$${this.total.toFixed(2)}</div>
      </div>
    `;
    this.rootEl.innerHTML = html;

    const clearBtn = document.getElementById('clearCartBtn');
    clearBtn?.addEventListener('click', () => {
      this.items = [];
      this._render();
    });
  }
}