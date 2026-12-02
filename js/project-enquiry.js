(() => {
  if (!window.HTMLDialogElement) return;
  const source = '/produktsiya/';
  const linkSelector = 'a[data-project-enquiry]';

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
      opener = link;
      if (!dialog.isConnected) document.body.append(dialog);
      heading.textContent = link.hasAttribute('data-kd-cta') ? 'Рассчитать проект' :
        link.dataset.enquiryForm ? link.textContent.trim() : title;
      beforeOpen?.(body, link);
      dialog.showModal();
      document.documentElement.classList.add('calc-lead-open');
      onOpen(body);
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
    form.elements.config.value = topic;
    let echo = form.querySelector('[data-config-echo]');
    if (!echo) {
      echo = document.createElement('div');
      echo.className = 'lead-config';
      echo.dataset.configEcho = '';
      form.prepend(echo);
    }
    echo.textContent = 'Тема заявки · ' + topic;
    echo.hidden = false;
  }

  if (document.querySelector(linkSelector)) {
    let formPromise;
    async function prepareForm(body) {
      // Use the same form, consent and attachments as the full enquiry page.
      const response = await fetch(source, {credentials: 'same-origin'});
      if (!response.ok) throw new Error('Form unavailable');
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      const form = template.content.querySelector('#cta form[data-lead="quote"]');
      if (!form) throw new Error('Form unavailable');
      form.removeAttribute('id');
      form.classList.remove('cta2__form');
      form.classList.add('calc-lead__form');
      form.elements.page.value = location.pathname;
      if (location.pathname === '/' && form.elements.config) form.elements.config.value = '';
      if (location.pathname !== '/' && location.pathname !== source) {
        setTopic(form, document.querySelector('#cta [name=config]')?.value || document.querySelector('main h1')?.textContent.trim());
      }
      body.replaceChildren(form);
      form.dispatchEvent(new CustomEvent('nzmo:lead-init', {bubbles: true}));
      if (!form.dataset.leadReady) throw new Error('Form unavailable');
      if (body.closest('dialog[open]')) {
        form.querySelector('[data-lead-contact]').focus({preventScroll: true});
      }
    }
    registerDialog({
      selector: linkSelector,
      titleId: 'project-enquiry-title',
      title: 'Посчитать проект',
      onOpen(body) {
        if (!formPromise) {
          formPromise = prepareForm(body).catch(() => {
            body.innerHTML = '<p>Не удалось загрузить форму.</p><a class="btn btn--navy" href="/produktsiya/#cta">Перейти к расчёту</a>';
            formPromise = null;
          });
        } else {
          body.querySelector('[data-lead-contact]')?.focus({preventScroll: true});
        }
      }
    });
  }

  const cardForm = document.querySelector('.rail-project-contact form[data-lead]');
  if (cardForm?.id) {
    // Older entry points now open the same form as the manager card.
    for (const link of document.querySelectorAll('a[href="#cta"], a[data-cta-cfg]')) {
      if (link.matches('[data-enquiry-form], [data-project-enquiry], [data-gc-cta], [data-rc-cta]')) continue;
      link.dataset.enquiryForm = cardForm.id;
      link.setAttribute('aria-haspopup', 'dialog');
      if (link.dataset.ctaCfg) link.dataset.enquiryTopic = link.dataset.ctaCfg;
      if (link.dataset.ctaKind) link.dataset.enquiryKind = link.dataset.ctaKind;
      link.removeAttribute('data-cta-cfg');
    }
  }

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
          field.readOnly = true;
          field.rows = 2;
          field.value = link.dataset.enquiryTopic;
          const label = document.createElement('label');
          label.className = 'enquiry-selection';
          const caption = document.createElement('span');
          caption.textContent = 'Выбранная комплектация';
          label.append(caption, field);
          original.replaceWith(label);
          form.prepend(label);
          selectionField = {label, original};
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
          submit.textContent = submit.dataset.leadAction = form.dataset.lead === 'engineer'
            ? 'Запросить консультацию' : selectionField ? 'Отправить параметры на расчёт' : 'Получить расчёт';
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
        if (selectionField) {
          selectionField.label.replaceWith(selectionField.original);
          selectionField = null;
        }
        if (form.elements.config?.value === openingConfig || usedProductSelection) form.elements.config.value = previous.topic || '';
        if (echo) { echo.replaceChildren(...previous.content); echo.hidden = previous.hidden; }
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
