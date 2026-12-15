(() => {
  // Planck spectrum integrated against CIE 1931 2° CMFs, sampled every 100 K.
  // Normalize to a fixed 4500 K studio white and encode as sRGB for display.
  const samples = [[255,199,123],[255,203,132],[255,208,141],[255,212,150],[255,215,159],[255,219,167],[255,223,175],[255,226,183],[255,229,190],[255,232,198],[255,235,205],[255,238,212],[255,241,218],[255,243,225],[255,246,231],[255,248,237],[255,251,243],[255,253,249],[255,255,255],[250,252,255],[244,248,255],[240,245,255],[235,243,255],[231,240,255],[227,237,255],[223,235,255],[220,232,255],[216,230,255],[213,228,255],[210,226,255],[207,224,255],[204,222,255],[202,221,255],[199,219,255],[197,217,255],[195,216,255],[193,214,255],[190,213,255],[188,212,255]];
  function rgb(kelvin) {
    const pos = (Number(kelvin) - 2700) / 100;
    const left = Math.floor(pos);
    const next = samples[left + 1] || samples[left];
    return samples[left].map((v, i) => v + (next[i] - v) * (pos - left));
  }
  // Apply a highlight curve to the diffuser and halo, keeping the dark housing neutral.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML = '<defs><filter id="cct-glow" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feComponentTransfer><feFuncR type="table"/><feFuncG type="table"/><feFuncB type="table"/></feComponentTransfer></filter></defs>';
  document.body.append(svg);
  const channels = svg.querySelector("feComponentTransfer").children;
  window.nzmoLightPicker = (dlg, onChange) => {
    const field = dlg.querySelector("[data-light-temperature]");
    const options = [...field.querySelectorAll("input")];
    const chip = dlg.querySelector(".light-kelvin");
    const availability = dlg.querySelector("[data-k-stock]");
    const tag = dlg.querySelector(".kd__tag");
    function paint(input) {
      const value = input.value;
      chip.dataset.kelvin = value;
      chip.lastChild.textContent = value + " К";
      const color = rgb(value);
      chip.style.setProperty("--tone", "rgb(" + color.join(",") + ")");
      color.forEach((c, i) => {
        const tint = c / 255;
        channels[i].setAttribute("tableValues", [0, .25, .5, .75 * (.67 + .33 * tint), tint].join(" "));
      });
      dlg.querySelectorAll("[data-cct-value]").forEach(cell => { cell.textContent = value + " К"; });
      const office = field.querySelector("[data-office-option]");
      if (office) office.textContent = value === "5000" ? "5000 К — стандарт" : value + " К — под заказ";
      if (availability) {
        const stock = value === "5000";
        dlg.querySelector("[data-selected-k]").textContent = value + " К";
        availability.textContent = stock ? "Стандарт" : "Под заказ";
        tag.textContent = stock ? "В наличии" : "Под заказ";
        tag.classList.toggle("is-stock", stock);
      }
    }
    field.addEventListener("change", event => {
      paint(event.target);
      onChange();
    });
    return {
      get value() { return field.querySelector(":checked").value; },
      restore(k) {
        const selected = options.find(i => i.value === k) || options.find(i => i.defaultChecked);
        selected.checked = true;
        paint(selected);
      }
    };
  };
  const demo = document.querySelector("[data-light-demo]");
  if (!demo) return;
  const slider = demo.querySelector("input");
  const output = demo.querySelector("output");
  const tone = demo.querySelector("[data-tone]");
  const marks = [...demo.querySelectorAll("[data-cct]")];
  function illuminate() {
    const k = Number(slider.value);
    demo.style.setProperty("--tone", "rgb(" + rgb(k).join(",") + ")");
    output.value = k + " К";
    tone.textContent = k < 3500 ? "Тёплый белый" : k < 4700 ? "Нейтральный белый" : k < 5500 ? "Дневной белый" : "Холодный белый";
    slider.setAttribute("aria-valuetext", k + " К, " + tone.textContent);
    marks.forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.cct) === k));
  }
  slider.addEventListener("input", illuminate);
  marks.forEach(b => b.addEventListener("click", () => {
    slider.value = b.dataset.cct;
    illuminate();
  }));
  illuminate();
})();
