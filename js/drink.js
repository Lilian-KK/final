/* ===== Drink details page =====
   drink.html?id=<drink id> shows that drink from PRODUCTS / DRINK_DETAILS (js/products.js).
   - Choose sweetness, ice level, an optional note and a quantity (1–20).
   - "Add to cart" adds it with those choices, then shows "Added!" for 2 seconds. */

const MAX_QTY = 20;
const ADDED_DURATION = 2000;

const drinkId = new URLSearchParams(location.search).get('id');
const product = getProduct(drinkId);
const formatPrice = n => `$${n.toFixed(2)}`;
const sentenceCase = text => text.charAt(0).toUpperCase() + text.slice(1);

if (!product) {
  document.querySelector('[data-drink]').hidden = true;
  document.querySelector('.breadcrumb').hidden = true;
  document.querySelector('[data-drink-missing]').hidden = false;
} else {
  const category = CATEGORIES.find(c => c.id === product.category);
  const details = DRINK_DETAILS[product.id] || {};
  const displayName = sentenceCase(product.name);

  document.title = `${displayName} – Boba Bubble`;

  // Breadcrumb: Menu / Milk tea / Brown sugar black milk tea with pearls
  const crumbCategory = document.querySelector('[data-crumb-category]');
  crumbCategory.textContent = category.name;
  crumbCategory.href = `menu.html?type=${category.id}`;
  document.querySelector('[data-crumb-name]').textContent = displayName;

  const photo = document.querySelector('[data-drink-photo]');
  photo.src = product.image;
  photo.alt = displayName;

  document.querySelector('[data-drink-category]').textContent = category.name;
  document.querySelector('[data-drink-name]').textContent = displayName;
  document.querySelector('[data-drink-price]').textContent = formatPrice(product.price);
  document.querySelector('[data-drink-description]').textContent = details.description || '';

  if (details.included) {
    document.querySelector('[data-included-name]').textContent = `${details.included} included`;
    document.querySelector('[data-drink-included]').hidden = false;
  }

  /* ---------- Quantity + total ---------- */
  const form = document.querySelector('[data-drink-form]');
  const qtyValue = document.querySelector('[data-qty-value]');
  const totalEl = document.querySelector('[data-drink-total]');
  const minusBtn = form.querySelector('[data-qty="-1"]');
  const plusBtn = form.querySelector('[data-qty="1"]');
  let qty = 1;

  function updateQty() {
    qtyValue.textContent = qty;
    totalEl.textContent = formatPrice(product.price * qty);
    minusBtn.disabled = qty <= 1;
    plusBtn.disabled = qty >= MAX_QTY;
  }

  form.addEventListener('click', event => {
    const btn = event.target.closest('[data-qty]');
    if (!btn) return;
    qty = Math.min(Math.max(1, qty + Number(btn.dataset.qty)), MAX_QTY);
    updateQty();
  });

  updateQty();

  /* ---------- Add to cart ---------- */
  const addBtn = form.querySelector('[data-add]');
  const addedMessage = document.querySelector('[data-added-message]');

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (addBtn.disabled) return;

    const options = {
      sweetness: form.elements.sweetness.value,
      ice: form.elements.ice.value,
      note: form.elements.note.value,
    };
    addToCart(product.id, product.name, options, qty);

    addedMessage.innerHTML = `Added ${qty} to your cart. <a href="cart.html">View cart</a>`;

    addBtn.textContent = 'Added!';
    addBtn.disabled = true;
    setTimeout(() => {
      addBtn.textContent = 'Add to cart';
      addBtn.disabled = false;
    }, ADDED_DURATION);

    // Ready for the next one: back to 1, keep their choices.
    qty = 1;
    updateQty();
  });
}
