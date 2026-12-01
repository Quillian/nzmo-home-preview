(() => {
  const page = document.querySelector('.reviews-page');
  const grid = page.querySelector('.revs');
  const controls = page.querySelector('.rv-chips');
  const buttons = controls.querySelectorAll('button[data-filter]');
  let selected = 'Все';
  const plural = new Intl.PluralRules('ru');
  const labels = {one:'отзыв', few:'отзыва', many:'отзывов'};
  function filter() {
    let count = 0;
    for (const card of grid.children) {
      card.hidden = selected !== 'Все' && card.dataset.source !== selected;
      if (!card.hidden) count++;
    }
    for (const option of buttons) option.setAttribute('aria-pressed', String(option.dataset.filter === selected));
    page.querySelector('.rv-count').textContent = count + ' ' + labels[plural.select(count)];
  }
  for (const button of buttons) button.addEventListener('click', () => { selected = button.dataset.filter; filter(); });
  controls.hidden = false;

  const onsite = grid.querySelector('[data-source="Сайт НЗМО"]');
  let acceptsReviews = false;
  async function loadPublished() {
    const response = await fetch('/api/reviews', {cache:'no-store', signal:AbortSignal.timeout(4500)});
    if (!response.ok) return;
    const {reviews} = await response.json();
    if (!Array.isArray(reviews)) return;
    acceptsReviews = true;
    const batch = document.createDocumentFragment();
    for (const review of reviews) {
      const card = onsite.cloneNode(true);
      card.hidden = false;
      card.querySelector('.rev__av').textContent = [...review.author][0];
      card.querySelector('b').textContent = review.author;
      card.querySelector('.stars')?.remove();
      card.querySelector('blockquote').textContent = review.body;
      card.querySelector('.rev__foot a')?.remove();
      const time = card.querySelector('time');
      time.dateTime = review.created;
      time.textContent = new Date(review.created).toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'});
      batch.append(card);
    }
    grid.prepend(batch);
    filter();
  }
  const ready = page.dataset.reviewMode === 'preview' ? Promise.resolve() : loadPublished().catch(() => {});

  const dialog = page.querySelector('.rv-dialog');
  const form = dialog.querySelector('form');
  const submit = form.querySelector('[type=submit]');
  const success = dialog.querySelector('.rv-success');
  const error = form.querySelector('.rv-error');
  let submissionId;
  function setAvailability() {
    const offline = !acceptsReviews;
    dialog.querySelector('.rv-offline').hidden = !offline;
    form.querySelector('.rv-intro').hidden = offline;
    for (const control of form.elements) control.disabled = offline;
  }
  setAvailability();
  ready.then(setAvailability);
  page.querySelector('[data-open-review]').addEventListener('click', () => {
    if (!success.hidden) { success.hidden = true; form.hidden = false; }
    dialog.showModal();
  });
  for (const close of dialog.querySelectorAll('.rv-close,[data-finish-review]')) close.addEventListener('click', () => dialog.close());
  form.addEventListener('input', () => { submissionId = null; error.hidden = true; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const values = new FormData(form);
    const author = values.get('author').trim();
    const body = values.get('body').trim();
    if (!author || !body) {
      error.textContent = 'Укажите имя и текст отзыва.'; error.hidden = false; return;
    }
    submissionId ||= crypto.randomUUID();
    submit.disabled = true;
    form.setAttribute('aria-busy','true');
    error.hidden = true;
    try {
      const response = await fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id:submissionId,author,body,consent:values.has('consent'),website:values.get('website')})});
      if (!response.ok || !(await response.json()).received) throw new Error(String(response.status));
      form.reset();
      submissionId = null;
      form.hidden = true;
      success.hidden = false;
      success.querySelector('button').focus();
    } catch (issue) {
      error.textContent = issue.message === '429' ? 'Слишком много попыток. Попробуйте позже.' : 'Не удалось отправить отзыв. Текст сохранён в форме, попробуйте ещё раз.';
      error.hidden = false;
    } finally { submit.disabled = false; form.removeAttribute('aria-busy'); }
  });
})();