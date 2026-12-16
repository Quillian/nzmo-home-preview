(() => {
  document.querySelectorAll('.shipment-gallery, [data-review-gallery]').forEach(initGallery);

  function initGallery(gallery) {
    if (gallery.dataset.loopReady) return;
    const reviews = gallery.hasAttribute('data-review-gallery');
    const strip = gallery.querySelector('.shipment-gallery__strip, .review-gallery__strip');
    const items = Array.from(strip.children);
    if (items.length < 2) return;
    const controls = gallery.querySelector('.shipment-gallery__controls, .review-gallery__toggle');
    const toggle = reviews ? controls : controls.querySelector('[data-play]');
    gallery.dataset.loopReady = 'true';
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const speed = reviews ? 28 : 48; // CSS pixels per second
    let playing = !reducedMotion.matches;
    let inView = false;
    let dragging = false;
    let frame = 0;
    let lastTime;
    let position = 0;
    let cycle = 0;
    let resumeTimer;

    // Keep the visual loop continuous without duplicating keyboard stops or announcements.
    const copies = items.map(item => {
      const copy = item.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      if (copy.matches('img')) copy.alt = '';
      copy.querySelectorAll('a, button').forEach(el => { el.tabIndex = -1; });
      return copy;
    });
    strip.append(...copies);
    strip.classList.add('is-looping');

    function measure() {
      cycle = copies[0].getBoundingClientRect().left - items[0].getBoundingClientRect().left;
      position = strip.scrollLeft;
    }

    function tick(time) {
      // Adopt the native scroll position after a swipe or a keyboard scroll.
      if (Math.abs(strip.scrollLeft - position) > 1) position = strip.scrollLeft;
      if (lastTime !== undefined && cycle > 0) {
        position = (position + speed * Math.min(time - lastTime, 100) / 1000) % cycle;
        strip.scrollLeft = position;
      }
      lastTime = time;
      frame = requestAnimationFrame(tick);
    }

    function update() {
      cancelAnimationFrame(frame);
      lastTime = undefined;
      toggle.dataset.play = playing ? 'on' : 'off';
      toggle.title = playing ? 'Приостановить показ' : (reviews ? 'Продолжить показ отзывов' : 'Включить автопоказ');
      toggle.setAttribute('aria-label', toggle.title);
      const reading = reviews && (strip.matches(':focus-visible') || !!strip.querySelector(':focus-visible'));
      if (playing && inView && !dragging && !reading && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function step(direction) {
      if (!cycle) return;
      const left = strip.scrollLeft % cycle;
      const stops = items.map(item => item.offsetLeft);
      position = direction > 0
        ? stops.find(x => x > left + 2) ?? 0
        : stops.reverse().find(x => x < left - 2) ?? items[items.length - 1].offsetLeft;
      strip.scrollLeft = position;
      lastTime = undefined;
    }

    function beginDrag() {
      clearTimeout(resumeTimer);
      dragging = true;
      update();
    }
    function endDrag() {
      if (!dragging) return;
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        dragging = false;
        position = strip.scrollLeft;
        update();
      }, 450);
    }

    measure();
    new ResizeObserver(measure).observe(strip);
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    }).observe(strip);
    controls.hidden = false;
    controls.querySelector('[data-prev]')?.addEventListener('click', () => step(-1));
    controls.querySelector('[data-next]')?.addEventListener('click', () => step(1));
    toggle.addEventListener('click', () => {
      playing = !playing;
      if (reviews && !playing && cycle) {
        const left = strip.scrollLeft % cycle;
        const nearest = [...items.map(item => item.offsetLeft), cycle].reduce(
          (best, stop) => Math.abs(stop - left) < Math.abs(best - left) ? stop : best
        );
        position = nearest % cycle;
        strip.scrollLeft = position;
      }
      update();
    });
    if (reviews) {
      strip.addEventListener('focusin', update);
      strip.addEventListener('focusout', () => requestAnimationFrame(update));
    }
    strip.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    });
    if (reviews) {
      let drag = null;
      let suppressClick = false;
      strip.addEventListener('dragstart', event => event.preventDefault());
      strip.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        beginDrag();
        suppressClick = false;
        drag = { id: event.pointerId, x: event.clientX, start: strip.scrollLeft, moved: false };
      });
      strip.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId || !cycle) return;
        const dx = event.clientX - drag.x;
        if (!drag.moved) {
          if (Math.abs(dx) < 5) return;
          drag.moved = true;
          strip.setPointerCapture(event.pointerId);
          strip.classList.add('is-dragging');
        }
        position = ((drag.start - dx) % cycle + cycle) % cycle;
        strip.scrollLeft = position;
      });
      function release(event) {
        if (!drag || (event.pointerId != null && event.pointerId !== drag.id)) return;
        suppressClick = drag.moved;
        drag = null;
        strip.classList.remove('is-dragging');
        endDrag();
      }
      strip.addEventListener('click', event => {
        if (suppressClick && event.detail) {
          event.preventDefault();
          event.stopPropagation();
        }
        suppressClick = false;
      }, true);
      strip.addEventListener('lostpointercapture', event => {
        if (event.target === strip) release(event);
      });
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      window.addEventListener('blur', release);
    } else {
      strip.addEventListener('pointerdown', beginDrag);
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);
    }
    strip.addEventListener('wheel', event => {
      if (event.deltaX || event.shiftKey) { beginDrag(); endDrag(); }
    }, { passive: true });
    document.addEventListener('visibilitychange', update);
    reducedMotion.addEventListener('change', () => { playing = !reducedMotion.matches; update(); });
    update();
  }
})();
