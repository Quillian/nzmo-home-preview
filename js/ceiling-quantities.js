// Both columns come from the same product calculator. Per-m² values include lot rounding.
window.nzmoQuantities = function (box, area, rows, kg) {
  // The calculator hub uses the same order totals as the table, before formatting.
  if (box.closest('.calc-hub')) box.nzmoBill = { area, totals: rows.map(row => row[2]), kg };
  const target = box.querySelector('[data-quantities]');
  const format = new Intl.NumberFormat('ru-RU', {maximumFractionDigits:3});
  const per = n => n && n / area < 0.001 ? '<0,001' : format.format(n / area);
  const body = target.querySelector('tbody');
  const result = [];
  body.replaceChildren();
  const reserve = box.querySelector('[name=z]').value;
  target.querySelector('[data-reserve]').textContent = reserve + ' %';
  for (const [label, base, total] of rows) {
    if (!base && !total) continue;
    const tr = body.insertRow();
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = label;
    tr.append(name);
    const counts = [per(base), format.format(base), format.format(total)];
    for (const val of counts) tr.insertCell().textContent = val;
    result.push(label + ' — ' + counts.join(' / '));
  }
  target.dataset.summary = ['Шт. на м² / без запаса / с запасом ' + reserve + ' %', ...result].join('\n');
};
