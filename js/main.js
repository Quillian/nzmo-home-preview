/* НЗМО — скрипты шаблона. Без зависимостей. Под Битрикс подключать через Asset::addJs. */
(function () {
  "use strict";

  // The head rule keeps native lazy images out of the initial viewport queue.
  // Frame sizes are reserved in CSS. With no JS, native lazy loading takes over.
  if (document.documentElement.classList.contains('defer-gallery')) {
    const near = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('nearby');
        near.unobserve(entry.target);
      }
    }, {rootMargin: '240px 0px'});
    document.querySelectorAll('[data-stage], [data-stage-strip], .dg4__ph, .maf-photo, [data-near-image]').forEach(box => near.observe(box));
    window.nzmoGalleryReady = true;
  }

  // Бургер и мега-меню
  var header = document.querySelector(".header");
  var burger = document.querySelector(".burger");
  if (burger) burger.addEventListener("click", function () {
    header.classList.toggle("is-open");
    burger.setAttribute("aria-expanded", header.classList.contains("is-open"));
  });
  const closePanels = new Map();
  function closeOthers(current) {
    closePanels.forEach((close, el) => { if (el !== current) close(); });
  }
  document.querySelectorAll(".nav > li.has-mega, .nav > li.calc-menu").forEach(function (li) {
    var btn = li.querySelector("button"), timer = null, pinned = false;
    var desk = function () { return window.innerWidth > 1279; };
    // знак на кнопке: три рейки логотипа складываются в три линии меню и обратно
    var REST = [[0,525,0,295,399,0,399,230],[332,525,332,295,731,0,731,230],[664,525,664,295,1063,0,1063,230]];
    var LINE = [[60,130,60,20,1003,20,1003,130],[60,317,60,207,1003,207,1003,317],[60,504,60,394,1003,394,1003,504]];
    var polys = li.querySelectorAll(".nav__mark polygon"), p = 0, goal = 0, raf = 0;
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function paint() {
      polys.forEach(function (pg, i) {
        var t = Math.min(1, Math.max(0, (p - i * 0.12) / 0.76));
        t = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        pg.setAttribute("points", REST[i].map(function (v, j) { return Math.round(v + (LINE[i][j] - v) * t); }).join(" "));
      });
    }
    function tick() {
      p += (goal > p ? 1 : -1) * 16 / 420;
      if ((goal - p) * (goal ? 1 : -1) <= 0) p = goal;
      paint();
      raf = p !== goal ? requestAnimationFrame(tick) : 0;
    }
    function morph(on) {
      goal = on ? 1 : 0;
      if (still) { p = goal; paint(); return; }
      if (!raf) raf = requestAnimationFrame(tick);
    }
    function set(open) {
      clearTimeout(timer);
      if (!open) pinned = false;
      else closeOthers(li);
      li.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open);
      morph(open);
    }
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      if (pinned) { set(false); return; }
      pinned = true; set(true);
    });
    closePanels.set(li, () => set(false));
    li.addEventListener("mouseenter", function () {
      clearTimeout(timer);
      if (desk() && !li.classList.contains("is-open") && matchMedia("(hover: hover)").matches)
        timer = setTimeout(() => set(true), 300);
    });
    li.addEventListener("mouseleave", function () {
      clearTimeout(timer);
      if (desk() && !pinned) timer = setTimeout(function () { set(false); }, 220);
    });
    document.addEventListener("click", function (e) { if (!li.contains(e.target)) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && li.classList.contains("is-open")) { set(false); btn.focus(); } });
  });

  if (header) {
    const contact = header.querySelector(".phone");
    const toggle = contact?.querySelector(".contact-toggle");
    if (toggle) {
      let timeout;
      const open = on => {
        clearTimeout(timeout);
        if (on) closeOthers(contact);
        contact.classList.toggle("is-open", on);
        toggle.setAttribute("aria-expanded", String(on));
      };
      closePanels.set(contact, () => open(false));
      contact.addEventListener("mouseenter", () => {
        if (matchMedia("(hover: hover)").matches) timeout = setTimeout(() => open(true), 180);
      });
      contact.addEventListener("mouseleave", () => {
        if (!contact.matches(":focus-within")) timeout = setTimeout(() => open(false), 200);
      });
      toggle.addEventListener("click", () => open(!contact.classList.contains("is-open")));
      document.addEventListener("click", e => { if (!contact.contains(e.target)) open(false); });
      document.addEventListener("keydown", e => {
        if (e.key === "Escape" && contact.classList.contains("is-open")) { open(false); toggle.focus(); }
      });
    }
    closePanels.forEach((close, panel) => {
      panel.addEventListener("focusout", e => {
        if (e.relatedTarget && !panel.contains(e.relatedTarget)) close();
      });
    });
    header.addEventListener("click", async e => {
      if (e.target.closest(".burger, [data-search-open]")) closeOthers(null);
      const request = e.target.closest(".menu-calc__request");
      if (request) {
        const section = request.closest("[data-mega]").querySelector(".mega2__nav a.is-active span");
        request.dataset.enquiryTopic = section.textContent.trim();
      }
      if (e.target.closest(".calc-menu__links a, .mega2 a, .mega2 [data-menu-question]")) {
        closeOthers(null);
        header.classList.remove("is-open");
        burger?.setAttribute("aria-expanded", "false");
      }
      const copy = e.target.closest("[data-contact-copy]");
      if (!copy) return;
      const link = copy.previousElementSibling;
      const status = copy.closest(".contact-links").querySelector(".contact-status");
      clearTimeout(status.reset);
      try {
        // Read the current visible value, including a call-tracking replacement.
        await navigator.clipboard.writeText(link.textContent.trim());
        status.textContent = link.protocol === "tel:" ? "Номер скопирован" : "Почта скопирована";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(link);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = "Скопируйте выделенный текст";
      }
      status.reset = setTimeout(() => { status.textContent = ""; }, 2200);
    });
  }

  // Формы: MVP без бэкенда — валидация и переход на /spasibo/.
  // Под Битрикс: заменить на bitrix:form.result.new / CRM-форму Битрикс24, поля name, phone + скрытые page, kind.
  // Телефон: маска +7 (XXX) XXX-XX-XX прямо при вводе. Ведущие 8 / 7 / +7 → +7, с 9 и других цифр +7 подставляется сам,
  // вставка номера в любом виде приводится к тому же формату. В значении — 10 цифр после +7.
  function phoneDigits(v) {
    var d = String(v || "").replace(/\D/g, "");
    if (d.length > 10 || (d.length && /^[78]/.test(d) && !/^\+?7\s?\(/.test(v))) d = d.replace(/^[78]/, "");
    return d.slice(0, 10);
  }
  function phoneFormat(d) {
    if (!d) return "";
    var s = "+7 (" + d.slice(0, 3);
    if (d.length > 3) s += ") " + d.slice(3, 6);
    if (d.length > 6) s += "-" + d.slice(6, 8);
    if (d.length > 8) s += "-" + d.slice(8, 10);
    return s;
  }
  document.querySelectorAll("input[name=phone]").forEach(function (el) {
    var prev = "", lead = true;   // lead — ещё не введена первая цифра: 7 или 8 в начале номера означают +7 и отбрасываются один раз
    el.addEventListener("input", function (e) {
      var raw = el.value, del = e.inputType && e.inputType.indexOf("delete") === 0, d;
      if (/^\+7 \(/.test(raw)) {
        d = raw.slice(2).replace(/\D/g, "");
        if (d.length > 10 && /^[78]/.test(d)) d = d.slice(1);                    // вставили «8 913…» после «+7 (»
        else if (lead && !del && /^[78]/.test(d) && d.length === 1) d = "";       // первой цифрой набрали 7 или 8
        d = d.slice(0, 10);
      } else d = phoneDigits(raw);
      if (del && d === phoneDigits(prev) && d.length) d = d.slice(0, -1);         // стёрли скобку или дефис — стираем цифру
      if (!del) lead = false;
      if (del && !d) lead = true;
      el.value = d ? phoneFormat(d) : (document.activeElement === el ? "+7 (" : "");
      prev = el.value;
    });
    el.addEventListener("focus", function () { if (!el.value) { el.value = "+7 ("; prev = el.value; lead = true; } });
    el.addEventListener("blur", function () { if (el.value === "+7 (") el.value = ""; });
  });
  document.querySelectorAll("form[data-lead]").forEach(function (form) {
    if (form.hasAttribute("data-lead-v2")) return; // New lead journey owns validation and receipt state.
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var phone = form.querySelector("[name=phone]");
      var digits = phoneDigits(phone.value);
      if (digits.length < 10) { phone.setCustomValidity("Введите номер полностью: +7 и 10 цифр"); phone.reportValidity(); return; }
      phone.value = phoneFormat(digits);
      phone.setCustomValidity("");
      var agree = form.querySelector("[name=agree]");   // согласие на обработку ПДн — отдельной галочкой (152-ФЗ ст. 9)
      if (agree && !agree.checked) { agree.setCustomValidity("Отметьте согласие на обработку персональных данных, пожалуйста"); agree.reportValidity(); return; }
      var q = new URLSearchParams({ k: form.dataset.lead, p: location.pathname });
      try { sessionStorage.setItem("nzmo_lead", JSON.stringify({ kind: form.dataset.lead, page: location.pathname, name: form.name.value, config: (form.querySelector("[name=config]") || {}).value || "" })); } catch (err) {}
      location.href = (form.dataset.thanksUrl || "/spasibo/") + "?" + q.toString();   // data-thanks-url — своя страница «Спасибо» у лендингов
    });
    var ph = form.querySelector("[name=phone]");
    if (ph) ph.addEventListener("input", function () { ph.setCustomValidity(""); });
    var ag = form.querySelector("[name=agree]");
    if (ag) ag.addEventListener("change", function () { ag.setCustomValidity(""); });
  });

  // Конфигуратор запроса: параметры собираются в скрытое поле config той же формы
  document.querySelectorAll("[data-config]").forEach(function (box) {
    var form = box.closest("section").querySelector("form[data-lead]"), out = box.querySelector("[data-config-out]"), base = out.textContent;
    function upd() {
      var parts = [];
      box.querySelectorAll("select,input").forEach(function (f) { if (f.value) parts.push(f.dataset.label.replace(/,.*$/, "").toLowerCase() + ": " + f.value); });
      var s = parts.join(" · ");
      if (form) form.querySelector("[name=config]").value = s;
      out.textContent = s ? "Ваш запрос: " + s + ". " + base : base;
    }
    box.addEventListener("change", upd); box.addEventListener("input", upd);
  });

  // Параметры из ссылки «Посчитать похожий объект» → скрытое поле config и строка над кнопкой
  try {
    var cfg = new URLSearchParams(location.search).get("config");
    if (cfg) document.querySelectorAll("form[data-lead]").forEach(function (f) {
      var i = f.querySelector("[name=config]"), e = f.querySelector("[data-config-echo]");
      if (i) i.value = cfg; if (e) { e.textContent = "Считаем " + cfg + "."; e.hidden = false; }
    });
  } catch (err) {}

  // Кнопка с data-cta-cfg (например, «Запросить сертификаты»): текст запроса уходит в форму заявки внизу страницы
  document.querySelectorAll("[data-cta-cfg]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      var form = document.querySelector("#cta form[data-lead]"); if (!form) return;
      e.preventDefault();
      var i = form.querySelector("[name=config]"), ec = form.querySelector("[data-config-echo]");
      var config = a.dataset.ctaCfg;
      if (i) i.value = config;
      if (ec) { ec.textContent = config ? "Запрос: " + config.toLowerCase() + "." : ""; ec.hidden = !config; }
      var c = document.getElementById("cta");
      var heading = c.querySelector("[data-cta-heading]");
      if (heading) {
        var engineer = a.dataset.ctaKind === "engineer";
        var action = engineer ? "Запросить консультацию" : "Получить расчёт";
        var submit = form.querySelector("[data-lead-submit]");
        var lead = c.querySelector("[data-cta-lead]");
        form.dataset.lead = engineer ? "engineer" : "quote";
        heading.textContent = engineer ? "Обсудите задачу с инженером" : heading.dataset.quoteHeading;
        lead.textContent = engineer ? "Можно приложить план или спецификацию. Инженер подскажет, какие данные нужны для подбора комплекта." : lead.dataset.quoteLead;
        submit.textContent = submit.dataset.leadAction = action;
        if (a.hasAttribute("data-cta-details")) form.querySelector(".lead-preferences").open = true;
        if (a.hasAttribute("data-cta-kind")) heading.focus({ preventScroll: true });
      }
      c.scrollIntoView({ behavior: "smooth" });
      var n = c.querySelector("[name=name]"); if (n) setTimeout(function () { n.focus({ preventScroll: true }); }, 500);
    });
  });

  // Спасибо: ссылки по типу заявки — первыми в списке «Пока ждёте»
  var tr = document.querySelector("[data-thanks-reco]");
  if (tr) {
    var kind = new URLSearchParams(location.search).get("k") || "quote";
    var map = { quote: [["/servis/montazh/", "Как проходит монтаж"], ["/servis/dostavka-i-oplata/", "Доставка и упаковка"]],
                engineer: [["/proektirovshchikam/uzly-i-albomy/", "Альбомы технических решений"], ["/proektirovshchikam/bim-cad/", "BIM и CAD-модели"]],
                sample: [["/proektirovshchikam/ral-i-perforatsiya/", "Цвета RAL и перфорация"]],
                album: [["/proektirovshchikam/bim-cad/", "BIM и CAD-модели"]],
                partner: [["/partneram/", "Условия для партнёров"]] };
    (map[kind] || []).reverse().forEach(function (l) {
      var a = document.createElement("a"); a.href = l[0]; a.setAttribute("data-reco-link", "thanks"); a.innerHTML = "<span class=\"t\">" + l[1] + "</span>"; tr.insertBefore(a, tr.firstChild);
    });
  }

  // Грильято: вкладки ячеек и высот
  document.querySelectorAll("[data-grill]").forEach(function (g) {
    g.querySelectorAll(".gr-tab").forEach(function (t) {
      t.addEventListener("click", function () {
        g.querySelectorAll(".gr-tab").forEach(function (x) { x.classList.toggle("is-active", x === t); x.setAttribute("aria-selected", x === t); });
        g.querySelectorAll(".gr-pane").forEach(function (p) { p.classList.toggle("is-hidden", p.dataset.pane !== t.dataset.cell); });
      });
    });
    g.querySelectorAll(".gr-hb").forEach(function (b) {
      b.addEventListener("click", function () {
        g.querySelectorAll(".gr-hb").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        g.querySelectorAll(".gr-view").forEach(function (v) { v.classList.toggle("is-hidden", v.dataset.hv !== b.dataset.h); });
        g.querySelectorAll("[data-hlabel]").forEach(function (l) { l.textContent = b.dataset.h; });
      });
    });
  });

  // Калькуляторы комплектующих: строки [позиция, шт, кг за шт, м³ за шт] → таблица с итогом
  function calcTable(rows, list) {
    var f = function (x, d) { return x ? x.toFixed(d).replace(".", ",") : "—"; }, W = 0, V = 0, N = 0;
    rows.innerHTML = list.filter(function (x) { return x[1] > 0; }).map(function (x) {
      var w = x[1] * (x[2] || 0), v = x[1] * (x[3] || 0); W += w; V += v; N += x[1];
      return "<tr><td>" + x[0] + "</td><td>" + x[1] + "</td><td>" + f(w, 1) + "</td><td>" + f(v, 3) + "</td></tr>";
    }).join("") + "<tr class=\"gc-total\"><td>Итого</td><td>" + N + "</td><td>" + f(W, 1) + "</td><td>" + f(V, 3) + "</td></tr>";
    return W;
  }
  function calcNum(box, n) { return parseFloat((box.querySelector("[name=" + n + "]").value || "0").replace(",", ".")) || 0; }
  var up = function (x) { return Math.ceil(x - 1e-9); };

  // Грильято: расход по коэффициентам заводского калькулятора «Т24_грильято от 07.04.26», оформление как у калькулятора рейки
  document.querySelectorAll("[data-gcalc]").forEach(function (box) {
    var R = JSON.parse(box.dataset.gcalc), cta = box.querySelector("[data-gc-cta]");
    function q(sel) { return box.querySelector(sel); }
    function f(x) { return Math.round(x).toLocaleString("ru-RU"); }
    function viz(c, h) {   // план модуля 600 × 600 с ячейкой и профиль в разрезе, размеры охрой — как у рейки
      var S = 132, x0 = 70, y0 = 14, k = S / 600, n = Math.round(600 / c), o = '<path class="rc-rl" d="M' + x0 + ' ' + y0 + 'h' + S + 'v' + S + 'h-' + S + 'z';
      for (var i = 1; i < n; i++) o += 'M' + (x0 + i * c * k) + ' ' + y0 + 'v' + S + 'M' + x0 + ' ' + (y0 + i * c * k) + 'h' + S;
      o += '"/>';
      var yd = y0 + S + 16, xc = x0 + c * k;
      o += '<g class="rc-dim"><path d="M' + x0 + ' ' + yd + 'H' + (x0 + S) + 'M' + x0 + ' ' + (yd - 5) + 'v10M' + (x0 + S) + ' ' + (yd - 5) + 'v10M' + (x0 - 14) + ' ' + y0 + 'v' + (c * k) + 'M' + (x0 - 19) + ' ' + y0 + 'h10M' + (x0 - 19) + ' ' + (y0 + c * k) + 'h10"/>' +
        '<text x="' + (x0 + S / 2) + '" y="' + (yd + 16) + '">600</text><text x="' + (x0 - 25) + '" y="' + (y0 + c * k / 2 + 4) + '" text-anchor="end">' + c + '</text></g>';
      var H = h * 2.6, px = 340, py = 90 - H / 2;   // профиль «мама»: полка 10 мм, высота h
      o += '<rect class="rc-st" x="' + px + '" y="' + py + '" width="' + (10 * 2.6) + '" height="' + H + '"/>' +
        '<g class="rc-dim"><path d="M' + (px + 44) + ' ' + py + 'v' + H + 'M' + (px + 39) + ' ' + py + 'h10M' + (px + 39) + ' ' + (py + H) + 'h10M' + px + ' ' + (py + H + 14) + 'h' + (10 * 2.6) + '"/>' +
        '<text x="' + (px + 54) + '" y="' + (py + H / 2 + 5) + '" text-anchor="start">h ' + h + '</text><text x="' + (px + 13) + '" y="' + (py + H + 30) + '">10</text></g>';
      q("[data-gc-viz]").innerHTML = o;
    }
    function upd() {
      var s = calcNum(box, "s"), p = calcNum(box, "p"), c = q("[name=c]").value, h = q("[name=h]").value, z = calcNum(box, "z");
      var r = R[c], sf = s * (1 + z / 100);
      q("[data-gc-area]").textContent = f(s); viz(+c, +h);
      if (box.querySelector("input:invalid") || !s) return;
      function profiles(sf) {
        return [["Профиль «мама» 0,6 м", up(sf * r.mama), 0.04665], ["Профиль «папа» 0,6 м", up(sf * r.papa), 0.04665], ["Несущая 2,4 м", up(sf * r.n24), 0.23328],
               ["Поперечная 1,2 м", up(sf * r.n12), 0.11664], ["Поперечная 0,6 м", up(sf * r.n06), 0.04665], ["Соединитель несущих", up(sf * r.soed), 0],
               ["Уголок пристенный 3 м", up(p / 3), 0.168]];
      }
      var P = profiles(sf), base = profiles(s);
      var kg = P.reduce(function (a, x) { return a + x[1] * x[2]; }, 0);
      q("[data-gc-mod]").textContent = f(up(sf / 0.36));
      q("[data-gc-mod-note]").innerHTML = "модулей 600 × 600<br>ячейка " + c + " × " + c + ", профиль h" + h;
      q("[data-gc-prof]").innerHTML = f(P[0][1] + P[1][1]) + " <small>шт</small>";
      q("[data-gc-hang]").innerHTML = f(up(sf * r.podves)) + " <small>шт</small>";
      q("[data-gc-kg]").innerHTML = f(kg) + " <small>кг</small>";
      var quantities = P.map(function (x, i) { return [x[0], base[i][1], x[1]]; });
      quantities.push(["Подвес", up(s * r.podves), up(sf * r.podves)]);
      window.nzmoQuantities(box, s, quantities, kg);
      cta.dataset.cfg = "грильято " + c + "×" + c + ", h" + h + ", площадь " + f(s) + " м², периметр " + f(p) + " м";
      cta.href = "/produktsiya/?config=" + encodeURIComponent(cta.dataset.cfg) + "#cta";
    }
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rc-set] button");
      if (b) { var set = b.parentNode; set.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); q("[name=" + set.dataset.rcSet + "]").value = b.dataset.v; upd(); return; }
      var st = e.target.closest("[data-rc-step]");
      if (st) { var zz = q("[name=z]"); zz.value = Math.max(0, Math.min(20, (+zz.value || 0) + (+st.dataset.rcStep))); upd(); }
    });
    box.addEventListener("input", upd); upd();
    cta.addEventListener("click", function (e) {   // как у рейки: конфигурация уходит в форму заявки внизу страницы
      var form = document.querySelector("#cta form[data-lead]"); if (!form) return;
      e.preventDefault();
      var inp = form.querySelector("[name=config]"), ec = form.querySelector("[data-config-echo]");
      if (inp) inp.value = cta.dataset.cfg; if (ec) { ec.textContent = "Считаем: " + cta.dataset.cfg + "."; ec.hidden = false; }
      document.getElementById("cta").scrollIntoView({ behavior: "smooth" });
    });
  });

  // Т24 (типа армстронг): расход на 1 м² и вес деталей — как у Грильято-Сибирь, система Т-24/30
  document.querySelectorAll("[data-t24calc]").forEach(function (box) {
    var rows = box.querySelector("[data-gc-rows]"), cta = box.querySelector("[data-gc-cta]");
    var area = box.querySelector("[data-t24-area]"), count = box.querySelector("[data-t24-count]");
    var material = box.querySelector("[name=t]"), reserve = box.querySelector("[name=z]");
    var materials = box.querySelectorAll("[data-t24-material]"), format = new Intl.NumberFormat("ru-RU");
    var plural = new Intl.PluralRules("ru-RU");
    var module = box.querySelector("[name=module]"), moduleLength = 600;
    var sizes = box.querySelectorAll("[data-t24-size]"), diagrams = box.querySelectorAll("[data-t24-diagram]");
    var moduleLabel = box.querySelector("[data-t24-label]"), orderNote = box.querySelector("[data-t24-order]");
    function upd() {
      var s = calcNum(box, "s"), p = calcNum(box, "p"), t = material.value, sf = s * (1 + calcNum(box, "z") / 100);
      var dimensions = "600 × " + moduleLength;
      var moduleArea = 600 * moduleLength / 1000000;
      var tiles = up(sf / moduleArea);
      var part = t === "металлическая кассета" ? "Кассета" : "Плита";
      if (area) area.textContent = s > 0 ? format.format(s) : "—";
      if (count) count.textContent = tiles > 0 ? format.format(tiles) : "—";
      if (moduleLabel) {
        var forms = part === "Кассета" ? { one: "кассета", few: "кассеты", many: "кассет" } :
          { one: "плита", few: "плиты", many: "плит" };
        moduleLabel.textContent = forms[plural.select(tiles)] + " " + dimensions + " мм";
      }
      if (box.querySelector("input:invalid") || !s) return;
      function bill(sf) {
        var parts = [[part + " " + dimensions, up(sf / moduleArea), 0, moduleArea * 0.015],
          ["Т-профиль несущий 3,6 м", up(sf * 0.23), 0.923, 0.0026],
          ["Т-профиль поперечный 1,2 м", up(sf * 1.4), 0.3, 0.0008]];
        if (moduleLength === 600) parts.push(["Т-профиль поперечный 0,6 м", up(sf * 1.4), 0.147, 0.0004]);
        parts.push(["Подвес", up(sf * 1.3)], ["Уголок пристенный 3 м", up(p / 3), 0.156, 0.00054]);
        return parts;
      }
      var parts = bill(sf), base = bill(s);
      var frameKg = calcTable(rows, parts);
      window.nzmoQuantities(box, s, parts.map(function (x, i) { return [x[0], base[i][1], x[1]]; }), frameKg);
      cta.href = "/produktsiya/?config=" + encodeURIComponent("потолок Т24, заполнение: " + t + ", модуль " + dimensions + " мм, площадь " + s + " м², периметр " + p + " м") + "#cta";
    }
    materials.forEach(function (button) {
      button.addEventListener("click", function () {
        material.value = button.dataset.t24Material;
        materials.forEach(function (choice) { choice.setAttribute("aria-pressed", String(choice === button)); });
        upd();
      });
    });
    sizes.forEach(function (button) {
      button.addEventListener("click", function () {
        moduleLength = Number(button.dataset.t24Size);
        module.value = "600x" + moduleLength;
        sizes.forEach(function (choice) { choice.setAttribute("aria-pressed", String(choice === button)); });
        diagrams.forEach(function (diagram) { diagram.hidden = Number(diagram.dataset.t24Diagram) !== moduleLength; });
        orderNote.hidden = moduleLength !== 1200;
        upd();
      });
    });
    box.querySelectorAll("[data-t24-step]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (+button.dataset.t24Step > 0) reserve.stepUp();
        else reserve.stepDown();
        reserve.dispatchEvent(new Event("input", { bubbles: true }));
      });
    });
    box.addEventListener("input", upd); box.addEventListener("change", upd); upd();
  });

  // Прозрачность реечного потолка: радиус видимости перекрытия = (H − уровень глаз) × зазор / высота рейки
  document.querySelectorAll("[data-transp]").forEach(function (box) {
    var out = box.querySelector("[data-transp-out]"), note = box.querySelector("[data-transp-note]");
    function v(n) { return parseFloat((box.querySelector("[name=" + n + "]").value || "0").replace(",", ".")) || 0; }
    function upd() {
      var h = v("h"), b = v("b"), s = v("s"), e = v("e");
      if (h <= e || b <= 0 || s <= 0) { out.textContent = "—"; note.textContent = "проверьте значения"; return; }
      var r = (h - e) * s / b;
      out.textContent = r.toFixed(2).replace(".", ",") + " м";
      note.textContent = r < 1 ? "перекрытие видно, только если смотреть почти прямо вверх, — дальше потолок выглядит сплошным" : r < 3 ? "дальше этого расстояния потолок выглядит сплошным" : "перекрытие просматривается с большей части помещения — уменьшите зазор или возьмите рейку выше";
    }
    box.addEventListener("input", upd); upd();
  });

  // Видео с Rutube — iframe создаётся по клику, чтобы не грузить плеер заранее
  document.querySelectorAll("[data-video]").forEach(function (v) {
    v.querySelector("[data-video-play]").addEventListener("click", function () {
      var f = document.createElement("iframe"); f.src = v.dataset.video + "?autoplay=1"; f.allow = "autoplay; fullscreen; encrypted-media"; f.setAttribute("allowfullscreen", "");
      v.innerHTML = ""; v.appendChild(f);
    });
  });

  // Файлы cookie: согласие хранится в localStorage 1 год; статистика (Метрика, Roistat) включается только после согласия.
  // Под Битрикс: счётчики вешать на событие nzmo:consent (или проверять window.nzmoConsent при загрузке).
  var ck = document.querySelector("[data-cookie]"), YEAR = 365 * 24 * 3600 * 1000;
  window.nzmoConsent = false;
  try { window.nzmoConsent = Date.now() - (+localStorage.getItem("nzmo-cookie") || 0) < YEAR; } catch (e) {}
  if (ck) {
    var declined = false; try { declined = !!sessionStorage.getItem("nzmo-cookie-no"); } catch (e) {}
    if (!window.nzmoConsent && !declined) {
      // Place the fixed notice after the first layout with the text font.
      // A stalled font must never prevent the consent choice.
      const ready = document.fonts ? document.fonts.ready : Promise.resolve();
      const limit = new Promise(resolve => setTimeout(resolve, 250));
      Promise.race([ready, limit]).then(() => requestAnimationFrame(() => {
        ck.hidden = false;
      }));
    }
    ck.querySelector("[data-cookie-ok]").addEventListener("click", function () {
      try { localStorage.setItem("nzmo-cookie", String(Date.now())); } catch (e) {}
      ck.hidden = true; window.nzmoConsent = true;
      document.dispatchEvent(new CustomEvent("nzmo:consent"));
    });
    // отказ: счётчики не включаем, уведомление снова — при следующем визите после закрытия вкладки
    ck.querySelector("[data-cookie-no]").addEventListener("click", function () {
      try { sessionStorage.setItem("nzmo-cookie-no", "1"); } catch (e) {}
      ck.hidden = true;
    });
  }

  // Фильтр объектов (по отрасли / продукту / городу)
  var filters = document.querySelector("[data-filters]");
  if (filters) {
    var cards = document.querySelectorAll("[data-case]");
    filters.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      filters.querySelectorAll("button").forEach(function (x) { x.classList.remove("is-active"); });
      b.classList.add("is-active");
      var key = b.dataset.key, val = b.dataset.val;
      cards.forEach(function (c) {
        var show = !val || (c.dataset[key] || "").split(" ").indexOf(val) >= 0;
        c.style.display = show ? "" : "none";
      });
    });
  }

  // Подписи типов в результатах поиска; служебные страницы не показываем
  var KIND = { product: "Продукция", solution: "Решение", solutions: "Решения", "case": "Объект", cases: "Объекты", article: "Статья", articles: "Журнал", docs: "Документы", faq: "Вопросы", partners: "Партнёрам", role: "Партнёрам", materials: "Материалы", about: "О заводе", news: "Новости", contacts: "Контакты", legal: "Документы" };
  var SKIP = { search: 1, thanks: 1, notfound: 1 };
  var kindOf = function (r) { return KIND[r.k] || "Страница"; };

  // Поиск по search.json
  var sbox = document.querySelector("[data-search]");
  if (sbox) {
    var input = sbox.querySelector("input"), out = document.querySelector("[data-results]"), idx = null;
    function run() {
      var q = input.value.trim().toLowerCase();
      if (!idx || q.length < 2) { out.innerHTML = ""; return; }
      var hits = idx.filter(function (r) { return !SKIP[r.k] && ((r.t || "") + " " + (r.e || "")).toLowerCase().indexOf(q) >= 0; }).slice(0, 40);
      out.innerHTML = hits.length ? hits.map(function (r) {
        return '<li><div class="k">' + kindOf(r) + '</div><a href="' + r.u + '"><b>' + r.t + "</b></a><div class=\"small muted\">" + (r.e || "") + "</div></li>";
      }).join("") : "<li>Ничего не найдено</li>";
    }
    fetch("/search.json").then(function (r) { return r.json(); }).then(function (d) { idx = d; run(); });
    input.addEventListener("input", run);
    sbox.addEventListener("submit", function (e) { e.preventDefault(); run(); });
    var qs = new URLSearchParams(location.search).get("q"); if (qs) { input.value = qs; }
  }

  // Попапы видов (грильято, рейка): вариант × цвет × вид, ленивые картинки, расчёт с выбранной конфигурацией
  const configKeys = ["product", "variant", "custom", "shade", "ral", "area", "view", "tab", "length", "width", "kelvin"];
  function productBase() {
    const url = new URL(location.href);
    if (url.searchParams.has("product")) configKeys.forEach(key => url.searchParams.delete(key));
    if (url.hash.startsWith("#kd-")) url.hash = "";
    return url;
  }
  function grilyatoDialog(d) {
    return d.id.startsWith("kd-grilyato-") && document.querySelector('script[src*="grilyato-selection.js"]');
  }
  document.querySelectorAll("[data-kdlg]").forEach(function (dlg) {
    var ws = (dlg.dataset.ws || "m").split(","), wl = (dlg.dataset.wl || "").split("|");
    var st = { v: "0", c: dlg.dataset.c, w: ws[0], t: "ch", vo: false, co: false };   // vo — «Другое» сечение, co — свой цвет из палитры RAL: кадр остаётся от последнего стандартного
    let paletteRequest = 0, pendingRal;
    const dimension = dlg.querySelector("[data-case-dimension]");
    function selectedSize(size) {
      if (!dimension || !dimension.value || !dimension.validity.valid) return size;
      const parts = size.split(" × ");
      parts[dimension.dataset.caseDimension === "length" ? 0 : 1] = dimension.value;
      return parts.join(" × ");
    }
    function showSize() {
      if (!dimension) return;
      dlg.querySelectorAll("[data-retail-value]").forEach(price => {
        const value = Number(dimension.value);
        const listed = !dimension.value || (dimension.validity.valid && value >= Number(price.dataset.priceMin) && value <= Number(price.dataset.priceMax));
        price.textContent = listed ? price.dataset.retailValue : "Цена по запросу";
      });
      dlg.querySelectorAll("[data-case-size]").forEach(cell => {
        cell.textContent = selectedSize(cell.dataset.caseSize);
      });
    }
    const temperature = dlg.hasAttribute("data-cct-product") ? window.nzmoLightPicker(dlg, () => {
      if (st.w.startsWith("r")) st.w = ws[0];
      sync();
    }) : null;
    function updateShare() {
      if (!dlg.open || grilyatoDialog(dlg)) return;
      const url = productBase();
      const params = url.searchParams;
      params.set("product", dlg.id.slice(3));
      var choice = dlg.querySelector('.kd__chips [data-v="' + st.v + '"]');
      if (st.vo) params.set("custom", dlg.querySelector("[data-other=v]").value.trim());
      if (dimension && dimension.value && dimension.validity.valid) params.set(dimension.dataset.caseDimension, dimension.value);
      if (choice) params.set("variant", choice.textContent.trim());
      if (temperature) params.set("kelvin", temperature.value);
      var customColor = dlg.querySelector("[data-cx]");
      if (pendingRal) params.set("ral", pendingRal);
      else if (st.co && customColor) params.set("ral", customColor.dataset.clLabel.split(" ")[1]);
      if (dlg.querySelector(".kd__sw [data-c]")) params.set("shade", st.c);
      if (st.area !== undefined) params.set("area", st.area);
      if (st.w !== ws[0]) params.set("view", st.w);
      if (st.t !== "ch") params.set("tab", st.t);
      if (location.href !== url.href) history.replaceState(history.state, "", url);
    }
    function display(view, tab) {
      st.w = ws.includes(view) ? view : ws[0];
      st.t = Array.from(dlg.querySelectorAll(".kd__tabs [data-t]")).some(b => b.dataset.t === tab) ? tab : "ch";
    }
    dlg._previewSelection = () => ({variant: st.v, shade: st.c});
    dlg._restoreDisplay = function (view, tab) { display(view, tab); sync(); };
    const interiors = dlg.hasAttribute("data-interiors");
    function showProduct() {
      if (interiors && st.w.startsWith("r")) st.w = ws[0];
    }
    function palette(code) {
      var pick = function (c) { showProduct(); st.co = !c; if (c) st.c = c; sync(); };
      const request = ++paletteRequest;
      pendingRal = code;
      function open() {
        if (request !== paletteRequest) return;
        pendingRal = undefined;
        window.nzRal(dlg, pick, code);
        updateShare();
      }
      if (window.nzRal) open();
      else {
        var sc = document.createElement("script");
        sc.src = dlg.querySelector("[data-co]").dataset.ralSrc;
        sc.onload = open;
        document.head.appendChild(sc);
      }
    }
    function restoreSelection(params) {
      paletteRequest++;
      pendingRal = undefined;
      if (dimension) {
        const fallback = dimension.tagName === "SELECT" ? dimension.options[0].value : "";
        dimension.value = params.get(dimension.dataset.caseDimension) || fallback;
        if (!dimension.validity.valid || !dimension.value) dimension.value = fallback;
        showSize();
      }
      temperature?.restore(params.get("kelvin"));
      var custom = dlg.querySelector("[data-other=v]");
      var variant = Array.from(dlg.querySelectorAll(".kd__chips [data-v]")).find(function (b) { return b.textContent.trim() === params.get("variant"); });
      st.vo = !!custom && params.has("custom");
      if (custom) custom.value = params.get("custom") || "";
      display(params.get("view"), params.get("tab"));
      st.v = variant ? variant.dataset.v : "0";
      var shade = Array.from(dlg.querySelectorAll(".kd__sw [data-c]")).find(function (b) { return b.dataset.c === params.get("shade"); });
      st.c = shade ? shade.dataset.c : dlg.dataset.c;
      st.co = false;
      var area = dlg.querySelector("[data-area]");
      if (area) {
        area.value = params.get("area") ?? area.defaultValue;
        st.area = params.has("area") && (area.value === "" || area.validity.valid) ? area.value : undefined;
        if (st.area === undefined) area.value = area.defaultValue;
        dlg.querySelectorAll("[data-area]").forEach(function (i) { i.value = area.value; });
      }
      if (/^\d{4}$/.test(params.get("ral")) && dlg.querySelector("[data-co]")) palette(params.get("ral"));
    }
    function go(d) { st.w = ws[(ws.indexOf(st.w) + d + ws.length) % ws.length]; sync(); }
    function on(el, key) { var x = el.dataset[key]; return x === undefined || x === "*" || x === st[key]; }
    function sync() {
      var photoCaption;
      dlg.querySelectorAll(".kd__fig").forEach(function (f) {
        var show = on(f, "v") && on(f, "c") && f.dataset.w === st.w;
        f.hidden = !show;
        if (show && interiors) photoCaption = f.dataset.caption;
        if (show) { var im = f.querySelector("img[data-src]"); if (im) { if (im.dataset.srcset) { im.sizes = im.getAttribute("sizes") || "60vw"; im.srcset = im.dataset.srcset; } im.src = im.dataset.src; im.removeAttribute("data-src"); } }
      });
      dlg.querySelectorAll(".kd__price").forEach(function (e) { e.hidden = e.dataset.v !== (st.vo ? "o" : st.v); });
      dlg.querySelectorAll(".kd__pane").forEach(function (e) { e.hidden = !(e.dataset.t === st.t && on(e, "v")); });
      dlg.querySelectorAll(".kd__chips button").forEach(function (b) { b.setAttribute("aria-pressed", b.hasAttribute("data-vo") ? st.vo : !st.vo && b.dataset.v === st.v); });
      dlg.querySelectorAll(".kd__sw button:not([data-co])").forEach(function (b) { var p = b.hasAttribute("data-cx") ? st.co : !st.co && b.dataset.c === st.c; b.setAttribute("aria-pressed", p); if (p) { var l = dlg.querySelector("[data-cl]"); if (l) l.textContent = b.dataset.clLabel; } });
      dlg.querySelectorAll("[data-other]").forEach(function (i) { i.hidden = !st[i.dataset.other + "o"]; });

      var availability = dlg.querySelector(".kd__tag.is-stock, [data-catalog-availability]");
      if (availability && !grilyatoDialog(dlg) && dlg.querySelector('.kd__sw[role="group"]')) {
        availability.dataset.catalogAvailability = "";
        var chosen = dlg.querySelector('.kd__sw [aria-pressed="true"]');
        var group = chosen && chosen.closest(".kd__sw").getAttribute("aria-label");
        var ordered = group === "Под заказ" || st.vo;
        var stockColor = group && group.startsWith("На складе");
        availability.textContent = ordered ? "Под заказ" : stockColor ? "На складе" : "Наличие уточним";
        availability.classList.toggle("is-stock", !ordered && stockColor);
      }
      var wi = ws.indexOf(st.w), cap = dlg.querySelector("[data-kd-cap]"); if (cap) cap.textContent = photoCaption || wl[wi] || "";
      dlg.querySelectorAll(".kd__dots i").forEach(function (d, k) { d.classList.toggle("is-on", k === wi); });
      calc();
      dlg.querySelectorAll(".kd__tabs button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.t === st.t); });
      more();
      if (grilyatoDialog(dlg)) {
        dlg.dataset.shareView = st.w;
        dlg.dataset.shareTab = st.t;
      }
      updateShare();
    }
    // «Ниже ещё»: колонка с текстом не влезла в окно — подсказываем, что её листают (на телефоне листается всё окно)
    var info = dlg.querySelector(".kd__info"), mb = dlg.querySelector("[data-kd-more]");
    function more() { if (mb) mb.hidden = info.scrollHeight - info.scrollTop - info.clientHeight < 8; }
    info.addEventListener("scroll", more, { passive: true });
    window.addEventListener("resize", function () { if (dlg.open) more(); });
    dlg.addEventListener("click", function (e) {
      var b = e.target.closest("button,[data-kd-cta]");
      if (e.target === dlg) { dlg.close(); return; }   // клик по подложке
      if (!b) return;
      if (b.hasAttribute("data-kd-close")) { dlg.close(); return; }
      if (b.hasAttribute("data-kd-more")) { info.scrollBy({ top: info.clientHeight * 0.7, behavior: "smooth" }); return; }
      if (b.closest(".kd__sw") && !b.hasAttribute("data-co")) showProduct();
      if (b.closest(".kd__chips") && (dlg.id !== "kd-grilyato-classic" || b.hasAttribute("data-vo"))) showProduct();
      if (b.closest(".kd__chips")) { st.vo = b.hasAttribute("data-vo"); if (!st.vo) st.v = b.dataset.v; }
      else if (b.hasAttribute("data-co")) {   // палитра RAL (ral.js): файл грузим при первом нажатии
        palette();
        return;
      }
      else if (b.closest(".kd__sw")) { paletteRequest++; pendingRal = undefined; st.co = b.hasAttribute("data-cx"); if (!st.co) st.c = b.dataset.c; }
      else if (b.hasAttribute("data-kd-prev")) { go(-1); return; }
      else if (b.hasAttribute("data-kd-next")) { go(1); return; }
      else if (b.closest(".kd__tabs")) st.t = b.dataset.t;
      else if (b.hasAttribute("data-kd-cta")) {
        var selected = dlg.querySelector('[data-cfg][data-v="' + (st.vo ? "o" : st.v) + '"]');
        if (dimension && !dimension.reportValidity()) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        var cfg = selected.value;
        if (dimension && dimension.value) {
          const size = dlg.querySelector('.kd__pane[data-t="ch"][data-v="' + st.v + '"] [data-case-size]');
          if (size) cfg = cfg.replace(size.dataset.caseSize, selectedSize(size.dataset.caseSize));
        }
        if (st.vo) cfg += ": " + (dlg.querySelector("[data-other=v]").value.trim() || "другое");
        var color = dlg.querySelector("[data-cl]");
        if (color) cfg += ", " + color.textContent.trim() + (st.co ? " под заказ" : "");
        var kelvin = dlg.querySelector(".kd__t .light-kelvin");
        if (kelvin) cfg += ", " + kelvin.textContent.trim();
        if (st.area) cfg += ", площадь " + st.area + " м²";
        var category = document.querySelector("main h1");
        b.dataset.enquiryTopic = (category ? category.textContent.trim() + " · " : "") + cfg;
        return;
      }
      sync();
    });
    // расход на площадь: «на 1 м²» × площадь, штуки округляем вверх
    function calc() {
      var inp = dlg.querySelector('.kd__pane:not([hidden]) [data-area]') || dlg.querySelector("[data-area]");
      var a = Math.max(0, parseFloat(inp && inp.value) || 0);
      dlg.querySelectorAll("[data-area]").forEach(function (i) { if (i !== inp) i.value = inp.value; });
      dlg.querySelectorAll("[data-area-out]").forEach(function (o) { o.textContent = a.toLocaleString("ru-RU"); });
      dlg.querySelectorAll("[data-rate]").forEach(function (td) {
        var x = parseFloat(td.dataset.rate) * a, u = td.dataset.unit;
        td.textContent = (u === "шт" ? Math.ceil(x) : Math.round(x * 10) / 10).toLocaleString("ru-RU") + " " + u;
      });
    }
    dlg.addEventListener("input", function (e) {
      if (e.target === dimension) showSize();
      if (e.target.matches("[data-area]")) {
        st.area = e.target.validity.valid ? e.target.value : undefined;
        calc();
      }
      updateShare();
    });
    // листание галереи: клавиши ← → и свайп по картинке
    dlg.addEventListener("keydown", function (e) { if (e.target.matches("input")) return; if (e.target.matches("select")) return; if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); });
    var stg = dlg.querySelector(".kd__stage"), sx = null;
    if (stg) {
      stg.addEventListener("pointerdown", function (e) { if (!e.target.closest("button")) sx = e.clientX; });
      stg.addEventListener("pointerup", function (e) { if (sx === null) return; var dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); });
      stg.addEventListener("dragstart", function (e) { e.preventDefault(); });
    }
    dlg.addEventListener("close", function () {
      if (dlg.open || grilyatoDialog(dlg) || new URL(location.href).searchParams.get("product") !== dlg.id.slice(3)) return;
      if (history.state?.productDialog) history.back();
      else history.replaceState(history.state, "", productBase());
    });
    // картинки с размерами, план и сечение лежат отдельным файлом — грузим при первом открытии
    var kst = dlg.querySelector("[data-kd-src]");
    dlg._open = function (params, powerScroll) {
      if (ws[0] === "grid") {
        st.w = ws[0]; st.v = "0"; st.c = dlg.dataset.c;
      }
      restoreSelection(params || new URLSearchParams());
      dlg.classList.toggle("is-switching-power", !!powerScroll);
      info.scrollTop = 0;
      dlg.showModal();
      sync();
      if (dlg.classList.contains("kd--power")) {
        const frame = dlg.querySelector(".kd__in");
        const scroller = getComputedStyle(info).overflowY === "auto" ? info : frame;
        info.style.removeProperty("padding-bottom");
        scroller.scrollTop = 0;
        if (powerScroll) {
          // A shorter spec sheet needs just enough trailing space to keep the controls in place.
          const missing = powerScroll.top - (scroller.scrollHeight - scroller.clientHeight);
          if (missing > 0) info.style.paddingBottom = (parseFloat(getComputedStyle(info).paddingBottom) + missing) + "px";
          scroller.scrollTop = powerScroll.top;
          dlg.querySelector(".light-family a").focus({preventScroll:true});
        }
        more();
      }
      if (!kst || !kst.dataset.kdSrc) return;
      var url = kst.dataset.kdSrc; kst.removeAttribute("data-kd-src");
      fetch(url).then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); })
        .then(function (html) { kst.insertAdjacentHTML("afterbegin", html); sync(); })
        .catch(function () { kst.dataset.kdSrc = url; });   // повторим при следующем открытии
    };
  });
  function openKd(id, params, push) {
    // Keep shared lighting links usable after changing the product prefix.
    const dlg = document.getElementById(id) ||
      document.getElementById(id.replace(/^kd-[a-z]+-(office|grid|rail)-/, "kd-led-$1-"));
    if (!dlg?._open || grilyatoDialog(dlg)) return;
    const active = document.querySelector("dialog.kd[open]");
    // Power options have separate product URLs but share one position in the catalogue.
    let powerScroll;
    if (active?.querySelector(".light-family a")?.dataset.kd === dlg.id && dlg.matches(".kd--power")) {
      powerScroll = {top: active.querySelector(".kd__in").scrollTop + active.querySelector(".kd__info").scrollTop};
      // restoreSelection keeps only options supported by the new model.
      params ??= new URLSearchParams(location.search);
    }
    if (active && active !== dlg) active.close();
    if (push && !active) history.pushState({productDialog:true}, "", location.href);
    dlg._open(params, powerScroll);
  }
  document.querySelectorAll("[data-kd]").forEach(a => a.addEventListener("click", e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const dlg = document.getElementById(a.dataset.kd);
    if (!dlg || grilyatoDialog(dlg)) return;
    e.preventDefault();
    openKd(dlg.id, null, true);
  }));
  function openLinkedProduct() {
    const url = new URL(location.href);
    if (/^#svetilniki-[a-z]+$/.test(url.hash) && !document.getElementById(url.hash.slice(1))) {
      const lights = document.getElementById("svetilniki-led");
      if (lights) {
        url.hash = lights.id;
        history.replaceState(history.state, "", url);
        lights.scrollIntoView();
      }
    }
    if (url.hash.startsWith("#kd-")) {
      const [id, query] = url.hash.slice(1).split("?");
      openKd(id, new URLSearchParams(query), false);
    } else if (url.searchParams.has("product")) {
      openKd("kd-" + url.searchParams.get("product"), url.searchParams, false);
    } else {
      const dlg = document.querySelector("dialog.kd[open]");
      if (dlg && !grilyatoDialog(dlg)) dlg.close();
    }
  }
  window.addEventListener("popstate", openLinkedProduct);
  window.addEventListener("hashchange", openLinkedProduct);
  openLinkedProduct();

  // Мега-меню: слева направление — справа его панель с превью
  document.querySelectorAll("[data-mega]").forEach(function (m) {
    var links = m.querySelectorAll(".mega2__nav a[data-pane]"), panes = m.querySelectorAll(".mega2__pane"), t = null;
    m.querySelector(".mega2__panes").addEventListener("keydown", function (event) {
      if (event.key !== "ArrowLeft") return;
      event.preventDefault();
      m.querySelector(".mega2__nav a.is-active")?.focus();
    });
    function show(link) {
      links.forEach(function (a) { a.classList.toggle("is-active", a === link); });
      panes.forEach(function (p) { p.classList.toggle("is-active", p.dataset.pane === link.dataset.pane); });
    }
    links.forEach(function (a) {
      a.addEventListener("mouseenter", function () { clearTimeout(t); t = setTimeout(function () { show(a); }, 80); });
      a.addEventListener("mouseleave", function () { clearTimeout(t); });
      a.addEventListener("focus", function () { clearTimeout(t); show(a); });
      a.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" || window.innerWidth < 1280) return;
        event.preventDefault();
        m.querySelector(".mega2__pane.is-active :is(.menu-card,.maf-menu)")?.focus();
      });
    });
  });

  // Поиск в шапке: панель под шапкой, индекс search.json грузится при первом открытии
  var hs = document.querySelector("[data-hsearch]"), hsBtn = document.querySelector("[data-search-open]");
  if (hs && hsBtn) {
    var hin = hs.querySelector("input"), hres = hs.querySelector("[data-hsearch-res]"), hidx = null;
    var hrun = function () {
      var q = hin.value.trim().toLowerCase();
      if (!hidx || q.length < 2) { hres.innerHTML = ""; return; }
      var hits = hidx.filter(function (r) { return !SKIP[r.k] && ((r.t || "") + " " + (r.e || "")).toLowerCase().indexOf(q) >= 0; });
      hits.sort(function (a, b) { return ((b.t || "").toLowerCase().indexOf(q) >= 0) - ((a.t || "").toLowerCase().indexOf(q) >= 0); });
      hres.innerHTML = hits.length ? hits.slice(0, 8).map(function (r) {
        return '<li><a href="' + r.u + '"><span class="k">' + kindOf(r) + "</span><b>" + r.t + "</b></a></li>";
      }).join("") + '<li class="hsearch__all"><a href="/poisk/?q=' + encodeURIComponent(q) + '">Все результаты: ' + hits.length + " →</a></li>"
        : '<li class="hsearch__none">Ничего не нашли. Позвоните — подскажем</li>';
    };
    var hopen = function (on) {
      hs.hidden = !on; hsBtn.setAttribute("aria-expanded", on);
      if (!on) return;
      hin.focus();
      if (!hidx) fetch("/search.json").then(function (r) { return r.json(); }).then(function (d) { hidx = d; hrun(); });
    };
    hsBtn.addEventListener("click", function () { hopen(hs.hidden); });
    hs.querySelector("[data-search-close]").addEventListener("click", function () { hopen(false); });
    hin.addEventListener("input", hrun);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !hs.hidden) { hopen(false); hsBtn.focus(); } });
    document.addEventListener("click", function (e) { if (!hs.hidden && !hs.contains(e.target) && !hsBtn.contains(e.target)) hopen(false); });
  }


  // Сцена объектов на главной: переключение слайдов, лента, стрелки
  var stage = document.querySelector("[data-stage]");
  if (stage) {
    var slides = stage.querySelectorAll("[data-slide]"), thumbs = document.querySelectorAll("[data-stage-thumb]"), cur = 0;
    var tEl = stage.querySelector("[data-stage-title]"), fEl = stage.querySelector("[data-stage-family]"), sEl = stage.querySelector("[data-stage-spec]"), cEl = stage.querySelector("[data-stage-count]");
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function go(i) {
      cur = (i + slides.length) % slides.length;
      slides.forEach(function (sl, k) { sl.hidden = k !== cur; if (k === cur) sl.querySelectorAll("img").forEach(function (im) { im.removeAttribute("loading"); }); });
      thumbs.forEach(function (t, k) { t.classList.toggle("is-active", k === cur); });
      var t = thumbs[cur];
      if (t) {
        var h = t.getAttribute("href");
        tEl.textContent = t.dataset.title; if (h && h !== "#") tEl.href = h; else tEl.removeAttribute("href");   // у фото без кейса заголовок не ссылка
        fEl.textContent = t.dataset.family; sEl.textContent = t.dataset.spec;
        var st = t.closest("[data-stage-strip]");   // длинная лента: активная миниатюра в поле зрения, страницу не двигаем
        if (st && st.scrollWidth > st.clientWidth) st.scrollTo({ left: t.offsetLeft - (st.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
      }
      cEl.textContent = (cur + 1) + " / " + slides.length;
    }
    if (stage.hasAttribute("data-stage-swipe")) {
      stage.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        go(cur + (event.key === "ArrowRight" ? 1 : -1));
      });
      var startX, startY;
      stage.addEventListener("touchstart", function (event) {
        startX = event.touches.length === 1 ? event.touches[0].clientX : null;
        startY = event.touches[0].clientY;
      }, { passive: true });
      stage.addEventListener("touchend", function (event) {
        if (startX == null || event.touches.length) return;
        var dx = event.changedTouches[0].clientX - startX;
        var dy = event.changedTouches[0].clientY - startY;
        startX = null;
        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1));
      }, { passive: true });
    }
    stage.querySelector("[data-stage-prev]")?.addEventListener("click", function () { go(cur - 1); });
    stage.querySelector("[data-stage-next]")?.addEventListener("click", function () { go(cur + 1); });
    thumbs.forEach(function (t, k) { t.addEventListener("click", function (e) { e.preventDefault(); go(k); }); });
  }

  // MAX без ссылки на профиль: по клику — номер для поиска в MAX и «Скопировать»
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-max-pop]");
    document.querySelectorAll(".msgr__pop").forEach(function (p) { if (!b || p !== b.nextElementSibling) { p.hidden = true; if (p.previousElementSibling) p.previousElementSibling.setAttribute("aria-expanded", "false"); } });
    if (b) { var p = b.nextElementSibling; p.hidden = !p.hidden; b.setAttribute("aria-expanded", String(!p.hidden)); e.preventDefault(); return; }
    var c = e.target.closest("[data-copy]");
    if (c) {
      e.preventDefault();
      var done = function () { c.textContent = "Скопировано"; setTimeout(function () { c.textContent = "Скопировать номер"; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(c.dataset.copy).then(done, done); else done();
    }
  });

  // Спасибо: показать, откуда пришла заявка
  var thanks = document.querySelector("[data-thanks]");
  if (thanks) {
    try {
      var d = JSON.parse(sessionStorage.getItem("nzmo_lead") || "null");
      if (d && d.name) thanks.textContent = d.name + ", спасибо! Менеджер перезвонит в течение 30 минут.";
    } catch (err) {}
  }
})();


