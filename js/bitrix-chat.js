// До согласия на статистику не загружаем виджет с историей переходов автоматически.
(function () {
  'use strict';
  if (window.self !== window.top || document.querySelector('[data-nzmo-chat]')) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.nzmoChat = '';
  button.setAttribute('aria-label', 'Открыть онлайн-чат');
  button.innerHTML = '<svg width="27" height="27" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 3h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M19 7h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2v3l-4-3h-6a2 2 0 0 1-2-2v-1h7a4 4 0 0 0 4-4Z"/></svg>';
  const status = document.createElement('span');
  status.className = 'nzmo-chat-status';
  status.setAttribute('role', 'status');
  document.body.append(button, status);

  let loader, timeout, requested = false;
  function unavailable() {
    button.disabled = false;
    if (requested) status.textContent = 'Чат не загрузился. Попробуйте ещё раз или позвоните нам.';
    requested = false;
  }

  function load() {
    if (loader) return;
    loader = document.createElement('script');
    loader.async = true;
    loader.src = 'https://crm.nzmo.ru/upload/crm/site_button/loader_4_sdbe43.js?' + Math.floor(Date.now() / 60000);
    loader.onerror = () => {
      loader.remove();
      loader = null;
      clearTimeout(timeout);
      unavailable();
    };
    document.head.appendChild(loader);
  }

  window.addEventListener('onBitrixLiveChat', function (event) {
    const widget = event.detail.widget;
    clearTimeout(timeout);
    button.remove();
    status.remove();
    if (requested && !document.querySelector('dialog[open]')) widget.open();
  }, {once: true});

  button.addEventListener('click', function () {
    requested = true;
    button.disabled = true;
    status.textContent = 'Открываем чат…';
    timeout = setTimeout(unavailable, 18000);
    load();
  });

  if (window.nzmoConsent) load();
  else document.addEventListener('nzmo:consent', load, {once: true});
})();
