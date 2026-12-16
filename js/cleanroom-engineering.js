(() => {
const scope = document.querySelector('.engineering-page');
const sheets = [
  ['ГМЛ · независимое крепление', 'gml-nezavisimye', 'Проверьте сечение каркаса и крепление панели. Отметьте участки, где нужен доступ к коммуникациям после монтажа.'],
  ['ГМЛ · зависимое крепление', 'gml-zavisimye', 'Сверьте порядок сборки соседних панелей и положение завершающего элемента у проёма или угла.'],
  ['ГМЛ · кляймерное крепление', 'gml-klyaymer', 'Сопоставьте положение кляймера, профиля и кромки панели с выбранной системой крепления.'],
  ['Сэндвич-панели · соединение', 'sendvich-styk', 'Зафиксируйте толщину перегородки и исполнение стыка. Ось стыка согласуйте с проёмами и встраиваемыми изделиями.'],
  ['Сэндвич-панели · цоколь', 'sendvich-tsokol', 'Увяжите опорный профиль перегородки с основанием и проектной отметкой чистого пола.'],
  ['Clip-in · крепление типа Т', 'clip-in-t', 'Сверьте расположение подвесов, несущих элементов и кассет по листу исполнения Т. Проверьте пересечения с оборудованием над потолком.'],
  ['Clip-in · крепление типа Д', 'clip-in-d', 'Согласуйте выбранный тип крепления, отметку потолка и места врезки оборудования по раскладке.'],
  ['Примыкание стены к полу', 'pol', 'Согласуйте состав пола, способ завода покрытия, профиль примыкания и последовательность работ со смежным подрядчиком.', 32],
  ['Примыкание потолка к стене', 'potolok-stena', 'Уточните высотную отметку, периферийный элемент и примыкание потолка к готовой поверхности стены.', 33],
  ['Проход воздуховода через стену', 'prohod', 'Сверьте габарит и отметку воздуховода с ОВ. Увяжите отверстие, обрамление и герметизацию с раскладкой панели.', 34]
];
const picker = scope.querySelector('#drawing');
const groups = [
  ['Стеновые панели ГМЛ', [0, 1, 2]],
  ['Сэндвич-панели', [3, 4]],
  ['Кассетный потолок Clip-in', [5, 6]],
  ['Примыкания и проходки', [7, 8, 9]]
];
const sizes = ['2,1', '2,3', '4,3', '12,6', '9,1', '5,0', '5,2', '0,2', '0,2', '0,2'];
const sheetList = scope.querySelector('#sheet-list');
for (const [groupName, indices] of groups) {
  const group = document.createElement('optgroup');
  group.label = groupName;
  picker.append(group);
  const title = document.createElement('h3');
  title.textContent = groupName;
  sheetList.append(title);
  for (const i of indices) {
    const [name, key] = sheets[i];
    group.append(new Option(name, key));
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name.split(' · ').pop();
    button.dataset.sheet = key;
    button.addEventListener('click', () => {
      picker.value = key;
      showDrawing();
    });
    sheetList.append(button);
  }
}


// Все подписи делят одну ячейку сетки. Высоту задаёт самый длинный вариант
// на текущей ширине экрана, даже если выбран более короткий текст.
function reserveText(selector, texts) {
  const target = scope.querySelector(selector);
  target.classList.add('stacked-text');
  const items = texts.map(text => {
    const span = document.createElement('span');
    span.textContent = text;
    target.append(span);
    return span;
  });
  return active => items.forEach((item, i) => item.setAttribute('aria-hidden', String(i !== active)));
}
const updateLabels = [
  reserveText('#node-title', sheets.map(s => s[0])),
  reserveText('#node-copy', sheets.map(s => s[2])),
  reserveText('#origin', sheets.map(s => s[3] ? 'Каталог НЗМО «Чистые помещения», 2026 · страница PDF ' + s[3] : 'НЗМО · лист из раздела монтажных схем')),
  reserveText('#file-meta', sheets.map((s, i) => {
    const pages = i === 3 ? '2 страницы' : i === 4 || s[3] ? '1 страница' : '6 страниц';
    return 'PDF · ' + pages + ' · ' + sizes[i] + ' МБ';
  }))
];

const preview = scope.querySelector('#large');
const pager = scope.querySelector('.drawing-pager');
let drawingIndex = 0;
function selectImage(index) {
  const count = preview.childElementCount;
  drawingIndex = (index + count) % count;
  Array.from(preview.children).forEach((item, i) => item.classList.toggle('selected', i === drawingIndex));
  pager.hidden = count < 2;
  pager.querySelector('span').textContent = (drawingIndex + 1) + ' из ' + count;
}
pager.querySelector('[data-back]').addEventListener('click', () => selectImage(drawingIndex - 1));
pager.querySelector('[data-forward]').addEventListener('click', () => selectImage(drawingIndex + 1));

function showDrawing() {
  const index = picker.selectedIndex;
  const key = sheets[index][1];
  updateLabels.forEach(update => update(index));
  for (const button of sheetList.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.sheet === key));
  }
  scope.querySelector('.assembly-link').setAttribute('aria-hidden', String(index !== 0));
  const template = document.getElementById('diagrams-' + key);
  const diagrams = template.content.cloneNode(true);
  const images = Array.from(diagrams.querySelectorAll('img'));
  images[0].id = 'thumb';
  preview.style.setProperty('--drawing-columns', images.map(image =>
    'minmax(0,' + (Number(image.getAttribute('width')) / Number(image.getAttribute('height'))) + 'fr)'
  ).join(' '));
  preview.replaceChildren(...images.map((image, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', 'Увеличить чертёж. ' + image.alt);
    const label = document.createElement('span');
    label.append(scope.querySelector('.enlarge svg').cloneNode(true), image.alt);
    image.setAttribute('aria-hidden', 'true'); // Button and caption already name the drawing.
    button.append(image, label);
    button.addEventListener('click', () => openPreview(images, i));
    return button;
  }));
  selectImage(0);
  scope.querySelector('#pdf').href = template.dataset.pdf + (/^(gml-|clip-in-)/.test(key) ? '#page=2' : '');
}
picker.addEventListener('change', showDrawing);
showDrawing();

