/* ===== Cart page =====
   Reads the saved cart (js/main.js) and looks up each drink's name,
   price and photo in PRODUCTS (js/products.js).
   - − / + change the quantity (1–20), "Remove" takes a drink out.
   - The order summary, subtotal and drink count update as you go.
   - "Clear entire cart" empties it; "Checkout" places the order. */

const MAX_QTY = 20;
const PROMO_CODES = { BUBBLE10: 0.10 }; // code → fraction off

const layoutEl = document.querySelector('[data-cart-layout]');
const listEl = document.querySelector('[data-cart-list]');
const emptyEl = document.querySelector('[data-cart-empty]');
const emptyTextEl = document.querySelector('[data-empty-text]');
const countEl = document.querySelector('[data-cart-count]');
const linesEl = document.querySelector('[data-summary-lines]');
const subtotalEl = document.querySelector('[data-subtotal]');
const totalLabel = document.querySelector('[data-total-label]');
const discountRow = document.querySelector('[data-discount-row]');
const discountLabel = document.querySelector('[data-discount-label]');
const discountEl = document.querySelector('[data-discount]');
const promoForm = document.querySelector('[data-promo-form]');
const promoMessage = document.querySelector('[data-promo-message]');
const statusEl = document.querySelector('[data-cart-status]');

const formatPrice = n => `$${n.toFixed(2)}`;

// Keep only drinks that exist in the catalog, with a sensible quantity.
let cart = getCart()
  .filter(item => getProduct(item.id))
  .map(item => ({ ...item, qty: Math.min(Math.max(1, Number(item.qty) || 1), MAX_QTY) }));
saveCart(cart);

let promo = null; // { code, rate }

/* ---------- Drink cards ---------- */
// "Regular" sweetness reads better with its label: "Regular sweetness · Less ice".
const describeOptions = item =>
  `${item.sweetness === 'Regular' ? 'Regular sweetness' : item.sweetness} · ${item.ice}`;

function renderItem(item) {
  const product = getProduct(item.id);
  const li = document.createElement('li');
  li.className = 'cart-item';
  li.dataset.key = item.key;
  li.innerHTML = `
    <div class="cart-item-details">
      <div class="cart-item-text">
        <h3 class="cart-item-name"><a href="drink.html?id=${product.id}"></a></h3>
        <p class="cart-item-price">${formatPrice(product.price)} each</p>
        <p class="cart-item-options"></p>
        <p class="cart-item-note" hidden></p>
      </div>
      <div class="cart-item-controls">
        <div class="qty" role="group">
          <button type="button" class="qty-btn" data-action="decrease">−</button>
          <span class="qty-value" aria-live="polite"></span>
          <button type="button" class="qty-btn" data-action="increase">+</button>
        </div>
        <button type="button" class="cart-remove" data-action="remove">Remove</button>
      </div>
    </div>
    <img class="cart-item-photo" src="${product.image}" alt="">
  `;
  li.querySelector('.cart-item-name a').textContent = product.name;
  li.querySelector('.cart-item-options').textContent = describeOptions(item);
  if (item.note) {
    const noteEl = li.querySelector('.cart-item-note');
    noteEl.textContent = `Note: “${item.note}”`;
    noteEl.hidden = false;
  }
  li.querySelector('.qty').setAttribute('aria-label', `Quantity of ${product.name}`);
  li.querySelector('[data-action="decrease"]').setAttribute('aria-label', `One fewer ${product.name}`);
  li.querySelector('[data-action="increase"]').setAttribute('aria-label', `One more ${product.name}`);
  li.querySelector('[data-action="remove"]').setAttribute('aria-label', `Remove ${product.name}`);
  updateItem(li, item.qty);
  return li;
}

function updateItem(li, qty) {
  li.querySelector('.qty-value').textContent = qty;
  li.querySelector('[data-action="decrease"]').disabled = qty <= 1;
  li.querySelector('[data-action="increase"]').disabled = qty >= MAX_QTY;
}

