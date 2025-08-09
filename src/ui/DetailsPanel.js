export class DetailsPanel {
  constructor(rootEl, { onAddToCart, onClose }) {
    this.rootEl = rootEl;
    this.onAddToCart = onAddToCart;
    this.onClose = onClose;
    this.current = null;
  }

  show(product) {
    this.current = product;
    this.rootEl.classList.remove('hidden');
    this.rootEl.innerHTML = `
      <div class="panel-header">
        <h2>${product.name}</h2>
        <button class="panel-close" id="closeDetails">Close</button>
      </div>
      <div class="panel-body">
        <p>${product.description}</p>
        <div class="panel-actions">
          <div class="price">$${product.price.toFixed(2)}</div>
          <button class="btn-primary" id="addToCartBtn">Add to Cart</button>
        </div>
      </div>
    `;

    this.rootEl.querySelector('#closeDetails').addEventListener('click', () => this.hide());
    this.rootEl.querySelector('#addToCartBtn').addEventListener('click', () => {
      this.onAddToCart?.(product);
    });
  }

  hide() {
    this.rootEl.classList.add('hidden');
    this.rootEl.innerHTML = '';
    this.current = null;
  }
}