const discipline = scope.querySelector('#discipline');
const switches = scope.querySelector('.discipline-switch');
for (const option of discipline.options) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = option.textContent.split(' · ').pop();
  button.title = option.textContent;
  button.setAttribute('aria-controls', option.value);
  button.addEventListener('click', () => {
    discipline.value = option.value;
    showDiscipline();
  });
  switches.append(button);
}
function showDiscipline() {
  for (const button of switches.children) {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-controls') === discipline.value));
  }
  for (const panel of scope.querySelectorAll('.system-copy')) {
    const inactive = panel.id !== discipline.value;
    panel.inert = inactive;
    panel.setAttribute('aria-hidden', String(inactive));
  }
  for (const figure of scope.querySelectorAll('[data-system]')) {
    figure.setAttribute('aria-hidden', String(figure.dataset.system !== discipline.value));
  }
}
discipline.addEventListener('change', showDiscipline);
showDiscipline();

const viewer = scope.querySelector('#engineering-preview');
const enlarged = viewer.querySelector('#preview-image');
const plan = scope.querySelector('.inspect-plan img');
let slides = [];
let current = 0;
const zoom = viewer.querySelector('[data-zoom]');
function setZoom(active) {
  const frame = enlarged.parentElement;
  frame.classList.toggle('is-zoomed', active);
  zoom.setAttribute('aria-pressed', String(active));
  zoom.textContent = active ? 'Уместить целиком' : 'Увеличить';
  frame.scrollTo(0, 0);
}
zoom.addEventListener('click', () => setZoom(zoom.getAttribute('aria-pressed') !== 'true'));
function showSlide(index) {
  current = (index + slides.length) % slides.length;
  const image = slides[current];
  viewer.querySelector('#preview-title').textContent = image === plan ? 'Пример разметки плана' : image.alt;
  enlarged.src = image.src;
  enlarged.alt = image.alt;
  setZoom(false);
  viewer.querySelector('#preview-count').textContent = (current + 1) + ' из ' + slides.length;
}
function openPreview(images, index) {
  slides = images;
  viewer.querySelector('.preview-pager').hidden = images.length === 1;
  showSlide(index);
  viewer.showModal();
}
viewer.querySelector('[data-prev]').addEventListener('click', () => showSlide(current - 1));
viewer.querySelector('[data-next]').addEventListener('click', () => showSlide(current + 1));
viewer.addEventListener('keydown', e => {
  if (slides.length < 2 || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  showSlide(current + (e.key === 'ArrowLeft' ? -1 : 1));
});
for (const opener of scope.querySelectorAll('[data-preview-plan]')) {
  opener.addEventListener('click', () => {
    scope.querySelector('.enlarge').focus({preventScroll:true});
    openPreview([plan], 0);
  });
}

const header = document.querySelector('.header');
const contents = scope.querySelector('.contents');
const links = Array.from(contents.querySelectorAll('a'));
const sections = links.map(link => document.querySelector(link.hash));
let pending = false;
function markSection() {
  pending = false;
  const threshold = Math.max(contents.getBoundingClientRect().bottom, header.offsetHeight) + 30;
  let active = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= threshold) active = index;
  });
  links.forEach((link, index) => {
    if (index === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function scheduleUpdate() {
  if (!pending) requestAnimationFrame(markSection);
  pending = true;
}
window.addEventListener('scroll', scheduleUpdate, {passive:true});
window.addEventListener('resize', scheduleUpdate);
markSection();

for (const opener of scope.querySelectorAll('[data-open]')) {
  opener.addEventListener('click', () => {
    const dialog = document.getElementById(opener.dataset.open);
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}
for (const dialog of scope.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    const bounds = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom)) dialog.close();
  });
}
})();
