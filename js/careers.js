(() => {
  const careers = document.querySelector("[data-careers]");
  if (!careers) return;
  const dialog = careers.querySelector("[data-role-dialog]");
  const content = dialog.querySelector("[data-role-content]");
  const templates = new Map(Array.from(careers.querySelectorAll("[data-role-template]"),
    template => [template.dataset.roleTemplate, template]));
  careers.querySelectorAll("[data-role]").forEach(button => {
    button.addEventListener("click", () => {
      content.replaceChildren(templates.get(button.dataset.role).content.cloneNode(true));
      dialog.showModal();
      content.querySelector("h2").focus();
    });
  });
  dialog.querySelector("[data-close-dialog]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });

  const trend = careers.querySelector(".careers-trend");
  const years = trend.querySelectorAll(".careers-year");
  for (const year of years) {
    year.addEventListener("click", () => {
      for (const item of years) item.setAttribute("aria-pressed", String(item === year));
      trend.querySelector("[data-year]").textContent = year.textContent;
      trend.querySelector("[data-area]").textContent = year.dataset.volume;
      trend.querySelector("[data-metal]").textContent = year.dataset.tonnes;
    });
  }
})();
