/* ===== About page: photo carousel =====
   Shows each of the 7 photos for 3 seconds, then fades to the next.
   The red dots jump to any photo (and restart the 3-second timer).
   Pauses while the pointer is over it or keyboard focus is inside it. */

const SLIDE_DURATION = 3000;

const photoCarousel = document.querySelector('[data-photo-carousel]');

if (photoCarousel) {
  const slides = [...photoCarousel.querySelectorAll('.photo-slides img')];
  const dotsEl = photoCarousel.querySelector('[data-photo-dots]');
  let index = 0;
  let timer;
  let paused = false;

  const dots = slides.map((slide, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', `Show photo ${i + 1} of ${slides.length}`);
    if (i === 0) dot.setAttribute('aria-current', 'true');
    else slide.setAttribute('aria-hidden', 'true');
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
    slides[index].setAttribute('aria-hidden', 'true');
    dots[index].removeAttribute('aria-current');

    index = next;
    slides[index].classList.add('is-active');
    slides[index].removeAttribute('aria-hidden');
    slides[index].loading = 'eager';
    dots[index].setAttribute('aria-current', 'true');
  }

  function restartTimer() {
    clearInterval(timer);
    if (paused) return;
    timer = setInterval(() => showSlide((index + 1) % slides.length), SLIDE_DURATION);
  }

  function setPaused(value) {
    paused = value;
    restartTimer();
  }

  // Keyboard focus (not a mouse click) on a dot also pauses it.
  const hasKeyboardFocus = () => photoCarousel.querySelector(':focus-visible') !== null;

  photoCarousel.addEventListener('mouseenter', () => setPaused(true));
  photoCarousel.addEventListener('mouseleave', () => setPaused(hasKeyboardFocus()));
  photoCarousel.addEventListener('focusin', () => setPaused(hasKeyboardFocus() || photoCarousel.matches(':hover')));
  photoCarousel.addEventListener('focusout', event => {
    if (!photoCarousel.contains(event.relatedTarget)) setPaused(photoCarousel.matches(':hover'));
  });

  restartTimer();
}
