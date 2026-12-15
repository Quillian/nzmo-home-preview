(() => {
  // Planck radiators, CIE 1931 2° observer, fixed 4500 K studio white, sRGB.
  const colors = {
    2700: [255, 199, 123],
    3000: [255, 212, 150],
    4000: [255, 243, 225],
    5000: [231, 240, 255],
    5700: [207, 224, 255],
    6000: [199, 219, 255],
    6500: [188, 212, 255]
  };
  const rgb = k => colors[k];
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
  const output = demo.querySelector("output");
  const tone = demo.querySelector("[data-tone]");
  const marks = [...demo.querySelectorAll("[data-cct]")];
  function illuminate(button) {
    const k = button.dataset.cct;
    demo.style.setProperty("--tone", button.style.getPropertyValue("--swatch"));
    output.value = k + " К";
    tone.textContent = button.dataset.name;
    marks.forEach(b => b.setAttribute("aria-pressed", String(button === b)));
  }
  marks.forEach(button => {
    button.style.setProperty("--swatch", "rgb(" + rgb(button.dataset.cct).join(",") + ")");
    button.addEventListener("click", () => illuminate(button));
  });
  illuminate(marks.find(b => b.getAttribute("aria-pressed") === "true"));
})();
