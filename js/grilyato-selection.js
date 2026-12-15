document.addEventListener("DOMContentLoaded", () => {
  const category = "/potolki/grilyato/";
  const pageSize = document.querySelector("[data-size-page]")?.dataset.sizePage;
  const sizes = ["50", "75", "100"];
  const dialogs = [...document.querySelectorAll("dialog[id^='kd-grilyato-']")];
  const base = new URL(location.href);
  for (const key of ["finish", "cell", "shade", "custom", "area", "view", "tab", "previewCell", "previewShade"]) base.searchParams.delete(key);
  base.hash = "";
  let active = null;
  let restoring = false;
  const chips = d => [...d.querySelectorAll(".kd__chips [data-v]")];
  const cellKey = b => b.textContent.trim().split(/\s*×\s*/).join("x");
  const compact = key => /^(\d+)x\1$/.test(key) ? key.split("x")[0] : key;
  const shadeButtons = d => [...d.querySelectorAll(".kd__sw [data-c]")];
  const getDialog = finish => dialogs.find(d => d.id === "kd-grilyato-" + finish);

  function selection(d) {
    const selected = d.querySelector('.kd__chips [aria-pressed="true"]');
    const custom = selected?.hasAttribute("data-vo");
    const cell = custom ? "other" : selected ? compact(cellKey(selected)) : d.dataset.fixedCell || "";
    const sw = d.querySelector('.kd__sw [aria-pressed="true"]');
    const shade = sw?.dataset.c || sw?.dataset.clLabel?.match(/^RAL (\d{4})/)?.[1];
    const url = new URL(sizes.includes(cell) ? category + "yacheyka-" + cell + "/" : category, location.origin);
    url.searchParams.set("finish", d.id.slice("kd-grilyato-".length));
    if (cell && !sizes.includes(cell)) url.searchParams.set("cell", cell);
    if (custom) url.searchParams.set("custom", d.querySelector("[data-other=v]").value.trim());
    if (shade && shade !== d.dataset.c) url.searchParams.set("shade", shade);
    if (d.dataset.shareArea !== undefined) url.searchParams.set("area", d.dataset.shareArea);
    if (d.dataset.shareView && d.dataset.shareView !== d.dataset.ws.split(",")[0]) url.searchParams.set("view", d.dataset.shareView);
    if (d.dataset.shareTab && d.dataset.shareTab !== "ch") url.searchParams.set("tab", d.dataset.shareTab);
    const preview = d._previewSelection();
    const baseCell = chips(d).find(b => b.dataset.v === preview.variant);
    if (custom && baseCell && baseCell !== chips(d)[0]) url.searchParams.set("previewCell", compact(cellKey(baseCell)));
    if (/^\d{4}$/.test(shade) && preview.shade !== d.dataset.c) url.searchParams.set("previewShade", preview.shade);
    return {url, cell};
  }

  function syncLink(d) {
    if (restoring || active !== d || !d.open) return;
    const {url, cell} = selection(d);
    d.toggleAttribute("data-custom-cell", cell === "other");
    const ral = url.searchParams.get("shade");
    const customShade = /^\d{4}$/.test(ral || "");
    const badge = d.querySelector(".kd__tag[data-stock-program]");
    if (badge) {
      const shade = d.querySelector('.kd__sw [aria-pressed="true"]')?.dataset.c;
      const stocked = sizes.includes(cell) && ["ral9003", "ral9005", "ral9006"].includes(shade);
      badge.textContent = stocked ? "На складе" : "Под заказ";
      badge.classList.toggle("is-stock", stocked);
    }
    const note = d.querySelector(".gs-selection-note");
    note.hidden = cell !== "other" && !customShade;
    if (!note.hidden) note.textContent = cell === "other" ? "Нестандартная ячейка. Геометрию, расход и цену рассчитаем по вашему размеру." : "Оттенок RAL под заказ. На изображении показана форма изделия. Цену покрытия уточним при расчёте.";
    const here = new URL(base);
    for (const [key, value] of url.searchParams) here.searchParams.set(key, value);
    if (cell && cell !== pageSize) here.searchParams.set("cell", cell);
    if (here.href !== location.href) history.replaceState(history.state, "", here);

  }

  function openSelection(finish, cell, shade, custom, area, view, tab, previewCell, previewShade) {
    const d = getDialog(finish);
    const chip = d && chips(d).find(b => compact(cellKey(b)) === cell);
    const customChip = d?.querySelector("[data-vo]");
    const sw = d && shadeButtons(d).find(b => b.dataset.c === shade);
    const ral = d?.querySelector("[data-co]");
    const customRal = !sw && /^\d{4}$/.test(shade || "") && ral && window.nzRal;
    if (!d || (custom !== null && custom !== undefined && cell !== "other") || (cell && !(chip || cell === d.dataset.fixedCell || (cell === "other" && customChip))) || (shade && !sw && !customRal)) return false;
    restoring = true;
    if (active && active !== d && active.open) active.close();
    active = d;
    delete d.dataset.shareArea;
    d._open();
    if (cell === "other") chips(d).find(b => compact(cellKey(b)) === previewCell)?.click();
    (chip || (cell === "other" && customChip) || chips(d)[0])?.click();
    if (cell === "other") d.querySelector("[data-other=v]").value = custom || "";
    (sw || (customRal && shadeButtons(d).find(b => b.dataset.c === previewShade)) || shadeButtons(d)[0])?.click();
    let valid = true;
    if (customRal) {
      const box = d.querySelector("[data-ralp]");
      if (box.hidden) ral.click();
      const search = box.querySelector("input");
      search.value = shade;
      search.dispatchEvent(new Event("input"));
      const color = [...box.querySelectorAll("[data-r]")].find(b => b.dataset.r === shade);
      if (color) color.click(); else { valid = false; d.close(); active = null; }
    }
    const input = d.querySelector("[data-area]");
    if (input && area != null) {
      input.value = area;
      if (input.validity.valid) input.dispatchEvent(new Event("input", {bubbles:true}));
      else input.value = input.defaultValue;
    }
    d._restoreDisplay(view, tab);
    restoring = false;
    syncLink(d);
    return valid;
  }

  function restore() {
    document.querySelector(".gs-alert")?.remove();
    const url = new URL(location.href);
    // Ссылки на прежнюю комплектацию ведут к отдельному выбору светильников.
    if (url.searchParams.get("finish") === "light" || url.hash === "#kd-grilyato-light" || url.searchParams.get("product") === "grilyato-light") {
      if (active?.open) active.close();
      active = null;
      const target = new URL(base);
      target.searchParams.delete("product");
      target.hash = "compatible-lighting";
      history.replaceState(null, "", target);
      document.getElementById("compatible-lighting")?.scrollIntoView({block: "center"});
      return;
    }
    if (url.searchParams.has("product")) { active = null; return; }
    const legacy = url.hash.startsWith("#kd-grilyato-");
    const finish = url.searchParams.get("finish") || (legacy && url.hash.slice("#kd-grilyato-".length));
    if (!finish && !["cell","shade","custom"].some(k => url.searchParams.has(k))) {
      if (active?.open) active.close();
      active = null;
      return;
    }
    if (finish && openSelection(finish, url.searchParams.get("cell") || pageSize, url.searchParams.get("shade"), url.searchParams.get("custom"), url.searchParams.get("area"), url.searchParams.get("view"), url.searchParams.get("tab"), url.searchParams.get("previewCell"), url.searchParams.get("previewShade"))) return;
    if (active?.open) active.close();
    active = null;
    const note = document.createElement("p");
    note.className = "gs-alert";
    note.setAttribute("role", "status");
    note.textContent = "Такого сочетания размера и отделки нет в каталоге. Выберите одно из доступных исполнений.";
    const anchor = document.querySelector(".gs-variants, #tipy .k3");
    anchor.before(note);
    note.scrollIntoView({block:"center"});
  }

  for (const d of dialogs) {
    const note = document.createElement("p");
    note.className = "gs-selection-note";
    note.hidden = true;
    d.querySelector(".kd__cta").before(note);
    const observer = new MutationObserver(() => syncLink(d));
    observer.observe(d, {attributes:true, attributeFilter:["data-share-view", "data-share-tab"]});
    for (const b of d.querySelectorAll(".kd__chips button,.kd__sw button")) observer.observe(b,{attributes:true,attributeFilter:["aria-pressed","data-cl-label"]});
    d.addEventListener("input", e => {
      if (e.target.matches("[data-area]")) d.dataset.shareArea = e.target.validity.valid ? e.target.value : "";
      syncLink(d);
    });
    d.addEventListener("close", () => {
      if (active !== d || d.open) return;
      active = null;
      if (history.state?.grilyatoDialog) history.back();
      else history.replaceState(history.state, "", base);
    });
  }

  document.addEventListener("click", e => {
    const a = e.target.closest("[data-gs-finish], [data-kd^='kd-grilyato-']");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    history.pushState({grilyatoDialog:true}, "", location.href);
    openSelection(a.dataset.gsFinish || a.dataset.kd.slice("kd-grilyato-".length), a.dataset.gsCell || pageSize);
  }, true);
  window.addEventListener("popstate", restore);
  restore();

  if (!pageSize) return;
  const form = document.querySelector("#cta form[data-lead]");
  const echo = form?.querySelector("[data-config-echo]");
  if (echo && form.elements.config.value) {
    echo.textContent = "Считаем: " + form.elements.config.value + ".";
    echo.hidden = false;
  }
});
