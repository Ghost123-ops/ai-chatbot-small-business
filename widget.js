/*
 * AI чат widget за малък бизнес — лек прототип (демо)
 *
 * Вграждане в сайт (един ред преди </body>):
 *   <script src="widget.js"></script>
 *
 * Данните за бизнеса се сменят в обекта BUSINESS по-долу
 * или отвън, преди зареждане на скрипта:
 *   <script>window.BUSINESS_CONFIG = { name: "Моят бизнес", ... };</script>
 *   <script src="widget.js"></script>
 *
 * Заявки (име+телефон): задайте window.BUSINESS_CONFIG.leadEndpoint
 * с адрес на ВАШ сървър и заявката се праща с fetch POST (JSON).
 * Без leadEndpoint заявката се пази само в localStorage (демо).
 * Никога не слагайте тайни ключове в браузъра.
 *
 * ДВА РЕЖИМА:
 * 1) Демо (за тест на потенциални клиенти): без apiBase — отговори
 *    с ключови думи и FAQ, заявки само в localStorage.
 * 2) Пълна версия v2: задайте преди скрипта
 *      window.BUSINESS_CONFIG = {
 *        apiBase: "https://вашия-сървър.example.com",
 *        businessId: "barbershop-stil"
 *      };
 *    Тогава чатът минава през POST {apiBase}/api/chat (истински AI
 *    на сървъра), а заявките — през POST {apiBase}/api/lead.
 *    Ако сървърът не отговори, widget-ът сам минава на демо отговорите.
 *    AI ключът стои само на сървъра, никога в браузъра. Виж DEPLOY.md.
 */
