(() => {
  const page = document.querySelector('.reviews-page');
  const controls = page.querySelector('.rv-chips');
  const buttons = controls.querySelectorAll('button[data-filter]');
  const cards = page.querySelectorAll('.rev[data-source]');
  const count = page.querySelector('.rv-count');
  const plural = new Intl.PluralRules('ru');
  const labels = { one: 'отзыв', few: 'отзыва', many: 'отзывов' };

  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const option of buttons) {
        option.setAttribute('aria-pressed', String(option === button));
      }
      let visible = 0;
      for (const card of cards) {
        card.hidden = button.dataset.filter !== 'Все' && card.dataset.source !== button.dataset.filter;
        if (!card.hidden) visible++;
      }
      count.textContent = visible + ' ' + labels[plural.select(visible)];
    });
  }

  const writeReview = page.querySelector('.rv-write');
  document.addEventListener('click', event => {
    if (!writeReview.contains(event.target) || event.target.closest('.rv-platforms a')) {
      writeReview.open = false;
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && writeReview.open) {
      writeReview.open = false;
      writeReview.querySelector('summary').focus();
    }
  });

  controls.hidden = false;
})();
