(() => {
  const careers = document.querySelector("[data-careers]");
  if (!careers) return;

  const roleDialog = careers.querySelector("[data-role-dialog]");
  const roleContent = careers.querySelector("[data-role-content]");
  const applicationDialog = careers.querySelector("[data-application-dialog]");
  const form = careers.querySelector("[data-application-form]");
  const applicationTitle = careers.querySelector("[data-application-role]");
  const status = form.querySelector("[data-application-status]");
  const copy = form.querySelector("[data-copy-application]");
  const submit = form.querySelector('[type="submit"]');
  const templates = new Map(
    [...careers.querySelectorAll("[data-role-template]")].map((template) => [template.dataset.roleTemplate, template])
  );
  const fileTypes = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  };
  let activeRole = null;
  let preparedText = "";

  function showRole() {
    const template = templates.get(activeRole.dataset.role);
    roleContent.replaceChildren(template.content.cloneNode(true));
    if (applicationDialog.open) applicationDialog.close();
    roleDialog.showModal();
    roleContent.querySelector("h2").focus();
  }

  function showApplication() {
    applicationTitle.textContent = roleContent.querySelector("h2").textContent;
    roleDialog.close();
    applicationDialog.showModal();
    form.elements.name.focus();
  }

  careers.addEventListener("click", (event) => {
    const role = event.target.closest("[data-role]");
    if (role && templates.has(role.dataset.role)) {
      if (activeRole !== role) form.reset();
      activeRole = role;
      showRole();
    }
    if (event.target.closest("[data-close-dialog]")) event.target.closest("dialog").close();
    if (event.target.closest("[data-back-to-role]")) showRole();
    if (event.target.closest("[data-open-application]")) showApplication();
  });
  applicationDialog.addEventListener("close", () => {
    if (!roleDialog.open) activeRole?.focus();
  });

  function resetResult() {
    status.textContent = "";
    preparedText = "";
    copy.hidden = true;
  }

  function validateFields() {
    const { name, contact, resume, attachments } = form.elements;
    name.setCustomValidity(name.value.trim() ? "" : "Укажите имя.");
    const contactValue = contact.value.trim();
    const email = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
    const phone = /^[+\d\s()\-]+$/;
    const phoneDigits = contactValue.replace(/\D/g, "").length;
    const validContact = email.test(contactValue) || (phone.test(contactValue) && phoneDigits >= 7 && phoneDigits <= 15);
    contact.setCustomValidity(validContact ? "" : "Введите телефон или корректный email.");

    let resumeOk = !resume.value.trim();
    if (!resumeOk) {
      try {
        const url = new URL(resume.value.trim());
        resumeOk = url.protocol === "https:" &&
          (url.hostname === "hh.ru" || url.hostname.endsWith(".hh.ru")) &&
          url.pathname.startsWith("/resume/");
      } catch {
        resumeOk = false;
      }
    }
    resume.setCustomValidity(resumeOk ? "" : "Вставьте ссылку на резюме на hh.ru.");

    const files = [...attachments.files];
    let fileError = "";
    if (files.length > 3 || files.reduce((total, file) => total + file.size, 0) > 10 * 1024 * 1024) {
      fileError = "Можно приложить до трёх файлов общим размером до 10 МБ.";
    } else if (files.some((file) => !file.size || !Object.hasOwn(fileTypes, extension(file)))) {
      fileError = "Выберите непустые файлы в формате PDF, DOC или DOCX.";
    }
    attachments.setCustomValidity(fileError);
    return form.reportValidity();
  }

  form.addEventListener("input", (event) => {
    event.target.setCustomValidity("");
    resetResult();
  });
  form.addEventListener("reset", () => {
    for (const field of form.querySelectorAll("input, textarea")) field.setCustomValidity("");
    resetResult();
  });

  function extension(file) {
    return file.name.split(".").at(-1).toLowerCase();
  }

  function encoded(bytes) {
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 16384) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
    }
    return btoa(binary);
  }

  function base64Lines(bytes) {
    return (encoded(bytes).match(/.{1,76}/g) || []).join("\r\n");
  }

  async function draftMessage(recipient, subject, body, files) {
    const encoder = new TextEncoder();
    // Encode the subject as short UTF-8 encoded words to keep MIME header lines valid.
    const chunks = [];
    let chunk = "";
    for (const character of subject) {
      if (encoder.encode(chunk + character).length > 42) {
        chunks.push(chunk);
        chunk = "";
      }
      chunk += character;
    }
    if (chunk) chunks.push(chunk);
    const encodedSubject = chunks.map((part) => `=?UTF-8?B?${encoded(encoder.encode(part))}?=`).join("\r\n ");
    const boundary = `nzmo-${crypto.randomUUID()}`;
    const parts = [
      `To: ${recipient}`,
      `Subject: ${encodedSubject}`,
      "X-Unsent: 1",
      "MIME-Version: 1.0",
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      base64Lines(encoder.encode(body)),
    ];
    for (const [index, file] of files.entries()) {
      const suffix = extension(file);
      const filename = encodeURIComponent(file.name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
      // Some clients use the ASCII fallback instead of the extended UTF-8 name.
      parts.push(
        `--${boundary}`,
        `Content-Type: ${fileTypes[suffix]}`,
        "Content-Transfer-Encoding: base64",
        `Content-Disposition: attachment; filename*=UTF-8''${filename};`,
        ` filename="resume-${index + 1}.${suffix}"`,
        "",
        base64Lines(new Uint8Array(await file.arrayBuffer()))
      );
    }
    parts.push(`--${boundary}--`, "");
    return new Blob([parts.join("\r\n")], { type: "message/rfc822" });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled || !validateFields()) return;
    resetResult();
    const data = new FormData(form);
    const title = applicationTitle.textContent;
    const files = [...form.elements.attachments.files];
    const resume = data.get("resume").trim();
    const letter = data.get("letter").trim();
    const body = [
      `Вакансия: ${title}`,
      `Имя: ${data.get("name").trim()}`,
      `Контакт: ${data.get("contact").trim()}`,
      resume ? `Резюме: ${resume}` : "",
      letter ? `\r\nСопроводительное письмо\r\n${letter}` : "",
    ].filter(Boolean).join("\r\n");
    const subject = `Отклик в НЗМО — ${title}`;
    submit.disabled = true;
    try {
      const blob = await draftMessage(form.dataset.email, subject, body, files);
      const url = URL.createObjectURL(blob);
      const download = document.createElement("a");
      download.href = url;
      download.download = "otklik-nzmo.eml";
      download.hidden = true;
      document.body.append(download);
      download.click();
      download.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      preparedText = `Кому: ${form.dataset.email}\nТема: ${subject}\n\n${body}`;
      copy.hidden = false;
      status.textContent = "Черновик скачан. Откройте его в почтовой программе и отправьте. В веб-почте можно создать новое письмо, вставить текст и приложить файлы.";
    } catch {
      status.textContent = "Не удалось подготовить письмо. Повторите попытку или отправьте резюме напрямую на " + form.dataset.email + ".";
    } finally {
      submit.disabled = false;
    }
  });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(preparedText);
      status.textContent = "Текст скопирован. Вставьте его в новое письмо и приложите файлы.";
    } catch {
      status.textContent = "Не удалось скопировать текст. Откройте скачанный черновик в почтовой программе.";
    }
  });
})();
