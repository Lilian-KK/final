/* ===== Menu page =====
   Builds one section per category from PRODUCTS (js/products.js).
   - Each section shows the first 4 drinks (2 rows); "View all" reveals the rest.
   - Filter buttons show all sections or just one type.
   - "Quick add" adds the drink (regular sweetness and ice), shows "Added!" and is
     disabled for 2 seconds.
   - Clicking anywhere else on a card opens that drink's details page (drink.html).
   - menu.html?type=milk-tea (etc.) opens with that filter already chosen. */

const VISIBLE_COUNT = 4;
const ADDED_DURATION = 2000;

const sectionsEl = document.querySelector('[data-menu-sections]');
const filtersEl = document.querySelector('[data-filters]');
const statusEl = document.querySelector('[data-cart-status]');

const formatPrice = price => `$${price.toFixed(2)}`;

/* ---------- Build the page ---------- */
function renderItem(product, index) {
  const li = document.createElement('li');
  li.className = 'menu-item';
  // Long single words (e.g. "strawberry") get a slightly smaller size to fit.
  if (product.name.split(' ').some(word => word.length >= 10)) li.classList.add('has-long-word');
  if (index >= VISIBLE_COUNT) li.hidden = true;

  li.innerHTML = `
    <div class="item-details">
      <div class="item-name-price">
        <h3 class="item-name"><a class="item-link" href="drink.html?id=${product.id}"></a></h3>
        <p class="item-price">${formatPrice(product.price)}</p>
      </div>
      <button type="button" class="btn-add" data-id="${product.id}">Quick add</button>
    </div>
    <img class="item-photo" src="${product.image}" alt="" loading="lazy">
  `;
  li.querySelector('.item-link').textContent = product.name;
  li.querySelector('.btn-add').setAttribute('aria-label', `Quick add ${product.name}`);
  return li;
}

function renderSection(category) {
  const items = PRODUCTS.filter(p => p.category === category.id);
  const listId = `${category.id}-items`;

  const section = document.createElement('section');
  section.className = 'menu-section';
  section.dataset.category = category.id;
  section.setAttribute('aria-labelledby', `${category.id}-heading`);

  section.innerHTML = `
    <div class="menu-section-head">
      <h2 id="${category.id}-heading">${category.name}</h2>
    </div>
    <ul class="menu-grid" id="${listId}"></ul>
  `;

  const list = section.querySelector('.menu-grid');
  items.forEach((product, i) => list.append(renderItem(product, i)));

  if (items.length > VISIBLE_COUNT) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'view-toggle';
    toggle.setAttribute('aria-controls', listId);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.dataset.count = items.length;
    toggle.textContent = `View all (${items.length})`;
    section.querySelector('.menu-section-head').append(toggle);
  }

  return section;
}

CATEGORIES.forEach(category => sectionsEl.append(renderSection(category)));

/* ---------- View all / Hide all ---------- */
sectionsEl.addEventListener('click', event => {
  const toggle = event.target.closest('.view-toggle');
  if (!toggle) return;

  const section = toggle.closest('.menu-section');
  const expand = toggle.getAttribute('aria-expanded') !== 'true';

  section.querySelectorAll('.menu-item').forEach((item, i) => {
    if (i >= VISIBLE_COUNT) item.hidden = !expand;
  });

  toggle.setAttribute('aria-expanded', String(expand));
  toggle.textContent = expand ? 'Hide all' : `View all (${toggle.dataset.count})`;

  // After collapsing, bring the section heading back into view if it scrolled away.
  if (!expand && section.getBoundingClientRect().top < 0) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

/* ---------- Quick add ---------- */
sectionsEl.addEventListener('click', event => {
  const btn = event.target.closest('.btn-add');
  if (!btn || btn.disabled) return;

  const product = getProduct(btn.dataset.id);
  addToCart(product.id, product.name);
  statusEl.textContent = `Added ${product.name} to your cart.`;

  btn.textContent = 'Added!';
  btn.disabled = true;
  btn.classList.add('is-added');

  setTimeout(() => {
    btn.textContent = 'Quick add';
    btn.disabled = false;
    btn.classList.remove('is-added');
  }, ADDED_DURATION);
});

/* ---------- Category filter ---------- */
function applyFilter(filter) {
  const btn = filtersEl.querySelector(`[data-filter="${filter}"]`);
  if (!btn) return;
  filtersEl.querySelectorAll('.filter-btn').forEach(b => {
    b.setAttribute('aria-pressed', String(b === btn));
  });
  sectionsEl.querySelectorAll('.menu-section').forEach(section => {
    section.hidden = filter !== 'all' && section.dataset.category !== filter;
  });
}

filtersEl.addEventListener('click', event => {
  const btn = event.target.closest('.filter-btn');
  if (btn) applyFilter(btn.dataset.filter);
});

// e.g. menu.html?type=milk-tea (from the drink page's breadcrumb)
const startType = new URLSearchParams(location.search).get('type');
if (startType) applyFilter(startType);