// Блок «Продукция»: фильтр по группам, все карточки остаются в разметке
(function () {
  document.querySelectorAll("[data-filter]").forEach(function (box) {
    var btns = box.querySelectorAll("[data-f]"), cards = box.querySelectorAll("[data-g]");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var f = b.getAttribute("data-f");
        btns.forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        cards.forEach(function (c) { c.hidden = f !== "all" && c.getAttribute("data-g") !== f; });
      });
    });
  });
})();

// Allow keyboard users to reach and scroll overflowing tables and logo strips.
(function(){
  var targets=document.querySelectorAll('.table-wrap,.content table,.gc-out,.partner-ribbon__viewport');
  function update(){targets.forEach(function(el){
    var scrolls=el.scrollWidth>el.clientWidth+1;
    if(scrolls)el.setAttribute('tabindex','0');else el.removeAttribute('tabindex');
  });}
  update();window.addEventListener('resize',update,{passive:true});
  if(window.ResizeObserver){var observer=new ResizeObserver(update);targets.forEach(function(el){observer.observe(el);});}
})();

// Калькуляторы используют те же поля и расчёты, что и страницы потолков.
(() => {
  const types = document.querySelectorAll('.calc-types button');
  if (!types.length) return;
  function selectType(active) {
    types.forEach(button => {
      const selected = button === active;
      button.setAttribute('aria-pressed', String(selected));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    });
  }
  function syncType() {
    selectType([...types].find(button => button.getAttribute('aria-controls') === location.hash.slice(1)) || types[0]);
  }
  types.forEach(button => button.addEventListener('click', () => {
    selectType(button);
    history.replaceState(history.state, '', '#' + button.getAttribute('aria-controls'));
  }));
  window.addEventListener('hashchange', syncType);
  syncType();
})();