/* ---------- Summary, totals, count ---------- */
function renderSummary() {
  const totalDrinks = cart.reduce((sum, item) => sum + item.qty, 0);
  countEl.textContent = totalDrinks ? `${totalDrinks} ${totalDrinks === 1 ? 'drink' : 'drinks'}` : '';

  linesEl.replaceChildren(...cart.map(item => {
    const product = getProduct(item.id);
    const li = document.createElement('li');
    li.className = 'summary-row';
    li.innerHTML = '<span class="summary-name"></span><span class="summary-amount"></span>';
    // Only list choices that differ from regular, e.g. "(Less sweet, No ice)".
    const changes = [item.sweetness !== 'Regular' && item.sweetness, item.ice !== 'Regular ice' && item.ice].filter(Boolean);
    const extra = changes.length ? ` (${changes.join(', ')})` : '';
    li.querySelector('.summary-name').textContent = `${product.name}${extra} × ${item.qty}`;
    li.querySelector('.summary-amount').textContent = formatPrice(product.price * item.qty);
    return li;
  }));

  const subtotal = cart.reduce((sum, item) => sum + getProduct(item.id).price * item.qty, 0);
  const discount = promo ? Math.round(subtotal * promo.rate * 100) / 100 : 0;
  discountRow.hidden = !promo;
  if (promo) {
    discountLabel.textContent = `Promo (${promo.code})`;
    discountEl.textContent = `−${formatPrice(discount)}`;
  }
  subtotalEl.textContent = formatPrice(subtotal - discount);
  totalLabel.textContent = promo ? 'Total' : 'Subtotal';

  const isEmpty = cart.length === 0;
  layoutEl.hidden = isEmpty;
  emptyEl.hidden = !isEmpty;
}

function render() {
  listEl.replaceChildren(...cart.map(renderItem));
  renderSummary();
}

/* ---------- Quantity / remove ---------- */
listEl.addEventListener('click', event => {
  const btn = event.target.closest('[data-action]');
  if (!btn) return;
  const li = btn.closest('.cart-item');
  const item = cart.find(i => i.key === li.dataset.key);
  const name = getProduct(item.id).name;

  if (btn.dataset.action === 'remove') {
    const next = li.nextElementSibling || li.previousElementSibling;
    cart = cart.filter(i => i !== item);
    li.remove();
    statusEl.textContent = `Removed ${name} from your cart.`;
    // Keep keyboard focus somewhere sensible.
    (next ? next.querySelector('.cart-remove') : document.querySelector('[data-cart-empty] .btn-pill'))?.focus();
  } else {
    item.qty += btn.dataset.action === 'increase' ? 1 : -1;
    item.qty = Math.min(Math.max(1, item.qty), MAX_QTY);
    updateItem(li, item.qty);
  }

  saveCart(cart);
  renderSummary();
});

/* ---------- Clear cart ---------- */
// A custom warning box (<dialog>) asks before emptying the cart.
const clearBtn = document.querySelector('[data-clear-cart]');
const clearDialog = document.querySelector('[data-clear-dialog]');
const clearText = document.querySelector('[data-clear-text]');

clearBtn.addEventListener('click', () => {
  const total = cart.reduce((sum, item) => sum + item.qty, 0);
  clearText.textContent = `This will remove ${total === 1 ? 'the drink' : `all ${total} drinks`} from your cart. This can’t be undone.`;
  clearDialog.returnValue = '';
  clearDialog.showModal();
});

// Clicking the dimmed area outside the box counts as "keep my drinks".
clearDialog.addEventListener('click', event => {
  if (event.target === clearDialog) clearDialog.close('cancel');
});

clearDialog.addEventListener('close', () => {
  if (clearDialog.returnValue !== 'confirm') {
    clearBtn.focus();
    return;
  }
  cart = [];
  saveCart(cart);
  render();
  statusEl.textContent = 'Your cart is now empty.';
  document.querySelector('[data-cart-empty] .btn-pill').focus();
});

/* ---------- Promo code ---------- */
promoForm.addEventListener('submit', event => {
  event.preventDefault();
  const code = promoForm.promo.value.trim().toUpperCase();
  if (!code) {
    promoMessage.textContent = 'Enter a code first.';
  } else if (PROMO_CODES[code]) {
    promo = { code, rate: PROMO_CODES[code] };
    promoMessage.textContent = `${code} applied: ${Math.round(promo.rate * 100)}% off.`;
  } else {
    promo = null;
    promoMessage.textContent = 'That code isn’t valid.';
  }
  renderSummary();
});

/* ---------- Hide / show summary ---------- */
const summaryToggle = document.querySelector('[data-summary-toggle]');
const summaryDetails = document.querySelector('[data-summary-details]');

summaryToggle.addEventListener('click', () => {
  const show = summaryToggle.getAttribute('aria-expanded') !== 'true';
  summaryDetails.hidden = !show;
  summaryToggle.setAttribute('aria-expanded', String(show));
  summaryToggle.textContent = show ? 'Hide summary' : 'Show summary';
});

/* ---------- Checkout ---------- */
document.querySelector('[data-checkout]').addEventListener('click', () => {
  cart = [];
  promo = null;
  saveCart(cart);
  emptyTextEl.textContent = 'Thanks for your order! It will be ready for pickup at 1235 Broadway soon.';
  render();
  emptyTextEl.setAttribute('tabindex', '-1');
  emptyTextEl.focus();
});

render();
