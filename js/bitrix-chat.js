// Загружаем Битрикс24 только по запросу из меню или по нажатию на кнопку чата.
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

  let loader, timeout, requested = false, widget, menuRequest;
  // Both entry points share a single loader, including when chat starts on demand.
  const chat = {
    open() {
      if (widget) return widget.open();
      if (!menuRequest) {
        const promise = new Promise((resolve, reject) => { menuRequest = {resolve, reject}; });
        menuRequest.promise = promise;
        button.click();
        return promise;
      }
      return menuRequest.promise;
    }
  };
  function announce() {
    window.dispatchEvent(new CustomEvent('nzmo:chat-ready', {detail: chat}));
  }
  function unavailable() {
    button.disabled = false;
    window.dispatchEvent(new Event('nzmo:chat-unavailable'));
    if (menuRequest) {
      status.textContent = '';
      menuRequest.reject(new Error('Chat unavailable'));
      menuRequest = null;
    } else if (requested) status.textContent = 'Чат не загрузился. Попробуйте ещё раз или позвоните нам.';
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
    widget = event.detail.widget;
    announce();
    clearTimeout(timeout);
    button.remove();
    status.remove();
    const shouldOpen = requested && !document.querySelector('dialog[open]');
    requested = false;
    if (shouldOpen) {
      if (menuRequest) menuRequest.resolve(Promise.resolve().then(() => widget.open()));
      else widget.open();
    } else menuRequest?.resolve();
    menuRequest = null;
  }, {once: true});

  button.addEventListener('click', function () {
    requested = true;
    button.disabled = true;
    status.textContent = 'Открываем чат…';
    timeout = setTimeout(unavailable, 18000);
    load();
  });

  announce();

  // Возврат через «Назад» может восстановить документ вместе с открытым чатом.
  window.addEventListener('pagehide', () => {
    if (!requested) return;
    requested = false;
    clearTimeout(timeout);
    menuRequest?.resolve();
    menuRequest = null;
    button.disabled = false;
    status.textContent = '';
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && document.querySelector('.bx-livechat-title')?.getClientRects().length) {
      widget?.close?.();
    }
  });
})();