(function () {
  "use strict";

  var DEFAULT_BUSINESS = {
    name: "Барбършоп „Стил“",
    tagline: "Мъжко подстригване и бръснене в Бургас",
    greeting:
      "Здравейте! Аз съм виртуалният асистент на Барбършоп „Стил“. " +
      "Мога да помогна с цени, работно време и запазване на час. Какво ви интересува?",
    phone: "+359 88 000 0000",
    address: "гр. Бургас, ул. „Александровска“ 1 (примерен адрес)",
    workingHours: "Понеделник – Събота: 09:00 – 19:00\nНеделя: почивен ден",
    services: [
      { name: "Мъжко подстригване", price: "25 лв." },
      { name: "Подстригване + брада", price: "35 лв." },
      { name: "Оформяне на брада", price: "15 лв." },
      { name: "Детско подстригване", price: "20 лв." }
    ],
    leadEndpoint: "", // напр. "https://example.com/api/leads" — празно = само localStorage
    apiBase: "", // v2: адрес на сървъра, напр. "https://chat.example.com" — празно = демо режим
    businessId: "", // v2: кой бизнес обслужва този widget (от server/businesses.json)
    faq: [
      {
        keywords: ["паркинг", "паркира"],
        answer: "Наблизо има платен паркинг, а в околните улици често се намират свободни места."
      },
      {
        keywords: ["карта", "плащане", "плащам", "кеш", "в брой"],
        answer: "Приемаме плащане в брой и с банкова карта."
      },
      {
        keywords: ["деца", "детско", "дете"],
        answer: "Да, подстригваме и деца. Детското подстригване е 20 лв."
      }
    ]
  };

  var BUSINESS = Object.assign({}, DEFAULT_BUSINESS, window.BUSINESS_CONFIG || {});

  var state = {
    open: false,
    greeted: false,
    leadStep: null, // null | "name" | "phone"
    lead: {},
    history: [] // за AI сървъра: [{role:"user"|"assistant", content:"..."}]
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function normalize(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[?!.,;:„“"']/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function containsAny(text, words) {
    return words.some(function (w) { return text.indexOf(w) !== -1; });
  }

  function servicesText() {
    var lines = BUSINESS.services.map(function (s) {
      return "• " + s.name + " — " + s.price;
    });
    return "Ето нашите услуги и цени:\n" + lines.join("\n");
  }

  /*
   * Локални (демо) отговори с ключови думи. В пълната версия v2
   * те служат и като резервен вариант, ако сървърът не отговори.
   */
  function getBotReply(rawText) {
    var text = normalize(rawText);

    // Lead capture flow: чакаме име, после телефон.
    if (state.leadStep === "name") {
      state.lead.name = rawText.trim();
      state.leadStep = "phone";
      return { text: "Благодаря, " + state.lead.name + "! А на кой телефон да ви се обадим за потвърждение?" };
    }
    if (state.leadStep === "phone") {
      state.lead.phone = rawText.trim();
      state.leadStep = null;
      saveLead(state.lead);
      var name = state.lead.name;
      state.lead = {};
      return {
        text:
          "Готово, " + name + "! Записах заявката ви. Ще ви се обадим на " +
          "посочения телефон, за да потвърдим часа. Ако е спешно, звъннете ни на " +
          BUSINESS.phone + "."
      };
    }

    // FAQ от конфигурацията.
    for (var i = 0; i < BUSINESS.faq.length; i++) {
      if (containsAny(text, BUSINESS.faq[i].keywords)) {
        return { text: BUSINESS.faq[i].answer };
      }
    }

    if (containsAny(text, ["час", "запаз", "резервац", "запис", "свободен", "свободни"])) {
      state.leadStep = "name";
      return {
        text:
          "С удоволствие! За да запазя час, първо ми кажете вашето име. " +
          "(За демото данните се пазят само в този браузър.)"
      };
    }
    if (containsAny(text, ["цена", "цени", "колко струва", "колко е", "тариф"])) {
      return { text: servicesText() };
    }
    if (containsAny(text, ["работно време", "работи", "отворено", "затворено", "до колко", "от колко"])) {
      return { text: "Работим:\n" + BUSINESS.workingHours };
    }
    if (containsAny(text, ["адрес", "къде", "намирате", "локация", "карта"])) {
      return { text: "Намираме се на адрес: " + BUSINESS.address };
    }
    if (containsAny(text, ["услуг", "предлагате", "правите", "подстригване", "брада", "бръснене"])) {
      return { text: servicesText() };
    }
    if (containsAny(text, ["телефон", "обаждане", "звънна", "контакт"])) {
      return { text: "Можете да ни се обадите на " + BUSINESS.phone + "." };
    }
    if (containsAny(text, ["човек", "оператор", "служител", "реален"])) {
      return {
        text:
          "Разбира се — прехвърлям ви към човек от екипа. В истинската версия " +
          "разговорът отива във входящата кутия на бизнеса (напр. Chatwoot). " +
          "За бърз контакт: " + BUSINESS.phone + "."
      };
    }
    if (containsAny(text, ["здравей", "здрасти", "добър ден", "добро утро", "добър вечер"])) {
      return { text: BUSINESS.greeting };
    }
    if (containsAny(text, ["благодаря", "мерси"])) {
      return { text: "Моля! Ако имате друг въпрос, питайте спокойно." };
    }

    // Fallback: не разбрахме — предлагаме lead capture / човек.
    return {
      text:
        "Извинете, не съм сигурен, че разбрах. Мога да помогна с цени, " +
        "работно време, адрес и запазване на час. Ако искате човек от екипа " +
        "да ви се обади, напишете „запази час“ или звъннете на " + BUSINESS.phone + "."
    };
  }

  function saveLead(lead) {
    var payload = {
      name: lead.name || "",
      phone: lead.phone || "",
      business: BUSINESS.name,
      source: "website-chat-widget",
      createdAt: new Date().toISOString()
    };
    // Винаги пазим локално копие за демото/при грешка в мрежата.
    try {
      var key = "ai-chatbot-leads";
      var leads = JSON.parse(localStorage.getItem(key) || "[]");
      leads.push(payload);
      localStorage.setItem(key, JSON.stringify(leads));
    } catch (e) { /* localStorage може да е недостъпен */ }
    // Ако е зададен leadEndpoint, пращаме към сървъра на бизнеса.
    if (BUSINESS.leadEndpoint && window.fetch) {
      window.fetch(BUSINESS.leadEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).catch(function () { /* локалното копие остава */ });
    }
    // v2: заявката отива и към AI сървъра (/api/lead).
    if (BUSINESS.apiBase && window.fetch) {
      window.fetch(BUSINESS.apiBase.replace(/\/$/, "") + "/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: payload.name,
          phone: payload.phone,
          businessId: BUSINESS.businessId || undefined,
          message: "Заявка за час от чата на сайта"
        })
      }).catch(function () { /* локалното копие остава */ });
    }
    return payload;
  }

  // ---------- UI ----------
  var root, panel, messagesEl, inputEl, launcherEl;

  function addMessage(text, who) {
    var msg = el("div", "acw-msg acw-msg--" + who);
    msg.textContent = text;
    messagesEl.appendChild(msg);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return msg;
  }

  function addQuickReplies() {
    var wrap = el("div", "acw-quick");
    ["Цени", "Работно време", "Запази час", "Адрес"].forEach(function (label) {
      var btn = el("button", "acw-quick-btn", label);
      btn.type = "button";
      btn.addEventListener("click", function () { handleUserText(label); });
      wrap.appendChild(btn);
    });
    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function botRespond(userText) {
    var typing = addMessage("…", "bot");
    function show(text) {
      typing.textContent = text;
      messagesEl.scrollTop = messagesEl.scrollHeight;
      state.history.push({ role: "user", content: userText });
      state.history.push({ role: "assistant", content: text });
      if (state.history.length > 20) state.history = state.history.slice(-20);
    }
    // Запазването на час (име → телефон) винаги се води локално,
    // за да стигне заявката сигурно до /api/lead.
    var inLeadFlow = state.leadStep !== null ||
      containsAny(normalize(userText), ["запази час", "запазване на час"]);
    if (!BUSINESS.apiBase || !window.fetch || inLeadFlow) {
      setTimeout(function () { show(getBotReply(userText).text); }, 450);
      return;
    }
    // v2: истински AI през сървъра; при грешка — демо отговори.
    window.fetch(BUSINESS.apiBase.replace(/\/$/, "") + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: userText,
        history: state.history,
        businessId: BUSINESS.businessId || undefined
      })
    })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.reply) throw new Error("празен отговор");
        show(data.reply);
      })
      .catch(function () { show(getBotReply(userText).text); });
  }

  function handleUserText(text) {
    var clean = String(text || "").trim();
    if (!clean) return;
    addMessage(clean, "user");
    botRespond(clean);
  }

  function togglePanel(force) {
    state.open = typeof force === "boolean" ? force : !state.open;
    panel.classList.toggle("acw-panel--open", state.open);
    panel.setAttribute("aria-hidden", state.open ? "false" : "true");
    if (launcherEl) launcherEl.setAttribute("aria-expanded", state.open ? "true" : "false");
    if (state.open && !state.greeted) {
      state.greeted = true;
      addMessage(BUSINESS.greeting, "bot");
      addQuickReplies();
    }
    if (state.open) inputEl.focus();
    else if (launcherEl) launcherEl.focus();
  }

  function build() {
    root = el("div", "acw-root");

    panel = el("section", "acw-panel");
    panel.setAttribute("aria-label", "Чат с " + BUSINESS.name);
    panel.setAttribute("aria-hidden", "true");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");

    var header = el("header", "acw-header");
    var titleWrap = el("div", "acw-header-text");
    titleWrap.appendChild(el("div", "acw-title", BUSINESS.name));
    titleWrap.appendChild(el("div", "acw-subtitle", "Обикновено отговаряме веднага"));
    var closeBtn = el("button", "acw-close", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Затвори чата");
    closeBtn.addEventListener("click", function () { togglePanel(false); });
    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    messagesEl = el("div", "acw-messages");
    messagesEl.setAttribute("role", "log");
    messagesEl.setAttribute("aria-live", "polite");
    messagesEl.setAttribute("aria-label", "Съобщения в чата");

    var form = el("form", "acw-form");
    inputEl = el("input", "acw-input");
    inputEl.type = "text";
    inputEl.placeholder = "Напишете съобщение…";
    inputEl.setAttribute("aria-label", "Напишете съобщение");
    inputEl.setAttribute("autocomplete", "off");
    inputEl.setAttribute("enterkeyhint", "send");
    var sendBtn = el("button", "acw-send", "Изпрати");
    sendBtn.setAttribute("aria-label", "Изпрати съобщението");
    sendBtn.type = "submit";
    form.appendChild(inputEl);
    form.appendChild(sendBtn);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      handleUserText(inputEl.value);
      inputEl.value = "";
    });

    panel.appendChild(header);
    panel.appendChild(messagesEl);
    panel.appendChild(form);

    var launcher = el("button", "acw-launcher", "💬 Чат");
    launcherEl = launcher;
    launcher.type = "button";
    launcher.setAttribute("aria-label", "Отвори чата");
    launcher.setAttribute("aria-haspopup", "dialog");
    launcher.setAttribute("aria-expanded", "false");
    launcher.addEventListener("click", function () { togglePanel(); });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && state.open) togglePanel(false);
    });

    root.appendChild(panel);
    root.appendChild(launcher);
    document.body.appendChild(root);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }

  // За тестове и бъдеща интеграция.
  window.AIChatWidget = { getBotReply: getBotReply, saveLead: saveLead, BUSINESS: BUSINESS, _state: state };
})();
