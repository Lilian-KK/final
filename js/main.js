/* ===== Cart storage =====
   Items are saved in localStorage under "bobaCart" as
   [{ key, id, name, qty, sweetness, ice, note }].
   The same drink with different choices (sweetness, ice, note) is its own line;
   "key" identifies a line. Quick add / homepage orders use the regular choices. */
const CART_KEY = 'bobaCart';
const DEFAULT_OPTIONS = { sweetness: 'Regular', ice: 'Regular ice', note: '' };

const cartLineKey = item => [item.id, item.sweetness, item.ice, item.note].join('|');

function getCart() {
  let cart;
  try { cart = JSON.parse(localStorage.getItem(CART_KEY)) || []; }
  catch { cart = []; }
  // Older carts saved only { id, name, qty }: fill in the regular choices.
  return cart.map(item => {
    const line = { ...DEFAULT_OPTIONS, ...item };
    line.key = cartLineKey(line);
    return line;
  });
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function addToCart(id, name, options = {}, qty = 1) {
  const cart = getCart();
  const line = { id, name, ...DEFAULT_OPTIONS, ...options };
  line.note = (line.note || '').trim();
  line.key = cartLineKey(line);
  const existing = cart.find(item => item.key === line.key);
  if (existing) existing.qty += qty;
  else cart.push({ ...line, qty });
  saveCart(cart);
}

/* ===== Order buttons → add item, go to cart ===== */
document.addEventListener('click', event => {
  const btn = event.target.closest('.btn-order');
  if (!btn) return;

  const { item, name } = btn.dataset;
  if (item) addToCart(item, name);
  // The link's href (cart.html) handles the navigation.
});

/* ===== Carousel: new image + drink name every 3 seconds =====
   Red dots under the Order button let the user jump to any drink. */
const carousel = document.querySelector('[data-carousel]');

if (carousel) {
  const slides = [...carousel.querySelectorAll('.card-img img')];
  const nameEl = carousel.querySelector('[data-carousel-name]');
  const btn = carousel.querySelector('[data-carousel-btn]');
  const dotsEl = carousel.querySelector('[data-carousel-dots]');
  let index = 0;
  let timer;
  let fadeTimeout;

  const dots = slides.map((slide, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', `Show ${slide.dataset.name}`);
    if (i === 0) dot.setAttribute('aria-current', 'true');
    dot.addEventListener('click', () => {
      showSlide(i);
      restartTimer();
    });
    dotsEl.append(dot);
    return dot;
  });

  function showSlide(next) {
    if (next === index) return;
    slides[index].classList.remove('is-active');
    dots[index].removeAttribute('aria-current');
    index = next;

    const slide = slides[index];
    slide.classList.add('is-active');
    dots[index].setAttribute('aria-current', 'true');

    clearTimeout(fadeTimeout);
    nameEl.classList.add('is-fading');
    fadeTimeout = setTimeout(() => {
      nameEl.textContent = slide.dataset.name;
      nameEl.classList.remove('is-fading');
    }, 300);

    btn.dataset.item = slide.dataset.item;
    btn.dataset.name = slide.dataset.name;
    btn.href = `cart.html?item=${slide.dataset.item}`;
  }

  function restartTimer() {
    clearInterval(timer);
    timer = setInterval(() => showSlide((index + 1) % slides.length), 3000);
  }

  restartTimer();
}
