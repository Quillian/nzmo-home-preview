// Keep the native 2GIS embed usable without JavaScript.
(() => {
  'use strict';
  document.querySelectorAll('.location-section').forEach(section => {
    const frame = section.querySelector('#nzmo-map');
    if (!frame) return;
    const buttons = [...section.querySelectorAll('[data-map]')];
    const toggle = section.querySelector('.location-provider');
    const places = ['production', 'office'];
    const points = {};
    for (const key of [...places, 'overview']) {
      const {pos} = JSON.parse(new URL(frame.dataset[key]).searchParams.get('options'));
      points[key] = [pos.lon, pos.lat];
    }
    const routes = places.map(key => section.querySelector('[data-map="' + key + '"]').closest('article').querySelector('a'));
    const originalRoutes = routes.map(link => link.href);
    let current = 'overview';
    let backup = false;
    let manual = false;

    function yandexMap(key) {
      const all = key === 'overview';
      const markers = (all ? places : [key]).map(k => points[k].join(',') + ',pm2blm' + (places.indexOf(k) + 1));
      const zoom = all ? (frame.clientWidth < 540 ? 11 : 12) : 16;
      const url = new URL('https://yandex.ru/map-widget/v1/');
      url.search = new URLSearchParams({ll:points[key].join(','), z:zoom, pt:markers.join('~'), lang:'ru_RU'});
      return url.href;
    }

    let observer;
    function render() {
      if (frame.hidden && !backup) checkProvider();
      observer?.disconnect();
      frame.hidden = false;
      frame.loading = "eager";
      const src = backup ? yandexMap(current) : frame.dataset[current];
      const label = {overview:'офис и производство НЗМО', production:'производство НЗМО', office:'офис НЗМО'};
      frame.title = (backup ? 'Яндекс Карты' : '2ГИС') + ' — ' + label[current];
      if (frame.getAttribute('src') !== src) frame.src = src;
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.map === current)));
      routes.forEach((link, i) => {
        const [lon, lat] = points[places[i]];
        link.href = backup ? 'https://yandex.ru/maps/?rtext=~' + lat + ',' + lon : originalRoutes[i];
      });
      toggle.textContent = backup ? 'Вернуться к 2ГИС' : 'Показать Яндекс Карты';
    }

    buttons.forEach(button => {
      button.disabled = false;
      button.hidden = false;
      button.addEventListener('click', () => {
        current = button.dataset.map;
        render();
      });
    });
    section.querySelectorAll('.location-card__show').forEach(label => { label.hidden = false; });
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      manual = true;
      backup = !backup;
      render();
    });

    // Start automatically near the map. An explicit location choice wins
    // even if the observer has a pending callback.
    function start() {
      if (!frame.hidden) return;
      render();
    }
    function checkProvider() {
      // A cross-origin iframe fires load even on network errors. Check the widget
      // endpoint independently, without downloading a second copy of the map.
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6500);
      fetch(frame.dataset.overview, {
        method:'HEAD', mode:'no-cors', credentials:'omit', signal:controller.signal
      }).catch(() => {
        if (manual) return;
        backup = true;
        render();
      }).finally(() => clearTimeout(timer));
    }
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) start();
      }, {rootMargin: '320px 0px'});
      observer.observe(frame.parentElement);
    } else start();
  });
})();
