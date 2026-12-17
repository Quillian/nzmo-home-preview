(() => {
  const block = document.getElementById('shag-reek');
  if (!block) return;
  const slider = block.querySelector('#rail-gap');
  const button = block.querySelector('[data-enquiry-topic]');
  const topic = button.dataset.enquiryTopic;
  const width = 40; // Лицевая грань, мм. На схеме показан участок фасада шириной 800 мм.
  function update() {
    const gap = slider.valueAsNumber;
    const pitch = width + gap;
    block.querySelector('.rail-demo__slats').style.setProperty('--pitch', (pitch / 800 * 100) + '%');
    block.querySelector('[data-pitch]').textContent = pitch + ' мм';
    block.querySelector('[data-gap]').textContent = block.querySelector('output').value = gap + ' мм';
    slider.setAttribute('aria-valuetext', gap + ' мм, шаг ' + pitch + ' мм');
    button.dataset.enquiryTopic = topic + ' · рейка ' + width + ' мм, зазор ' + gap + ' мм, шаг ' + pitch + ' мм';
  }
  slider.addEventListener('input', update);
  update();
})();
