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
 * Език: автоматично по страницата/браузъра (bg, en, de, es, fr, tr, ru);
 * форсиране: window.BUSINESS_CONFIG = { language: "en" };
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
      { name: "Мъжко подстригване", price: "13 €" },
      { name: "Подстригване + брада", price: "18 €" },
      { name: "Оформяне на брада", price: "8 €" },
      { name: "Детско подстригване", price: "10 €" }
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
        answer: "Да, подстригваме и деца. Детското подстригване е 10 €"
      }
    ]
  };

  var BUSINESS = Object.assign({}, DEFAULT_BUSINESS, window.BUSINESS_CONFIG || {});

  // ---------- Езици / Languages (bg, en, de, es, fr, tr, ru) ----------
  // Езикът се избира автоматично: BUSINESS_CONFIG.language (форсира) ->
  // език на страницата (<html lang>) -> език на браузъра -> en.
  var I18N = {
    bg: { greeting: "Здравейте! Аз съм виртуалният асистент на {name}. Мога да помогна с цени, работно време и запазване на час. Какво ви интересува?",
      quick: ["Цени", "Работно време", "Запази час", "Адрес"], placeholder: "Напишете съобщение…", send: "Изпрати",
      subtitle: "Обикновено отговаряме веднага", launcher: "💬 Чат", openChat: "Отвори чата", closeChat: "Затвори чата",
      chatWith: "Чат с {name}", messages: "Съобщения в чата",
      askName: "С удоволствие! За да запазя час, първо ми кажете вашето име. (За демото данните се пазят само в този браузър.)",
      askPhone: "Благодаря, {name}! А на кой телефон да ви се обадим за потвърждение?",
      booked: "Готово, {name}! Записах заявката ви. Ще ви се обадим на посочения телефон, за да потвърдим часа. Ако е спешно, звъннете ни на {phone}.",
      services: "Ето нашите услуги и цени:", hours: "Работим:", address: "Намираме се на адрес: {address}",
      phone: "Можете да ни се обадите на {phone}.",
      human: "Разбира се — прехвърлям ви към човек от екипа. В истинската версия разговорът отива във входящата кутия на бизнеса (напр. Chatwoot). За бърз контакт: {phone}.",
      thanks: "Моля! Ако имате друг въпрос, питайте спокойно.",
      fallback: "Извинете, не съм сигурен, че разбрах. Мога да помогна с цени, работно време, адрес и запазване на час. Ако искате човек от екипа да ви се обади, напишете „запази час“ или звъннете на {phone}.",
      leadMessage: "Заявка за час от чата на сайта" },
    en: { greeting: "Hello! I am the virtual assistant of {name}. I can help with prices, opening hours and booking an appointment. What would you like to know?",
      quick: ["Prices", "Opening hours", "Book appointment", "Address"], placeholder: "Type a message…", send: "Send",
      subtitle: "We usually reply right away", launcher: "💬 Chat", openChat: "Open chat", closeChat: "Close chat",
      chatWith: "Chat with {name}", messages: "Chat messages",
      askName: "With pleasure! To book an appointment, please tell me your name first. (In this demo your details stay in this browser only.)",
      askPhone: "Thank you, {name}! What phone number can we call to confirm?",
      booked: "Done, {name}! I saved your request. We will call you to confirm the appointment. If it is urgent, call us at {phone}.",
      services: "Here are our services and prices:", hours: "Our opening hours:", address: "You can find us at: {address}",
      phone: "You can call us at {phone}.",
      human: "Of course — I will pass you to a person on our team. In the full version the conversation goes to the business inbox (e.g. Chatwoot). For quick contact: {phone}.",
      thanks: "You are welcome! Feel free to ask anything else.",
      fallback: "Sorry, I am not sure I understood. I can help with prices, opening hours, address and booking. If you would like a person to call you, type \"book appointment\" or call {phone}.",
      leadMessage: "Appointment request from the website chat" },
    de: { greeting: "Hallo! Ich bin der virtuelle Assistent von {name}. Ich helfe mit Preisen, Öffnungszeiten und Terminbuchung. Was möchten Sie wissen?",
      quick: ["Preise", "Öffnungszeiten", "Termin buchen", "Adresse"], placeholder: "Nachricht schreiben…", send: "Senden",
      subtitle: "Wir antworten meist sofort", launcher: "💬 Chat", openChat: "Chat öffnen", closeChat: "Chat schließen",
      chatWith: "Chat mit {name}", messages: "Chatnachrichten",
      askName: "Gerne! Um einen Termin zu buchen, sagen Sie mir bitte zuerst Ihren Namen. (In der Demo bleiben Ihre Daten nur in diesem Browser.)",
      askPhone: "Danke, {name}! Unter welcher Telefonnummer können wir zur Bestätigung anrufen?",
      booked: "Erledigt, {name}! Ihre Anfrage ist gespeichert. Wir rufen Sie zur Bestätigung an. In dringenden Fällen: {phone}.",
      services: "Unsere Leistungen und Preise:", hours: "Unsere Öffnungszeiten:", address: "Sie finden uns hier: {address}",
      phone: "Sie erreichen uns unter {phone}.",
      human: "Natürlich — ich verbinde Sie mit einer Person aus unserem Team. Für schnellen Kontakt: {phone}.",
      thanks: "Gern geschehen! Fragen Sie ruhig weiter.",
      fallback: "Entschuldigung, das habe ich nicht ganz verstanden. Ich helfe mit Preisen, Öffnungszeiten, Adresse und Terminbuchung. Schreiben Sie \"Termin buchen\" oder rufen Sie {phone} an.",
      leadMessage: "Terminanfrage aus dem Website-Chat" },
    es: { greeting: "¡Hola! Soy el asistente virtual de {name}. Puedo ayudar con precios, horario y reservas. ¿Qué quiere saber?",
      quick: ["Precios", "Horario", "Reservar cita", "Dirección"], placeholder: "Escriba un mensaje…", send: "Enviar",
      subtitle: "Solemos responder enseguida", launcher: "💬 Chat", openChat: "Abrir chat", closeChat: "Cerrar chat",
      chatWith: "Chat con {name}", messages: "Mensajes del chat",
      askName: "¡Con gusto! Para reservar una cita, dígame primero su nombre. (En la demo sus datos quedan solo en este navegador.)",
      askPhone: "¡Gracias, {name}! ¿A qué teléfono podemos llamar para confirmar?",
      booked: "¡Listo, {name}! Guardé su solicitud. Le llamaremos para confirmar. Si es urgente, llame al {phone}.",
      services: "Nuestros servicios y precios:", hours: "Nuestro horario:", address: "Estamos en: {address}",
      phone: "Puede llamarnos al {phone}.",
      human: "Claro — le paso con una persona de nuestro equipo. Contacto rápido: {phone}.",
      thanks: "¡De nada! Pregunte lo que necesite.",
      fallback: "Perdón, no estoy seguro de haber entendido. Puedo ayudar con precios, horario, dirección y reservas. Escriba \"reservar cita\" o llame al {phone}.",
      leadMessage: "Solicitud de cita desde el chat del sitio" },
    fr: { greeting: "Bonjour ! Je suis l'assistant virtuel de {name}. Je peux aider avec les prix, les horaires et les rendez-vous. Que souhaitez-vous savoir ?",
      quick: ["Prix", "Horaires", "Prendre rendez-vous", "Adresse"], placeholder: "Écrivez un message…", send: "Envoyer",
      subtitle: "Nous répondons en général tout de suite", launcher: "💬 Chat", openChat: "Ouvrir le chat", closeChat: "Fermer le chat",
      chatWith: "Chat avec {name}", messages: "Messages du chat",
      askName: "Avec plaisir ! Pour prendre rendez-vous, dites-moi d'abord votre nom. (Dans la démo, vos données restent dans ce navigateur.)",
      askPhone: "Merci, {name} ! À quel numéro pouvons-nous appeler pour confirmer ?",
      booked: "C'est fait, {name} ! Votre demande est enregistrée. Nous vous appellerons pour confirmer. En cas d'urgence : {phone}.",
      services: "Nos services et prix :", hours: "Nos horaires :", address: "Vous nous trouverez à : {address}",
      phone: "Vous pouvez nous appeler au {phone}.",
      human: "Bien sûr — je vous passe une personne de notre équipe. Contact rapide : {phone}.",
      thanks: "Avec plaisir ! N'hésitez pas à poser d'autres questions.",
      fallback: "Pardon, je ne suis pas sûr d'avoir compris. Je peux aider avec les prix, les horaires, l'adresse et les rendez-vous. Écrivez \"prendre rendez-vous\" ou appelez le {phone}.",
      leadMessage: "Demande de rendez-vous depuis le chat du site" },
    tr: { greeting: "Merhaba! Ben {name} sanal asistanıyım. Fiyatlar, çalışma saatleri ve randevu konusunda yardımcı olabilirim. Ne öğrenmek istersiniz?",
      quick: ["Fiyatlar", "Çalışma saatleri", "Randevu al", "Adres"], placeholder: "Mesaj yazın…", send: "Gönder",
      subtitle: "Genellikle hemen cevap veririz", launcher: "💬 Sohbet", openChat: "Sohbeti aç", closeChat: "Sohbeti kapat",
      chatWith: "{name} ile sohbet", messages: "Sohbet mesajları",
      askName: "Memnuniyetle! Randevu almak için önce adınızı söyler misiniz? (Demoda bilgileriniz yalnızca bu tarayıcıda kalır.)",
      askPhone: "Teşekkürler, {name}! Onay için hangi telefondan arayalım?",
      booked: "Tamamdır, {name}! Talebinizi kaydettim. Onay için sizi arayacağız. Acilse bizi arayın: {phone}.",
      services: "Hizmetlerimiz ve fiyatlarımız:", hours: "Çalışma saatlerimiz:", address: "Adresimiz: {address}",
      phone: "Bizi {phone} numarasından arayabilirsiniz.",
      human: "Elbette — sizi ekibimizden bir kişiye bağlıyorum. Hızlı iletişim: {phone}.",
      thanks: "Rica ederim! Başka sorunuz varsa çekinmeyin.",
      fallback: "Üzgünüm, tam anlayamadım. Fiyatlar, çalışma saatleri, adres ve randevu konusunda yardımcı olabilirim. \"Randevu al\" yazın veya {phone} numarasını arayın.",
      leadMessage: "Web sitesi sohbetinden randevu talebi" },
    ru: { greeting: "Здравствуйте! Я виртуальный помощник {name}. Могу помочь с ценами, часами работы и записью. Что вы хотите узнать?",
      quick: ["Цены", "Часы работы", "Записаться", "Адрес"], placeholder: "Напишите сообщение…", send: "Отправить",
      subtitle: "Обычно отвечаем сразу", launcher: "💬 Чат", openChat: "Открыть чат", closeChat: "Закрыть чат",
      chatWith: "Чат с {name}", messages: "Сообщения чата",
      askName: "С удовольствием! Чтобы записаться, сначала скажите ваше имя. (В демо данные остаются только в этом браузере.)",
      askPhone: "Спасибо, {name}! На какой телефон позвонить для подтверждения?",
      booked: "Готово, {name}! Я сохранил вашу заявку. Мы позвоним для подтверждения. Если срочно, звоните: {phone}.",
      services: "Наши услуги и цены:", hours: "Часы работы:", address: "Наш адрес: {address}",
      phone: "Вы можете позвонить нам: {phone}.",
      human: "Конечно — передаю вас человеку из нашей команды. Быстрый контакт: {phone}.",
      thanks: "Пожалуйста! Спрашивайте, если есть ещё вопросы.",
      fallback: "Извините, я не уверен, что понял. Могу помочь с ценами, часами работы, адресом и записью. Напишите «записаться» или позвоните: {phone}.",
      leadMessage: "Заявка на запись из чата сайта" }
  };

  function detectLanguage() {
    var candidates = [
      BUSINESS.language,
      document.documentElement && document.documentElement.lang,
      navigator.language,
      (navigator.languages && navigator.languages[0])
    ];
    for (var i = 0; i < candidates.length; i++) {
      var code = String(candidates[i] || "").toLowerCase().slice(0, 2);
      if (I18N[code]) return code;
    }
    return "en";
  }
  var LANG = detectLanguage();
  var T = I18N[LANG];
  function t(key, vars) {
    var text = T[key] || I18N.en[key] || key;
    vars = vars || {};
    vars.name = vars.name || BUSINESS.name;
    vars.phone = vars.phone || BUSINESS.phone;
    vars.address = vars.address || BUSINESS.address;
    return text.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
  }
  // Поздрав: ако бизнесът е задал собствен greeting в config, ползваме него;
  // иначе — преведения шаблон на избрания език.
  var GREETING = (window.BUSINESS_CONFIG && window.BUSINESS_CONFIG.greeting)
    ? BUSINESS.greeting : t("greeting");


  var leadSubmitting=false; var state = {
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
    return words.some(function (w) {
      if (w === "book" || w === "booking" || w === "appointment" || w === "reserve") {
        return new RegExp("(^|[^a-z])" + w + "([^a-z]|$)").test(text);
      }
      return text.indexOf(w) !== -1;
    });
  }
  function isBooking(text){ return containsAny(text, BOOK_WORDS); }

  function servicesText() {
    var lines = BUSINESS.services.map(function (s) {
      return "• " + s.name + " — " + s.price;
    });
    return t("services") + "\n" + lines.join("\n");
  }

  /*
   * Локални (демо) отговори с ключови думи. В пълната версия v2
   * те служат и като резервен вариант, ако сървърът не отговори.
   */
  var BOOK_WORDS = ["час", "запаз", "резервац", "запис", "свободен", "свободни",
    "book", "booking", "appointment", "reserve", "termin", "buchen", "reservar",
    "cita", "rendez-vous", "rendez vous", "réserver", "randevu", "записаться", "запись"];

  function getBotReply(rawText) {
    var text = normalize(rawText);

    // Lead capture flow: чакаме име, после телефон.
    if (state.leadStep === "name") {
      state.lead.name = rawText.trim();
      state.leadStep = "phone";
      return { text: t("askPhone", { name: state.lead.name }) };
    }
    if (state.leadStep === "phone") {
      state.lead.phone = rawText.trim();
      state.leadStep = null;
      var leadCopy = {name: state.lead.name, phone: state.lead.phone};
      state.lead = {};
      return { text: t("booked", { name: leadCopy.name }), lead: leadCopy };
    }

    // FAQ от конфигурацията.
    for (var i = 0; i < BUSINESS.faq.length; i++) {
      if (containsAny(text, BUSINESS.faq[i].keywords)) {
        return { text: BUSINESS.faq[i].answer };
      }
    }

    if (containsAny(text, BOOK_WORDS)) {
      state.leadStep = "name";
      return { text: t("askName") };
    }
    if (containsAny(text, ["цена", "цени", "колко струва", "колко е", "тариф", "price", "prices", "how much", "cost", "preis", "preise", "was kostet", "precio", "precios", "cuanto cuesta", "cuánto cuesta", "prix", "combien", "fiyat", "ne kadar", "цена", "цены", "сколько стоит"])) {
      return { text: servicesText() };
    }
    if (containsAny(text, ["работно време", "работи", "отворено", "затворено", "до колко", "от колко", "opening hours", "open", "close", "hours", "öffnungszeiten", "offen", "geöffnet", "horario", "abierto", "horaires", "ouvert", "çalışma saatleri", "açık", "часы работы", "открыто", "работаете"])) {
      return { text: t("hours") + "\n" + BUSINESS.workingHours };
    }
    if (containsAny(text, ["адрес", "къде", "намирате", "локация", "address", "where", "location", "adresse", "wo ", "dirección", "direccion", "donde", "dónde", "où", "adres", "nerede", "адрес", "где"])) {
      return { text: t("address") };
    }
    if (containsAny(text, ["услуг", "предлагате", "правите", "подстригване", "брада", "бръснене", "service", "services", "haircut", "beard", "leistung", "leistungen", "servicio", "servicios", "prestation", "hizmet", "услуги", "стрижка"])) {
      return { text: servicesText() };
    }
    if (containsAny(text, ["телефон", "обаждане", "звънна", "контакт", "phone", "call", "contact", "telefon", "anrufen", "teléfono", "telefono", "llamar", "téléphone", "appeler", "telefon", "ara", "телефон", "позвонить", "контакт"])) {
      return { text: t("phone") };
    }
    if (containsAny(text, ["човек", "оператор", "служител", "реален", "human", "person", "agent", "mensch", "mitarbeiter", "persona", "humano", "humain", "personne", "insan", "yetkili", "человек", "оператор"])) {
      return { text: t("human") };
    }
    if (containsAny(text, ["здравей", "здрасти", "добър ден", "добро утро", "добър вечер", "hello", "hi", "hey", "hallo", "guten tag", "hola", "buenos", "bonjour", "salut", "merhaba", "selam", "здравствуйте", "привет", "добрый день"])) {
      return { text: GREETING };
    }
    if (containsAny(text, ["благодаря", "мерси", "thank", "thanks", "danke", "gracias", "merci", "teşekkür", "tesekkur", "спасибо"])) {
      return { text: t("thanks") };
    }

    // Fallback: не разбрахме — предлагаме lead capture / човек.
    return { text: t("fallback") };
  }

  function saveLead(lead) {
    if (leadSubmitting) return Promise.reject(new Error("duplicate"));
    var name=(lead.name||"").trim(), phone=(lead.phone||"").trim();
    if (name.length<2 || phone.replace(/[^0-9+]/g,"").length<7) return Promise.reject(new Error("validation"));
    leadSubmitting=true;
    var url = BUSINESS.leadEndpoint || (BUSINESS.apiBase ? BUSINESS.apiBase.replace(/\/$/,"")+"/api/lead" : "");
    if (!url || !window.fetch) { leadSubmitting=false; return Promise.reject(new Error("no endpoint")); }
    var payload = BUSINESS.leadEndpoint ? {name:name,phone:phone,business:BUSINESS.name,source:"website-chat-widget",createdAt:new Date().toISOString()} : {name:name,phone:phone,businessId:BUSINESS.businessId||undefined,message:t("leadMessage"),language:LANG};
    return window.fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})
      .then(function(r){ if(!r.ok) throw new Error("http "+r.status); return r; })
      .finally(function(){ leadSubmitting=false; });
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
    T.quick.forEach(function (label) {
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
      containsAny(normalize(userText), BOOK_WORDS);
    if (!BUSINESS.apiBase || !window.fetch || inLeadFlow) {
      setTimeout(function () {
        var r = getBotReply(userText);
        if (r.lead) {
          saveLead(r.lead).then(function(){ show(r.text); }).catch(function(){ show("Заявката не беше изпратена. Моля, опитайте отново или се обадете. / Request failed, please retry."); state.leadStep="name"; });
        } else show(r.text);
      }, 450);
      return;
    }
    // v2: истински AI през сървъра; при грешка — демо отговори.
    window.fetch(BUSINESS.apiBase.replace(/\/$/, "") + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: userText,
        language: LANG,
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
      addMessage(GREETING, "bot");
      addQuickReplies();
    }
    if (state.open) inputEl.focus();
    else if (launcherEl) launcherEl.focus();
  }

  function build() {
    root = el("div", "acw-root");

    panel = el("section", "acw-panel");
    panel.setAttribute("aria-label", t("chatWith"));
    panel.setAttribute("aria-hidden", "true");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");

    var header = el("header", "acw-header");
    var titleWrap = el("div", "acw-header-text");
    titleWrap.appendChild(el("div", "acw-title", BUSINESS.name));
    titleWrap.appendChild(el("div", "acw-subtitle", T.subtitle));
    var closeBtn = el("button", "acw-close", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", T.closeChat);
    closeBtn.addEventListener("click", function () { togglePanel(false); });
    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    messagesEl = el("div", "acw-messages");
    messagesEl.setAttribute("role", "log");
    messagesEl.setAttribute("aria-live", "polite");
    messagesEl.setAttribute("aria-label", T.messages);

    var form = el("form", "acw-form");
    inputEl = el("input", "acw-input");
    inputEl.type = "text";
    inputEl.placeholder = T.placeholder;
    inputEl.setAttribute("aria-label", T.placeholder);
    inputEl.setAttribute("autocomplete", "off");
    inputEl.setAttribute("enterkeyhint", "send");
    var sendBtn = el("button", "acw-send", T.send);
    sendBtn.setAttribute("aria-label", T.send);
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

    var launcher = el("button", "acw-launcher", T.launcher);
    launcherEl = launcher;
    launcher.type = "button";
    launcher.setAttribute("aria-label", T.openChat);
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
  window.AIChatWidget = { getBotReply: getBotReply, saveLead: saveLead, BUSINESS: BUSINESS, language: LANG, _state: state };
})();
