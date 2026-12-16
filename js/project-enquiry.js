(() => {
  if (!window.HTMLDialogElement) return;
  const source = '/produktsiya/';

  // One consultation card for the two product grids and the compact menu.
  const menu = document.querySelector('[data-mega]');
  if (menu) {
    const phone = document.querySelector('.header__phone');
    const compact = document.createElement('div');
    compact.className = 'menu-help menu-help--compact';
    menu.append(compact);
    // The chat integration signals availability only when the widget can open.
    let chat;
    function setChat(widget) {
      chat = typeof widget?.open === 'function' ? widget : null;
      for (const label of menu.querySelectorAll('[data-menu-question] span')) {
        label.textContent = chat ? 'Написать в чат' : 'Задать вопрос';
      }
    }
    for (const card of menu.querySelectorAll('.menu-help')) {
      const section = card.closest('[data-pane]')?.querySelector('.mega2__title')?.textContent.trim();
      card.innerHTML = `<span class="menu-help__mark" aria-hidden="true"><i></i></span>
        <strong>Поможем с выбором</strong>
        <span class="menu-help__hint">Подскажем, что подойдёт для вашего проекта</span>
        <div class="menu-help__actions">
          <a data-menu-call><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7.6 3H5a2 2 0 0 0-2 2c.6 8.3 7.7 15.4 16 16a2 2 0 0 0 2-2v-2.6a1.5 1.5 0 0 0-1.2-1.5l-3.4-.8a1.7 1.7 0 0 0-1.5.4l-1.5 1.4a15.4 15.4 0 0 1-5.3-5.3l1.4-1.5a1.7 1.7 0 0 0 .4-1.5l-.8-3.4A1.5 1.5 0 0 0 7.6 3Z"/></svg>Позвонить</a>
          <button type="button" data-menu-question aria-haspopup="dialog"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4h10a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-6l-5 3v-3a4 4 0 0 1-3-4V8a4 4 0 0 1 4-4Z"/><path d="M8 10h8m-8 4h5"/></svg><span>Задать вопрос</span></button>
        </div>`;
      const call = card.querySelector('[data-menu-call]');
      call.href = phone.href;
      call.title = phone.textContent.trim();
      const ask = card.querySelector('[data-menu-question]');
      ask.dataset.enquiryTopic = section ? 'Консультация · ' + section : 'Помощь с выбором продукции';
    }
    window.addEventListener('nzmo:chat-ready', event => setChat(event.detail));
    window.addEventListener('nzmo:chat-unavailable', () => setChat(null));
    menu.addEventListener('click', event => {
      const ask = event.target.closest('[data-menu-question]');
      if (!chat || !ask || event.defaultPrevented) return;
      try {
        const opened = chat.open();
        if (opened === false) { setChat(null); return; }
        event.preventDefault();
        if (opened?.then) Promise.resolve(opened).then(result => {
          if (result === false) throw Error('Chat unavailable');
        }).catch(() => {
          setChat(null);
          if (!document.querySelector('dialog[open]')) ask.click();
        });
      } catch { setChat(null); } // The regular question form handles this click.
    });
  }

  function registerDialog({selector, titleId, title, beforeOpen, onOpen, afterClose}) {
    const dialog = document.createElement('dialog');
    dialog.className = 'calc-lead project-enquiry';
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.innerHTML = '<button type="button" class="calc-lead__close" aria-label="Закрыть">×</button><h2></h2><div data-enquiry-body><p role="status">Загружаем форму…</p></div>';
    const heading = dialog.querySelector('h2');
    heading.id = titleId;
    heading.textContent = title;
    const body = dialog.querySelector('[data-enquiry-body]');
    let opener;

    document.addEventListener('click', event => {
      const link = event.target.closest(selector);
      if (!link || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      // The menu closes before the dialog opens, so return to its visible trigger.
      opener = link.closest('.has-mega')?.querySelector('.nav__prod') || link;
      if (opener !== link && !opener.getClientRects().length) opener = document.querySelector('.burger') || opener;
      if (!dialog.isConnected) document.body.append(dialog);
      heading.textContent = link.hasAttribute('data-kd-cta') ? 'Рассчитать проект' :
        (link.classList.contains('header__cta') ? 'Посчитать проект' : link.dataset.enquiryHeading) || (link.dataset.enquiryForm ? link.textContent.trim() : title);
      beforeOpen?.(body, link);
      dialog.showModal();
      document.documentElement.classList.add('calc-lead-open');
      onOpen(body, link);
    });

    dialog.querySelector('.calc-lead__close').addEventListener('click', () => dialog.close());
    let pressedOutside = false;
    const outside = e => {
      const r = dialog.getBoundingClientRect();
      return e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    };
    dialog.addEventListener('pointerdown', e => { pressedOutside = outside(e); });
    dialog.addEventListener('click', e => { if (pressedOutside && outside(e)) dialog.close(); });
    dialog.addEventListener('close', () => {
      afterClose?.();
      document.documentElement.classList.remove('calc-lead-open');
      opener?.focus({preventScroll: true});
    });
  }

  function setTopic(form, topic) {
    if (!topic || !form.elements.config) return;
    delete form.dataset.topicCleared;
    form.elements.config.value = topic;
    let echo = form.querySelector('[data-config-echo]');
    if (!echo) {
      echo = document.createElement('div');
      echo.className = 'lead-config';
      echo.dataset.configEcho = '';
      form.prepend(echo);
      window.NzmoLeadTopic.attach(form, echo);
    }
    echo.textContent = 'Тема заявки · ' + topic;
    echo.hidden = false;
  }

  const pageForm = document.querySelector('#cta form[data-lead]');
  const cardForm = document.querySelector('.rail-project-contact form[data-lead]');
  const pageTitle = document.querySelector('main h1')?.textContent.trim();
  const projectLinks = 'a[href="/produktsiya/#cta"], a[href^="/produktsiya/?config="], a[href^="/servis/raschet-proekta/"], [data-project-enquiry], [data-scratch-request]';
  if (pageForm && !pageForm.id) pageForm.id = 'page-quote';

  for (const link of document.querySelectorAll(projectLinks + ', a[href="#cta"], a[href^="?config="], [data-cta-cfg], [data-partner-apply]')) {
    if (link.matches('[data-rc-cta], [data-gc-cta], [data-kd-cta], [data-partner-open], [data-enquiry-form]')) continue;
    const url = new URL(link.getAttribute('href') || location.href, location.href);
    const local = link.matches('[data-partner-apply], [data-cta-cfg]') ||
      (url.pathname === location.pathname && url.hash === '#cta' && !link.matches(projectLinks));
    if (!local && !link.matches(projectLinks)) continue;
    link.setAttribute('aria-haspopup', 'dialog');
    const form = local ? pageForm : cardForm;
    if (form) {
      link.dataset.enquiryForm = form.id;
      link.removeAttribute('data-project-enquiry');
    } else {
      link.dataset.projectEnquiry = '';
    }
    const topic = link.dataset.ctaCfg || url.searchParams.get('config');
    if (topic) link.dataset.enquiryTopic = topic;
    if (link.dataset.ctaKind) link.dataset.enquiryKind = link.dataset.ctaKind;
    link.removeAttribute('data-cta-cfg');
  }

  function registerSharedForm(selector, title, kind) {
    if (!document.querySelector(selector)) return;
    let pending;
    let loaded;
    let activeLink;
    async function prepareForm(body) {
      const response = await fetch(source, {credentials: 'same-origin'});
      if (!response.ok) throw new Error('Form unavailable');
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      const form = template.content.querySelector('#cta form[data-lead="quote"]');
      if (!form) throw new Error('Form unavailable');
      form.removeAttribute('id');
      form.classList.replace('cta2__form', 'calc-lead__form');
      form.elements.page.value = location.pathname;
      form.dataset.lead = kind;
      const submit = form.querySelector('[data-lead-submit]');
      if (kind === 'sample') submit.dataset.leadAction = submit.textContent = 'Запросить образцы';
      if (kind === 'question') {
        submit.dataset.leadAction = submit.textContent = 'Отправить вопрос';
        const message = form.elements.message;
        const label = message.closest('label');
        label.querySelector('span').textContent = 'Ваш вопрос';
        message.required = true;
        message.placeholder = 'Что хотите уточнить?';
        form.querySelector('.lead-preferences').before(label);
      }
      body.replaceChildren(form);
      form.dispatchEvent(new CustomEvent('nzmo:lead-init', {bubbles: true}));
      if (!form.dataset.leadReady) throw new Error('Form unavailable');
      return form;
    }
    registerDialog({
      selector, titleId: 'shared-enquiry-' + kind, title,
      async onOpen(body, link) {
        activeLink = link;
        try {
          pending ||= prepareForm(body);
          const form = loaded || await pending;
          loaded = form;
          if (activeLink !== link || !body.closest('dialog[open]')) return;
          const config = link.dataset.enquiryTopic ||
            new URL(link.getAttribute('href') || location.href, location.href).searchParams.get('config');
          const topic = config || (kind === 'sample' ? ['Образцы и выкраска', pageTitle].filter(Boolean).join(' · ') :
            (location.pathname === '/' ? '' : pageTitle));
          form.elements.config.value = topic || '';
          if (topic) setTopic(form, topic);
          else form.querySelector('[data-config-echo]').hidden = true;
          form.querySelector('[data-lead-contact]').focus({preventScroll: true});
        } catch {
          pending = null;
          body.innerHTML = '<p role="alert">Не удалось загрузить форму. Закройте окно и попробуйте ещё раз.</p>';
        }
      }
    });
  }
  registerSharedForm('[data-project-enquiry]', 'Посчитать проект', 'quote');
  registerSharedForm('[data-menu-question]', 'Задать вопрос', 'question');
  registerSharedForm('[data-enquiry-samples]', 'Запросить образцы и выкраску', 'sample');

  const registered = new Set();
  const productTrigger = document.querySelector('[data-kdlg] [data-kd-cta]');
  const productForm = productTrigger && document.querySelector('#cta form[data-lead="quote"]');
  const triggers = [...document.querySelectorAll('[data-enquiry-form]')];
  if (productForm) triggers.push(productTrigger);
  for (const trigger of triggers) {
    const form = trigger === productTrigger ? productForm : document.getElementById(trigger.dataset.enquiryForm);
    if (!form || registered.has(form)) continue;
    registered.add(form);
    // Keep the contact, selected files and validation state when switching views.
    const marker = document.createComment('inline enquiry form');
    form.before(marker);
    const submit = form.querySelector('[data-lead-submit]');
    const echo = form.querySelector('[data-config-echo]');
    let previous;
    let selectionField;
    let openedPreferences;
    let openingConfig;
    const selectors = [];
    if (form.id) selectors.push('[data-enquiry-form="' + CSS.escape(form.id) + '"]');
    if (form === productForm) selectors.push('[data-kdlg] [data-kd-cta]');
    registerDialog({
      selector: selectors.join(','),
      titleId: (form.id || 'product-quote') + '-title',
      title: trigger.textContent.trim(),
      beforeOpen(body, link) {
        previous = {topic: form.elements.config?.value, content: echo ? [...echo.childNodes] : [], hidden: echo?.hidden,
          kind: form.dataset.lead, action: submit?.dataset.leadAction, label: submit?.textContent};
        if (link.hasAttribute('data-kd-cta')) {
          const original = form.elements.config;
          const field = document.createElement('textarea');
          field.name = original.name;
          field.setAttribute('aria-label', 'Выбранная комплектация');
          field.rows = 2;
          field.value = link.dataset.enquiryTopic;
          const label = document.createElement('label');
          label.className = 'enquiry-selection';
          const caption = document.createElement('span');
          caption.textContent = 'Выбранная комплектация';
          label.append(caption, field);
          original.replaceWith(label);
          form.prepend(label);
          delete form.dataset.topicCleared;
          const row = window.NzmoLeadTopic.attach(form, label, () => {
            submit.textContent = submit.dataset.leadAction = 'Получить расчёт';
          });
          selectionField = {row, original};
          if (echo) echo.hidden = true;
        } else {
          setTopic(form, link.dataset.enquiryTopic || previous.topic);
        }
        openingConfig = form.elements.config?.value;
        const preferences = form.querySelector('.lead-preferences');
        openedPreferences = link.hasAttribute('data-cta-details') && preferences && !preferences.open ? preferences : null;
        if (openedPreferences) openedPreferences.open = true;
        const kind = link.hasAttribute('data-kd-cta') ? 'quote' : link.dataset.enquiryKind;
        if (kind && submit) {
          form.dataset.lead = kind;
          submit.textContent = submit.dataset.leadAction = ({engineer: 'Запросить консультацию', album: 'Получить альбом', sample: 'Запросить образцы', partner: 'Обсудить сотрудничество', support: 'Отправить вопрос'})[kind] ||
            link.dataset.enquiryAction || (selectionField ? 'Отправить параметры на расчёт' : 'Получить расчёт');
        }
        form.classList.replace('cta2__form', 'calc-lead__form');
        body.replaceChildren(form);
      },
      onOpen() { form.querySelector('[data-lead-contact]').focus({preventScroll: true}); },
      afterClose() {
        form.classList.replace('calc-lead__form', 'cta2__form');
        marker.after(form);
        if (openedPreferences) openedPreferences.open = false;
        const usedProductSelection = Boolean(selectionField);
        const cleared = form.dataset.topicCleared && !form.elements.config.value;
        if (selectionField) {
          selectionField.row.replaceWith(selectionField.original);
          selectionField = null;
        }
        if (form.elements.config?.value === openingConfig || usedProductSelection) form.elements.config.value = previous.topic || '';
        if (cleared) form.elements.config.value = '';
        if (echo) {
          echo.replaceChildren(...(cleared ? [] : previous.content));
          echo.hidden = cleared || previous.hidden;
        }
        else form.querySelector('[data-config-echo]')?.remove();
        form.dataset.lead = previous.kind;
        if (submit && previous.action) {
          submit.dataset.leadAction = previous.action;
          submit.textContent = previous.label;
        }
      }
    });
    if (trigger.id) {
      const openLinkedForm = () => {
        if (location.hash === '#' + trigger.id && !document.querySelector('dialog[open]')) trigger.click();
      };
      window.addEventListener('hashchange', openLinkedForm);
      openLinkedForm();
    }
  }

  if (cardForm && location.hash === '#cta' && new URLSearchParams(location.search).get('config')) {
    const openConfiguredCard = () => {
      if (!document.querySelector('dialog[open]')) {
        cardForm.closest('#cta')?.querySelector('.rail-project-contact__actions button')?.click();
      }
    };
    if (document.readyState === 'complete') openConfiguredCard();
    else window.addEventListener('load', openConfiguredCard, {once: true});
  }
})();
