import { StoreScene } from './scene/StoreScene.js';
import { createControls } from './input/Controls.js';
import { Cart } from './ui/Cart.js';
import { DetailsPanel } from './ui/DetailsPanel.js';
import { products } from './data/productData.js';

const isMobile = /Mobi|Android/i.test(navigator.userAgent);

const overlay = document.getElementById('overlay');
const enterBtn = document.getElementById('enterBtn');
const detailsRoot = document.getElementById('detailsPanel');

const store = new StoreScene({ enableLabels: true });
const controls = createControls(store, { isMobile });
const cart = new Cart(document.getElementById('cart'));
const details = new DetailsPanel(detailsRoot, {
  onAddToCart: (product) => {
    cart.addItem(product);
    details.hide();
  },
  onClose: () => details.hide(),
});

// Load products
store.loadProducts(products);

// Selection handling
store.onProductSelected = (product) => {
  if (!product) return;
  details.show(product);
};

function onResize() {
  store.onResize();
}
window.addEventListener('resize', onResize);

function start() {
  overlay.style.display = 'none';
  controls.enter();
  store.start();
}

enterBtn.addEventListener('click', start);

// On mobile, auto-start without pointer lock UX
if (isMobile) {
  start();
}