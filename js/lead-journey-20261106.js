/* UI only until P0-FORMS is completed. CRM adapter must return a verified receipt.
   NzmoLeadTransport: ready === true, create(payload, {requestId, files}) -> {id, token, attachmentsAccepted:true when files exist},
   append({id, token}, payload, files, {requestId}) -> {id, accepted:true}.
   No credentials, simulated server responses or real conversion events in preview. */
(function () {
  'use strict';
  const KEY = 'nzmo_lead_v2';
  const TTL = 2 * 60 * 60 * 1000;
  const methods = {phone:'По телефону',telegram:'В Telegram',max:'В MAX',email:'По электронной почте'};
  // The first-party receiver on the production host confirms CRM delivery.
  if (!window.NzmoLeadTransport && ['nzmo.ru', 'www.nzmo.ru'].includes(location.hostname)) {
    async function sendLead(path, payload, files, requestId, token) {
      const body = new FormData();
      body.set('payload', JSON.stringify(payload));
      for (const file of files) body.append('files', file, file.name);
      const headers = {'Idempotency-Key': requestId};
      if (token) headers.Authorization = 'Bearer ' + token;
      const response = await fetch(path, {method:'POST', body, headers, credentials:'same-origin', redirect:'error'});
      if (!response.ok) throw new Error('CRM delivery failed');
      return response.json();
    }
    window.NzmoLeadTransport = {
      ready: true,
      create: (data, {requestId, files}) => sendLead('/api/leads', data, files, requestId),
      append: (receipt, data, files, {requestId}) =>
        sendLead('/api/leads/' + encodeURIComponent(receipt.id) + '/details', data, files, requestId, receipt.token)
    };
  }
  const transport = () => window.NzmoLeadTransport && window.NzmoLeadTransport.ready === true ? window.NzmoLeadTransport : null;
  const value = (form, name) => {
    const raw = form.elements.namedItem(name)?.value || '';
    return name === 'contact' && raw === emptyPrefix ? '' : String(raw).trim();
  };
  const uuid = () => crypto.randomUUID();
  const save = data => { try { sessionStorage.setItem(KEY, JSON.stringify({...data, savedAt: Date.now()})); return true; } catch (_) { return false; } };
  const read = () => { try { const d=JSON.parse(sessionStorage.getItem(KEY)); if(d && typeof d==='object' && d.payload && typeof d.payload==='object' && Date.now()-d.savedAt<TTL && d.savedAt<=Date.now()) return d; sessionStorage.removeItem(KEY); } catch (_) {} return null; };
  const event = (action,kind) => document.dispatchEvent(new CustomEvent('nzmo:lead-ui',{detail:{action,kind}}));
  function status(node, message, error=false) { node.hidden=false;node.textContent=message;node.classList.toggle('is-error',error); }
  const phoneExample = '+7 (999) 123-45-67';
  const emptyPrefix = '+7 (';
  const phoneCharacters = /^\+?[\d\s().-]+$/;
  const phoneMode = mode => mode === 'phone' || mode === 'max';
  const digitsOnly = text => text.replace(/\D/g, '');

  function formatContact(raw, mode, complete) {
    if (mode && !phoneMode(mode)) return raw;
    const text = raw.trim();
    if (!phoneCharacters.test(text)) return raw;
    if (text.startsWith('+') && !text.startsWith('+7')) return raw;
    let digits = digitsOnly(text);
    if (!text.startsWith('+7') && !phoneMode(mode) && (!complete || digits.length < 10)) return raw;
    if (!digits) return raw;
    const hasDomesticPrefix = /^[78][\s(.-]/.test(text) || (/^[78]/.test(digits) && digits.length !== 10);
    if (text.startsWith('+7') || hasDomesticPrefix) digits = digits.slice(1);
    // Keep overflow visible. Submission validates the full number.
    if (!digits) return emptyPrefix;
    let result = emptyPrefix + digits.slice(0, 3);
    if (digits.length > 3) result += ') ' + digits.slice(3, 6);
    if (digits.length > 6) result += '-' + digits.slice(6, 8);
    if (digits.length > 8) result += '-' + digits.slice(8);
    return result;
  }

  function applyContactFormat(input, mode, complete) {
    const raw = input.value;
    const formatted = formatContact(raw, mode, complete);
    if (formatted === raw) return;
    const caret = input.selectionStart ?? raw.length;
    const trailingDigits = digitsOnly(raw.slice(caret)).length;
    input.value = formatted;
    if (document.activeElement !== input) return;
    let pos = formatted.length;
    for (let left = trailingDigits; pos > 0 && left > 0;) {
      if (/\d/.test(formatted[--pos])) left--;
    }
    input.setSelectionRange(pos, pos);
  }

  const emailError = 'Введите адрес почты в формате name@company.ru';
  function isEmailAddress(text) {
    const parts = text.split('@');
    if (parts.length !== 2) return false;
    const [local, domain] = parts;
    const labels = domain.split('.');
    return local.length > 0 && local.length <= 64 &&
      !local.split('.').some(part => !part || /[\s(),:;<>@"\\\[\]]/u.test(part)) &&
      labels.length > 1 && labels.every(label => /^[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?$/u.test(label));
  }

  function setupContact(form) {
    const input=form.querySelector('[data-lead-contact]'), select=form.querySelector('[data-contact-method]');
    if(!input || !select)return;
    const label = form.querySelector('[data-contact-label]');
    label.id ||= 'contact-label-' + uuid();
    input.setAttribute('aria-labelledby', label.id);
    let hint;
    function showEmailError(show) {
      if (!hint && !show) return;
      if (!hint) {
        hint = document.createElement('small');
        hint.className = 'lead-contact-error';
        hint.id = 'email-error-' + uuid();
        hint.setAttribute('aria-live', 'polite');
        input.after(hint);
        input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), hint.id].filter(Boolean).join(' '));
      }
      hint.textContent = show ? emailError : '';
      hint.hidden = !show;
      if (show) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    function update(){
      showEmailError(false);
      const labels={phone:['Телефон',phoneExample,'tel','tel'],telegram:['Имя пользователя в Telegram','@username','text','off'],max:['Телефон для связи в MAX',phoneExample,'tel','tel'],email:['Email','mail@company.ru','email','email']};
      const spec=labels[select.value] || ['Телефон или email','Телефон или email','text','off'];
      label.replaceChildren(document.createTextNode(spec[0]+' '));
      if(!form.classList.contains('lead-form--compact')){const small=document.createElement('small');small.textContent=input.required?'обязательно':'необязательно';label.append(small);}
      const summary=form.querySelector('[data-reply-summary]');if(summary)summary.textContent=select.value?'Ответ: '+methods[select.value].toLowerCase():'Выбрать способ ответа';
      input.spellcheck=false;input.autocapitalize='none';input.type=spec[2];input.autocomplete=spec[3];input.placeholder=spec[1];input.inputMode=spec[2]==='tel'?'tel':spec[2]==='email'?'email':'text';input.setCustomValidity('');
    }
    const acceptsPhone = () => !select.value || phoneMode(select.value);
    let countryEntered = false;
    let literal = '';
    let previousDisplay = '';
    let pendingText = null;
    function seedPrefix() {
      if (!input.value) {
        if (phoneMode(select.value)) input.value = emptyPrefix;
        countryEntered = false;
        literal = '';
      }
      previousDisplay = input.value;
    }
    input.addEventListener('focus', () => {
      seedPrefix();
      if (input.value === emptyPrefix) input.setSelectionRange(emptyPrefix.length, emptyPrefix.length);
    });
    input.addEventListener('beforeinput', event => {
      pendingText = null;
      if (!acceptsPhone()) return;
      const allSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
      if (event.inputType.startsWith('insert') && !event.isComposing) {
        const text = event.data ?? event.dataTransfer?.getData('text/plain');
        if (allSelected || (input.value === emptyPrefix && !countryEntered)) {
          literal = '';
          countryEntered = false;
        }
        // Keep the original spelling if someone enters a numeric email address
        // in the combined contact field, even after phone separators appeared.
        if (text != null && (allSelected || input.selectionStart === input.value.length || input.value === emptyPrefix)) {
          pendingText = literal + text;
        }
        if (event.cancelable && input.value === emptyPrefix && !countryEntered && text != null) {
          event.preventDefault();
          input.value = text;
          input.setSelectionRange(text.length, text.length);
          input.dispatchEvent(new InputEvent('input', {bubbles:true, data:text, inputType:event.inputType}));
        }
        return;
      }
      if (!event.cancelable || !input.value.startsWith(emptyPrefix)) return;
      const start = input.selectionStart, end = input.selectionEnd;
      let from = start, to = end;
      // WebKit can use the original selection for its native delete. Apply the
      // complete range ourselves when a formatting character is involved.
      if (input.value === emptyPrefix && event.inputType.startsWith('delete')) {
        from = 0;
        to = input.value.length;
      } else if (start !== end) {
        return;
      } else if (event.inputType === 'deleteContentBackward' && start > emptyPrefix.length) {
        while (from > emptyPrefix.length && /\D/.test(input.value[from - 1])) from--;
        if (from === start) return;
        from--;
      } else if (event.inputType === 'deleteContentForward') {
        while (to < input.value.length && /\D/.test(input.value[to])) to++;
        if (to === end) return;
        to = Math.min(to + 1, input.value.length);
      } else {
        return;
      }
      event.preventDefault();
      input.setRangeText('', from, to, 'start');
      input.dispatchEvent(new InputEvent('input', {bubbles:true, inputType:event.inputType}));
    });
    input.addEventListener('input', event => {
      showEmailError(false);
      input.setCustomValidity('');
      if (event.isComposing) return;
      if (!acceptsPhone()) { previousDisplay = input.value; return; }
      let raw = input.value;
      // Some mobile autofill and paste events have no beforeinput data.
      if (previousDisplay === emptyPrefix && !countryEntered && raw.startsWith(emptyPrefix)) {
        raw = raw.slice(emptyPrefix.length);
        input.value = raw;
      }
      const entered = pendingText;
      pendingText = null;
      if (!select.value && previousDisplay.startsWith(emptyPrefix) && entered != null && /[^+\d\s().-]/u.test(entered)) {
        input.value = entered;
      } else {
        applyContactFormat(input, select.value || 'phone', true);
      }
      if (!select.value && input.value === emptyPrefix && event.inputType?.startsWith('delete')) input.value = '';
      if (input.value === emptyPrefix) {
        countryEntered = /^(?:[78]|\+7)$/.test(raw.trim());
      }
      literal = entered ?? (input.value.startsWith(emptyPrefix) ? digitsOnly(input.value.slice(emptyPrefix.length)) : input.value);
      seedPrefix();
    });
    input.addEventListener('blur', () => {
      applyContactFormat(input, select.value, true);
      seedPrefix();
      const text = value(form, 'contact');
      const expectsEmail = select.value === 'email' || (!select.value && /[^+\d\s().-]/u.test(text));
      showEmailError(Boolean(text && expectsEmail && !isEmailAddress(text)));
    });
    select.addEventListener('change', () => {
      if (input.value === emptyPrefix) input.value = '';
      countryEntered = false;
      literal = '';
      update();
      applyContactFormat(input, select.value, true);
      seedPrefix();
    });
    update();
    applyContactFormat(input, select.value, true);
    seedPrefix();
    return update;
  }
  function validate(form, required=true) {
    const input=form.querySelector('[data-lead-contact]'), mode=value(form,'contact_method');
    applyContactFormat(input,mode,true);
    const contact=value(form, 'contact');
    input.setCustomValidity('');
    const digits=digitsOnly(contact);
    const foreign=contact.startsWith('+') && !contact.startsWith('+7');
    const phone=phoneCharacters.test(contact) && (foreign ? /^[1-9]\d{9,14}$/.test(digits) : contact.startsWith('+7') && digits.length===11);
    const phoneError=foreign ? 'Введите номер полностью, с кодом страны.' : 'Проверьте номер: после +7 нужны ровно 10 цифр. Например, '+phoneExample+'.';
    const email = isEmailAddress(contact);
    const telegram=/^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(contact) || /^https:\/\/t\.me\/[A-Za-z][A-Za-z0-9_]{4,31}\/?$/.test(contact);
    let message='';
    if(required && !contact)message='Укажите телефон или email для связи.';
    else if(contact && mode==='email' && !email)message=emailError;
    else if(contact && (mode==='phone'||mode==='max') && !phone)message=phoneError;
    else if(contact && mode==='telegram' && !telegram)message='Укажите имя пользователя Telegram: @username. Его можно найти в настройках Telegram.';
    else if(contact && !mode && !phone && !email)message=phoneCharacters.test(contact) ? phoneError : emailError;
    if(message)input.setCustomValidity(message);
    const invalid=[...form.elements].find(el=>typeof el.checkValidity==='function'&&!el.checkValidity());
    if(invalid){const details=invalid.closest('details');if(details)details.open=true;invalid.reportValidity();return false;}
    return true;
  }
  function payload(form, previous={}){
    const next={...previous};
    for(const name of ['name','contact','contact_method','message','city','deadline','product','quantity','contact_time','config'])if(form.elements.namedItem(name))next[name]=value(form,name);
    if (form.elements.config) {
      if (!next.config && form.dataset.topicCleared) next.topicCleared = true;
      else delete next.topicCleared;
    }
    next.agree=!!form.elements.namedItem('agree')?.checked;
    return next;
  }
  // Local, expiring attachment draft. Binary content never enters sessionStorage.
  function fileStore(action, key, files) {
    return new Promise((resolve,reject)=>{
      let request;try{request=indexedDB.open('nzmo-lead-attachments',1);}catch(_){reject(new Error('file-storage'));return;}
      request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'key'});
      request.onerror=()=>reject(new Error('file-storage'));
      request.onsuccess=()=>{
        const db=request.result, tx=db.transaction('drafts','readwrite'), store=tx.objectStore('drafts');let result=[];
        const sweep=store.openCursor();sweep.onsuccess=()=>{const c=sweep.result;if(c){if(Date.now()-c.value.savedAt>TTL)c.delete();c.continue();}};
        if(action==='put')store.put({key,files,savedAt:Date.now()});
        if(action==='delete')store.delete(key);
        if(action==='get'){const get=store.get(key);get.onsuccess=()=>{const d=get.result;if(d&&Date.now()-d.savedAt<=TTL)result=d.files||[];};}
        tx.oncomplete=()=>{db.close();resolve(result);};
        tx.onerror=tx.onabort=()=>{db.close();reject(new Error('file-storage'));};
      };
    });
  }
  function setupFiles(form, changed=()=>{}) {
    const input=form.querySelector('[data-lead-files]');if(!input)return null;
    const drop=form.querySelector('[data-file-drop]'),list=form.querySelector('[data-file-list]'),error=form.querySelector('[data-file-error]'),hint=form.querySelector('[data-file-hint]'),count=form.querySelector('[data-file-count]');
    hint.id='file-hint-'+uuid();input.setAttribute('aria-describedby',hint.id);
    let files=[],depth=0;
    const allowed=/\.(pdf|jpe?g|png|webp|heic|heif|dwg|dxf|docx?|xlsx?|zip)$/i;
    function render(){
      list.replaceChildren();const total=files.reduce((n,f)=>n+f.size,0),size=total<1048576?Math.max(1,Math.ceil(total/1024))+' КБ':(total/1048576).toLocaleString('ru-RU',{maximumFractionDigits:1})+' МБ';count.textContent=files.length?`${files.length} из 5 · ${size}`:'';
      for(const [index,file] of files.entries()){
        const li=document.createElement('li'),name=document.createElement('span'),button=document.createElement('button');
        name.textContent=file.name+' · '+(file.size<1048576?Math.max(1,Math.ceil(file.size/1024))+' КБ':(file.size/1048576).toLocaleString('ru-RU',{maximumFractionDigits:1})+' МБ');
        button.type='button';button.textContent='Убрать';button.setAttribute('aria-label','Убрать файл '+file.name);
        button.onclick=()=>{files.splice(index,1);error.hidden=true;render();changed();};li.append(name,button);list.append(li);
      }
    }
    function add(incoming){
      error.hidden=true;const candidate=[...files];
      for(const file of incoming)if(!candidate.some(f=>f.name===file.name&&f.size===file.size&&f.lastModified===file.lastModified))candidate.push(file);
      let message='';
      if(candidate.some(f=>!allowed.test(f.name)||/^(text\/html|image\/svg\+xml|application\/(x-msdownload|x-executable|javascript))$/i.test(f.type)))message='Этот формат не подходит. Выберите PDF, JPG, PNG, WebP, HEIC, DWG, DXF, Word, Excel или ZIP.';
      else if(candidate.some(f=>!f.size))message='Пустой файл не добавлен. Проверьте его и выберите заново.';
      else if(candidate.length>5)message='Можно прикрепить до 5 файлов. Уберите лишние и попробуйте снова.';
      else if(candidate.some(f=>f.size>10*1048576))message='Один файл должен быть не больше 10 МБ. Уменьшите его размер и попробуйте снова.';
      else if(candidate.reduce((n,f)=>n+f.size,0)>20*1048576)message='Общий размер — не больше 20 МБ. Уберите лишнее или уменьшите файлы.';
      if(message){error.textContent=message;error.hidden=false;}else{files=candidate;render();changed();}
      input.value='';
    }
    input.addEventListener('change',()=>add([...input.files]));
    drop.addEventListener('dragenter',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();depth++;drop.classList.add('is-over');}});
    drop.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
    drop.addEventListener('dragleave',e=>{e.preventDefault();if(--depth<=0){depth=0;drop.classList.remove('is-over');}});
    drop.addEventListener('drop',e=>{e.preventDefault();depth=0;drop.classList.remove('is-over');add([...e.dataTransfer.files]);});
    render();
    return {get:()=>[...files],set:next=>{files=next;render();},lock:locked=>{input.disabled=locked;list.querySelectorAll('button').forEach(b=>b.disabled=locked);drop.inert=locked;}};
  }

  // Keep the control outside the caption: calculators can replace its text.
  function attachTopicClear(form, caption, afterClear) {
    if (caption.parentElement.classList.contains('lead-topic')) return caption.parentElement;
    const row = document.createElement('div');
    row.className = 'lead-topic';
    caption.before(row);
    row.append(caption);
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'lead-topic__clear';
    clear.setAttribute('aria-label', 'Убрать тему заявки');
    clear.title = 'Убрать тему заявки';
    row.append(clear);
    clear.addEventListener('click', () => {
      form.elements.config.value = '';
      form.dataset.topicCleared = 'true';
      caption.hidden = true;
      afterClear?.();
      form.dispatchEvent(new Event('input', {bubbles:true}));
      form.querySelector('[data-lead-contact]')?.focus({preventScroll:true});
    });
    return row;
  }
  window.NzmoLeadTopic = {attach: attachTopicClear};

  function initForm(form){
    if(form.dataset.leadReady)return;
    form.dataset.leadReady='true';
    const config = form.elements.config;
    let echo = form.querySelector('[data-config-echo]');
    if (config?.value && !echo) {
      echo = document.createElement('div');
      echo.className = 'lead-config';
      echo.dataset.configEcho = '';
      form.prepend(echo);
    }
    if (echo) {
      if (config?.value && !echo.textContent.trim()) {
        echo.textContent = 'Тема заявки · ' + config.value;
        echo.hidden = false;
      }
      attachTopicClear(form, echo);
    }
    setupContact(form);
    const button=form.querySelector('[data-lead-submit]'), output=form.querySelector('[data-lead-status]');
    button.disabled=false;
    let busy=false, requestId=uuid(), previousPayload='', fileKey=uuid();
    const attachments=setupFiles(form,()=>{requestId=uuid();}) || {get:()=>[],lock:()=>{}};
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(busy||!validate(form))return;
      busy=true;button.disabled=true;output.hidden=true;
      const data=payload(form);data.kind=form.dataset.lead || 'quote';data.page=location.pathname;data.pageTitle=document.querySelector('h1')?.textContent.trim().slice(0,240)||'';
      const serialized=JSON.stringify(data);if(previousPayload && serialized!==previousPayload)requestId=uuid();previousPayload=serialized;
      Object.assign(data, window.nzmoLeadAttribution?.());
      let draft={payload:data,mode:'preview'};
      const files=attachments.get();attachments.lock(true);
      try {
        if(files.length){await fileStore('put',fileKey,files);draft.fileKey=fileKey;}
        else await fileStore('delete',fileKey,[]).catch(()=>{});
        if(transport()){
          button.textContent='Отправляем…';
          const receipt=await transport().create(data,{requestId,files});
          if(!receipt || typeof receipt.id!=='string' || !receipt.id || typeof receipt.token!=='string' || !receipt.token)throw new Error('receipt');
          if(files.length && receipt.attachmentsAccepted!==true)throw new Error('attachments');
          draft={...draft,mode:'accepted',receipt:{id:receipt.id,token:receipt.token}};
          if(files.length){await fileStore('delete',fileKey).catch(()=>{});delete draft.fileKey;}
        }
        if(!save(draft)){
          status(output,draft.mode==='accepted'?'Заявка принята. Не удалось открыть следующий шаг: браузер ограничил хранение данных. Позвоните нам, если хотите добавить детали.':'Браузер запретил сохранение черновика. Разрешите хранение данных для сайта или свяжитесь с нами напрямую.',draft.mode!=='accepted');
          if(draft.mode==='accepted'){button.textContent='Заявка принята';return;}
          throw new Error('storage');
        }
        event(draft.mode==='accepted'?'accepted':'preview',data.kind);
        location.assign('/spasibo/');
      } catch(error){
        if(error.message==='file-storage')status(output,'Не удалось сохранить вложения в браузере. Файлы остались здесь: попробуйте ещё раз или уберите их, чтобы продолжить без вложений.',true);
        else if(error.message!=='storage')status(output,'Не удалось отправить заявку. Данные остались в форме. Попробуйте ещё раз или свяжитесь с нами напрямую.',true);
        attachments.lock(false);busy=false;button.disabled=false;button.textContent=transport()?'Повторить отправку':button.dataset.leadAction;
      }
    });
  }
  document.querySelectorAll('form[data-lead-v2]').forEach(initForm);
  document.addEventListener('nzmo:lead-init',e=>{if(e.target.matches('form[data-lead-v2]'))initForm(e.target);});
  const root=document.querySelector('[data-lead-next]');if(!root)return;
  let draft=read() || {mode:'preview',payload:{}};
  const form=root.querySelector('[data-lead-details]'), output=form.querySelector('[data-details-status]');
  const contactSection=form.querySelector('#lead-contact-edit'), consent=form.elements.namedItem('agree');
  const accepted=draft.mode==='accepted' && draft.receipt && typeof draft.receipt.id==='string' && typeof draft.receipt.token==='string';
  form.elements.namedItem('contact').required=!!accepted;
  for(const name of ['name','contact','contact_method','message','city','deadline','product','quantity','contact_time'])if(typeof draft.payload[name]==='string' && form.elements.namedItem(name))form.elements.namedItem(name).value=draft.payload[name];
  if(!draft.payload.topicCleared && !value(form,'product') && /^\/(potolki|steny-i-kolonny|fasady|ograzhdeniya|chistye-pomeshcheniya|mebel|dveri|maf|osveshchenie|izdeliya-iz-metalla-po-chertezham)\//.test(draft.payload.page||''))form.elements.namedItem('product').value=(draft.payload.pageTitle||'').slice(0,240);
  if(!value(form,'message') && draft.payload.config)form.elements.namedItem('message').value=draft.payload.config.slice(0,5000);
  consent.checked=!!draft.payload.agree;consent.required=!!accepted;
  if(consent.checked)form.querySelector('[data-details-consent]').hidden=true;
  setupContact(form);
  if(!draft.payload.contact){contactSection.open=true;root.querySelector('.lead-next__card-head p').textContent='Заполните только то, что известно. В этой версии сайта можно подготовить и скачать текст запроса.';}
  function summary(){
    const contact=value(form,'contact');root.querySelector('[data-receipt-summary]').hidden=!contact;
    root.querySelector('[data-receipt-contact]').textContent=contact;
    root.querySelector('[data-receipt-method]').textContent=methods[value(form,'contact_method')] || 'Способ ответа — на усмотрение менеджера';
  }
  summary();
  root.querySelector('[href="#lead-contact-edit"]').addEventListener('click',e=>{e.preventDefault();const panel=form.closest('[data-details-panel]');if(panel)panel.open=true;contactSection.open=true;form.elements.namedItem('contact').focus();});
  if(accepted){
    root.classList.add('is-confirmed');root.querySelector('[data-receipt-title]').textContent='Спасибо, заявку получили';
    root.querySelector('[data-receipt-status]').textContent='Заявка принята';
    root.querySelector('[data-receipt-description]').textContent='Свяжемся с вами в течение 30 минут'+(draft.payload.contact_method?'. Выбранный способ: '+methods[draft.payload.contact_method].toLowerCase()+'.':'.');
    root.querySelector('[data-receipt-notice]').hidden=true;
    if(transport() && typeof transport().append==='function'){
      form.querySelector('[data-details-submit]').textContent='Дополнить заявку';
      form.querySelector('[data-details-hint]').textContent='Дополнение прикрепим к вашей заявке. Повторно отправлять контакт не нужно.';
    }else form.querySelector('[data-details-hint]').textContent='Заявка принята, но отправка дополнений сейчас недоступна. Сохраните текст запроса или свяжитесь с нами напрямую.';
  }else if(draft.payload.contact){root.querySelector('[data-receipt-status]').textContent='Предпросмотр · заявка не отправлена';}
  let requestId=uuid(), busy=false;
  const attachments=setupFiles(form,()=>{requestId=uuid();});
  const restoreFiles=(draft.fileKey?fileStore('get',draft.fileKey).then(files=>attachments.set(files)).catch(()=>status(output,'Не удалось восстановить вложения. Прикрепите файлы заново.',true)):Promise.resolve());
  attachments.lock(true);restoreFiles.finally(()=>attachments.lock(false));
  form.addEventListener('input',()=>{requestId=uuid();});
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy || !validate(form,!!accepted))return;
    const data=payload(form,draft.payload), button=form.querySelector('[data-details-submit]');
    busy=true;button.disabled=true;
    await restoreFiles;attachments.lock(true);const files=attachments.get();
    try {
      if(accepted && transport() && typeof transport().append==='function'){
        const receipt=await transport().append(draft.receipt,data,files,{requestId});
        if(!receipt || receipt.id!==draft.receipt.id || receipt.accepted!==true)throw new Error('receipt');
        attachments.set([]);if(draft.fileKey)await fileStore('delete',draft.fileKey).catch(()=>{});delete draft.fileKey;status(output,'Детали добавлены к вашей заявке. Спасибо — это поможет подготовить расчёт.');event('details_accepted',data.kind);
      }else {
        if(files.length){draft.fileKey=draft.fileKey||uuid();await fileStore('put',draft.fileKey,files);}
        else if(draft.fileKey){await fileStore('delete',draft.fileKey);delete draft.fileKey;}
        status(output,'Детали и вложения сохранены в этом браузере на 2 часа, но не отправлены. Вы можете скачать текст запроса.');
      }
      draft={...draft,payload:data};const saved=save(draft);
      if(!saved)status(output,accepted?'Дополнение обработано, но браузер не сохранил его в этой вкладке.':'Браузер не сохранил черновик. Скачайте текст запроса до закрытия страницы.',true);
      summary();
    }catch(_){status(output,'Не удалось передать дополнение. Текст и файлы остались здесь. Попробуйте ещё раз.',true);}
    finally{attachments.lock(false);busy=false;button.disabled=false;}
  });
  form.querySelector('[data-download-brief]').addEventListener('click',()=>{
    const data=payload(form,draft.payload), labels={name:'Имя',contact:'Контакт',contact_method:'Способ связи',contact_time:'Удобное время',product:'Продукция',city:'Город',quantity:'Объём',deadline:'Срок',message:'Задача',config:'Параметры расчёта'};
    const lines=['Запрос в НЗМО',accepted?'Дополнительные сведения к заявке':'Черновик — не отправлен в НЗМО',''];
    for(const [key,label]of Object.entries(labels))if(data[key])lines.push(label+': '+(key==='contact_method'?methods[data[key]]||data[key]:data[key]));
    const files=attachments.get();if(files.length)lines.push('','Файлы (не вложены в этот текст):',...files.map(f=>f.name));
    const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'})), a=document.createElement('a');a.href=url;a.download='zapros-nzmo.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const page=draft.payload.page||'';
  const resources=root.querySelector('[data-lead-resources]');
  let chosen=null;
  if(page.startsWith('/chistye-pomeshcheniya/'))chosen=[['/stati/chem-otdelyvayut-operatsionnuyu/','Подготовка проекта','Отделка операционной','Вопросы, которые стоит решить до закупки.'],['/chistye-pomeshcheniya/','Комплектация','Изделия для чистых помещений','Панели, потолки и другие элементы системы.']];
  else if(page && !page.startsWith('/potolki/') && page!=='/' && !page.startsWith('/servis/') && !page.startsWith('/kontakty/') && !page.startsWith('/stati/'))chosen=[['/stati/','Журнал НЗМО','Разобраться перед заказом','Материалы о продукции, проектировании и выборе комплектующих.'],['/servis/dostavka-i-oplata/','Поставка','Доставка и упаковка','Как подготовить получение изделий на объекте.']];
  if(chosen)chosen.forEach(([href,tag,title,text],i)=>{const a=resources.children[i];a.href=href;a.querySelector('span').textContent=tag;a.querySelector('h3').textContent=title;a.querySelector('p').textContent=text;});
  root.querySelector('[data-details-fallback]')?.setAttribute('hidden', '');
  form.hidden = false;
  form.inert = false;
  form.querySelector('[data-details-submit]').disabled = false;
})();
