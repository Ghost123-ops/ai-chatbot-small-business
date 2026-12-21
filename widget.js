/*
 * Volt AI Chatbot за малък бизнес — лек, вграждаем чат (демо + пълна версия)
 *
 * Вграждане в сайт (един ред преди </body>):
 *   <script src="widget.js"></script>
 *
 * Данните за бизнеса се сменят в обекта BUSINESS по-долу
 * или отвън, преди зареждане на скрипта:
 *   <script>window.BUSINESS_CONFIG = { name: "Моят бизнес", ... };</script>
 *   <script src="widget.js"></script>
 *
 * Език: автоматично по страницата/браузъра (bg, en, de, es, fr, tr, ru, ko);
 * форсиране: window.BUSINESS_CONFIG = { language: "en" };
 *
 * Заявки (име+телефон+опционален имейл за автоматично потвърждение): задайте window.BUSINESS_CONFIG.leadEndpoint
 * с адрес на ВАШ сървър и заявката се праща с fetch POST (JSON).
 * Без leadEndpoint заявката се пази само в localStorage (демо).
 * Никога не слагайте тайни ключове в браузъра.
 *
 * ЕТАП 2 (16.12.2026) — нови полета в BUSINESS_CONFIG:
 *   bookingUrl: "https://cal.com/..." — онлайн резервация (Cal.com/Calendly);
 *     при намерение за час линкът се предлага в чата; празно = само телефон.
 *   assistantName / logoText / primaryColor — бяла марка: име на асистента,
 *     текст-лого и цвят на бизнеса; никъде няма чужда марка или надпис „задвижвано от".
 *   proactiveText / proactiveDelayMs — проактивна подкана веднъж след
 *     ~20 сек (0 = изключена). templates/templates.js — пакети по занаят.
 *   Бутон „Говори с човек" — handoff заявка през същия lead механизъм.
 *
 * КРЪГ 3 (16.12.2026) — поправки от външен одит:
 *   bookingUrl вече се показва като истински кликаем бутон
 *     „📅 Запази час онлайн" (нов таб) под съобщението, не като текст с адрес.
 *   leadEmailEndpoint: "https://.../webhook/chatbot-lead-email" — когато
 *     клиентът даде имейл СЛЕД вече изпратената заявка, имейлът се праща
 *     с отделен fire-and-forget POST към този адрес (без втора заявка);
 *     празно = имейлът само се отбелязва локално, както преди.
 *
 * ДВА РЕЖИМА:
 * 1) Демо (за тест на потенциални клиенти): без apiBase — отговори
 *    с ключови думи и FAQ, заявки само в localStorage.
 * 2) Пълна версия v2: задайте преди скрипта
 *      window.BUSINESS_CONFIG = {
 *        apiBase: "https://вашия-сървър.example.com",
 *        businessId: "barbershop-stil", market: "bg", chatTimeoutMs: 20000
 *      };
 *    Тогава чатът минава през POST {apiBase}/api/chat (истински AI
 *    на сървъра), а заявките — през POST {apiBase}/api/lead.
 *    При timeout/грешка от Gemini widget-ът показва ясно съобщение за грешка (aiError).
 *    AI ключът стои само на сървъра, никога в браузъра. Към /api/chat се праща и businessContext (име, телефон, адрес,
 *    работно време, услуги, FAQ), така че AI получава данните на
 *    конкретния бизнес — вкл. корейското демо при language:"ko".
 */
(function () {
  "use strict";

  var DEFAULT_BUSINESS = {
    name: "Барбършоп „Стил“",
    tagline: "Мъжко подстригване и бръснене в Бургас",
    greeting:
      "Здравейте! Аз съм Volt AI Chatbot, виртуалният асистент на Барбършоп „Стил“. " +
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
    leadEmailEndpoint: "", // кръг 3: n8n webhook за имейл след заявката — празно = имейлът само се отбелязва
    unansweredEndpoint: "", // n8n webhook за неотговорени въпроси — празно = изключено (виж volt-top3-features)
    apiBase: "", // v2: адрес на сървъра, напр. "https://chat.example.com" — празно = демо режим
    businessId: "", // v2: кой бизнес обслужва този widget (идентификатор за частния backend)
    // Етап 2 (16.12.2026): резервация, бяла марка, проактивна подкана.
    // ПРИМЕРЕН Cal.com линк за демото — истинският бизнес слага своя
    // Cal.com/Calendly адрес; празно = само събиране на телефон, както преди.
    bookingUrl: "https://cal.com/example-volt-demo",
    assistantName: "", // бяла марка: име на асистента в поздрава; празно = "Volt AI Chatbot"
    logoText: "", // бяла марка: текст-лого в заглавието на чата; празно = името на бизнеса
    proactiveText: "", // проактивна подкана: собствен текст; празно = преведеният по подразбиране
    proactiveDelayMs: 20000, // проактивна подкана след ~20 сек; 0 = изключена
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
      },
      {
        keywords: ["доставка", "вкъщи", "до дома", "по домовете", "delivery"],
        answer: "Не предлагаме доставка до вкъщи — услугите ни са на място в салона. Заповядайте в работно време: понеделник – събота от 09:00 до 19:00."
      }
    ]
  };

  // Демо данните (барбършоп „Стил“) се ползват само когато страницата НЕ е
  // задала собствен бизнес (няма `name`). Иначе стартираме от празни данни,
  // за да не изтекат цени/FAQ/телефон на чужд бизнес в чата на клиента.
  var USER_CONFIG = window.BUSINESS_CONFIG || {};
  var IS_DEMO_DATA = !USER_CONFIG.name;
  var NEUTRAL_BUSINESS = {
    name: "", tagline: "", greeting: "", phone: "", address: "", workingHours: "",
    services: [], faq: [], leadEndpoint: "", leadEmailEndpoint: "", unansweredEndpoint: "", apiBase: "", businessId: "", primaryColor: "",
    bookingUrl: "", assistantName: "", logoText: "", proactiveText: "", proactiveDelayMs: 20000
  };
  var BUSINESS = Object.assign({}, IS_DEMO_DATA ? DEFAULT_BUSINESS : NEUTRAL_BUSINESS, USER_CONFIG);
  if (!IS_DEMO_DATA && window.console && console.warn) {
    ["phone", "workingHours"].forEach(function (k) {
      if (!BUSINESS[k]) console.warn("[AIChatWidget] BUSINESS_CONFIG." + k + " is missing");
    });
  }

  // ---------- Езици / Languages (bg, en, de, es, fr, tr, ru, ko) ----------
  // Езикът се избира автоматично: BUSINESS_CONFIG.language (форсира) ->
  // език на страницата (<html lang>) -> език на браузъра -> en.
  var I18N = {
    bg: { greeting: "Здравейте! Аз съм Volt AI Chatbot, виртуалният асистент на {name}. Мога да помогна с цени, работно време и запазване на час. Какво ви интересува?",
      quick: ["Цени", "Работно време", "Запази час", "Адрес"], placeholder: "Напишете съобщение…", send: "Изпрати",
      subtitle: "Обикновено отговаряме веднага", launcher: "💬 Чат", openChat: "Отвори чата", closeChat: "Затвори чата",
      chatWith: "Чат с {name}", messages: "Съобщения в чата",
      askName: "С удоволствие! За да запазя час, първо ми кажете вашето име.",
      askPhone: "Благодаря, {name}! А на кой телефон да ви се обадим за потвърждение?",
      booked: "Готово, {name}! Записах заявката ви. Ще ви се обадим на посочения телефон, за да потвърдим часа.[[ Ако е спешно, звъннете ни на {phone}.]]",
      services: "Ето нашите услуги и цени:", hours: "Работим:", address: "Намираме се на адрес: {address}",
      phone: "Можете да ни се обадите на {phone}.",
      human: "Разбира се — човек от екипа ще се свърже с вас.[[ Можете и да звъннете на {phone}.]] Как се казвате?",
      thanks: "Моля! Ако имате друг въпрос, питайте спокойно.",
      aiError: "Съжалявам, AI услугата (Gemini) се забави или върна грешка. Опитайте отново след малко или се свържете директно с бизнеса.", fallback: "Извинете, не съм сигурен, че разбрах. Мога да помогна с цени, работно време, адрес и запазване на час. Ако искате човек от екипа да ви се обади, напишете „запази час“[[ или звъннете на {phone}]].",
      leadFailed: "Изпращането не успя. Моля, напишете имейла си отново или „пропусни“, за да опитам пак[[ или се обадете на {phone}]].",
      consent: "Като въведете номера си, се съгласявате {business} да се свърже с вас във връзка със заявката.",
      badPhone: "Не мога да разпозная този телефон. Моля, въведете номер с поне 7 цифри, напр. +359 88 123 4567, или напишете „отказ“.",
      cancelled: "Добре, отказах заявката. Ако се нуждаете от нещо друго, питайте.",
      leadMessage: "Заявка за час от чата на сайта",       askEmail: "Благодаря! Ако искате автоматично потвърждение по имейл, напишете имейла си. Ако не — напишете „пропусни“.",       badEmail: "Този имейл не изглежда валиден. Моля, напишете валиден имейл, напр. ime@example.com, или „пропусни“.",       bookedEmail: "Готово, {name}! Записах заявката ви и ще изпратим потвърждение на {email}. Ще ви се обадим и на посочения телефон, за да потвърдим часа.[[ Ако е спешно, звъннете ни на {phone}.]]" },
    en: { greeting: "Hello! I am Volt AI Chatbot, the virtual assistant of {name}. I can help with prices, opening hours and booking an appointment. What would you like to know?",
      quick: ["Prices", "Opening hours", "Book appointment", "Address"], placeholder: "Type a message…", send: "Send",
      subtitle: "We usually reply right away", launcher: "💬 Chat", openChat: "Open chat", closeChat: "Close chat",
      chatWith: "Chat with {name}", messages: "Chat messages",
      askName: "With pleasure! To book an appointment, please tell me your name first.",
      askPhone: "Thank you, {name}! What phone number can we call to confirm?",
      booked: "Done, {name}! I saved your request. We will call you to confirm the appointment.[[ If it is urgent, call us at {phone}.]]",
      services: "Here are our services and prices:", hours: "Our opening hours:", address: "You can find us at: {address}",
      phone: "You can call us at {phone}.",
      human: "Of course — a person from our team will get in touch.[[ You can also call us at {phone}.]] What is your name?",
      thanks: "You are welcome! Feel free to ask anything else.",
      aiError: "Sorry, the AI service (Gemini) timed out or returned an error. Please try again in a moment or contact the business directly.", fallback: "Sorry, I am not sure I understood. I can help with prices, opening hours, address and booking. If you would like a person to call you, type \"book appointment\"[[ or call {phone}]].",
      leadFailed: "Sending failed. Please type your email again or \"skip\" so I can try again[[ or call {phone}]].",
      consent: "By entering your number you agree that {business} may contact you about this request.",
      badPhone: "I could not recognise that phone number. Please enter a number with at least 7 digits, or type \"cancel\".",
      cancelled: "Okay, I cancelled the request. Feel free to ask anything else.",
      leadMessage: "Appointment request from the website chat", askEmail: "Thank you! If you would like an automatic confirmation by email, please type your email address. If not, type \"skip\".", badEmail: "That email does not look valid. Please type a valid email, e.g. name@example.com, or \"skip\".", bookedEmail: "Done, {name}! I saved your request and we will send a confirmation to {email}. We will also call you to confirm the appointment.[[ If it is urgent, call us at {phone}.]]" },
    de: { greeting: "Hallo! Ich bin Volt AI Chatbot, der virtuelle Assistent von {name}. Ich helfe mit Preisen, Öffnungszeiten und Terminbuchung. Was möchten Sie wissen?",
      quick: ["Preise", "Öffnungszeiten", "Termin buchen", "Adresse"], placeholder: "Nachricht schreiben…", send: "Senden",
      subtitle: "Wir antworten meist sofort", launcher: "💬 Chat", openChat: "Chat öffnen", closeChat: "Chat schließen",
      chatWith: "Chat mit {name}", messages: "Chatnachrichten",
      askName: "Gerne! Um einen Termin zu buchen, sagen Sie mir bitte zuerst Ihren Namen.",
      askPhone: "Danke, {name}! Unter welcher Telefonnummer können wir zur Bestätigung anrufen?",
      booked: "Erledigt, {name}! Ihre Anfrage ist gespeichert. Wir rufen Sie zur Bestätigung an.[[ In dringenden Fällen: {phone}.]]",
      services: "Unsere Leistungen und Preise:", hours: "Unsere Öffnungszeiten:", address: "Sie finden uns hier: {address}",
      phone: "Sie erreichen uns unter {phone}.",
      human: "Natürlich — jemand aus unserem Team meldet sich bei Ihnen.[[ Sie können auch unter {phone} anrufen.]] Wie heißen Sie?",
      thanks: "Gern geschehen! Fragen Sie ruhig weiter.",
      aiError: "Entschuldigung, der KI-Dienst (Gemini) hat zu lange gebraucht oder einen Fehler gemeldet. Bitte versuchen Sie es gleich noch einmal oder kontaktieren Sie das Unternehmen direkt.", fallback: "Entschuldigung, das habe ich nicht ganz verstanden. Ich helfe mit Preisen, Öffnungszeiten, Adresse und Terminbuchung. Schreiben Sie \"Termin buchen\"[[ oder rufen Sie {phone} an]].",
      leadFailed: "Das Senden hat nicht geklappt. Bitte geben Sie Ihre E-Mail erneut ein oder schreiben Sie „überspringen“, damit ich es erneut versuche[[ oder rufen Sie {phone} an]].",
      consent: "Mit der Eingabe Ihrer Nummer stimmen Sie zu, dass {business} Sie wegen dieser Anfrage kontaktiert.",
      badPhone: "Diese Telefonnummer konnte ich nicht erkennen. Bitte geben Sie eine Nummer mit mindestens 7 Ziffern ein oder schreiben Sie \"abbrechen\".",
      cancelled: "In Ordnung, die Anfrage ist abgebrochen. Fragen Sie gern weiter.",
      leadMessage: "Terminanfrage aus dem Website-Chat", askEmail: "Danke! Wenn Sie eine automatische Bestätigung per E-Mail möchten, schreiben Sie bitte Ihre E-Mail-Adresse. Wenn nicht, schreiben Sie „überspringen“.", badEmail: "Diese E-Mail sieht nicht gültig aus. Bitte schreiben Sie eine gültige E-Mail, z. B. name@example.com, oder „überspringen“.", bookedEmail: "Erledigt, {name}! Ihre Anfrage ist gespeichert und wir senden eine Bestätigung an {email}. Wir rufen Sie auch zur Bestätigung an.[[ In dringenden Fällen: {phone}.]]" },
    es: { greeting: "¡Hola! Soy Volt AI Chatbot, el asistente virtual de {name}. Puedo ayudar con precios, horario y reservas. ¿Qué quiere saber?",
      quick: ["Precios", "Horario", "Reservar cita", "Dirección"], placeholder: "Escriba un mensaje…", send: "Enviar",
      subtitle: "Solemos responder enseguida", launcher: "💬 Chat", openChat: "Abrir chat", closeChat: "Cerrar chat",
      chatWith: "Chat con {name}", messages: "Mensajes del chat",
      askName: "¡Con gusto! Para reservar una cita, dígame primero su nombre.",
      askPhone: "¡Gracias, {name}! ¿A qué teléfono podemos llamar para confirmar?",
      booked: "¡Listo, {name}! Guardé su solicitud. Le llamaremos para confirmar.[[ Si es urgente, llame al {phone}.]]",
      services: "Nuestros servicios y precios:", hours: "Nuestro horario:", address: "Estamos en: {address}",
      phone: "Puede llamarnos al {phone}.",
      human: "Claro — una persona de nuestro equipo se pondrá en contacto.[[ También puede llamar al {phone}.]] ¿Cómo se llama?",
      thanks: "¡De nada! Pregunte lo que necesite.",
      aiError: "Perdón, el servicio de IA (Gemini) tardó demasiado o devolvió un error. Inténtelo de nuevo en un momento o contacte directamente con el negocio.", fallback: "Perdón, no estoy seguro de haber entendido. Puedo ayudar con precios, horario, dirección y reservas. Escriba \"reservar cita\"[[ o llame al {phone}]].",
      leadFailed: "No se pudo enviar. Escriba su email de nuevo u «omitir» para intentarlo otra vez[[ o llame al {phone}]].",
      consent: "Al escribir su número acepta que {business} le contacte en relación con esta solicitud.",
      badPhone: "No he reconocido ese teléfono. Escriba un número con al menos 7 dígitos o escriba \"cancelar\".",
      cancelled: "De acuerdo, he cancelado la solicitud. Pregunte lo que necesite.",
      leadMessage: "Solicitud de cita desde el chat del sitio", askEmail: "¡Gracias! Si quiere una confirmación automática por correo, escriba su email. Si no, escriba «omitir».", badEmail: "Ese email no parece válido. Escriba un email válido, p. ej. nombre@example.com, u «omitir».", bookedEmail: "¡Listo, {name}! Guardé su solicitud y le enviaremos una confirmación a {email}. También le llamaremos para confirmar.[[ Si es urgente, llame al {phone}.]]" },
    fr: { greeting: "Bonjour ! Je suis Volt AI Chatbot, l'assistant virtuel de {name}. Je peux aider avec les prix, les horaires et les rendez-vous. Que souhaitez-vous savoir ?",
      quick: ["Prix", "Horaires", "Prendre rendez-vous", "Adresse"], placeholder: "Écrivez un message…", send: "Envoyer",
      subtitle: "Nous répondons en général tout de suite", launcher: "💬 Chat", openChat: "Ouvrir le chat", closeChat: "Fermer le chat",
      chatWith: "Chat avec {name}", messages: "Messages du chat",
      askName: "Avec plaisir ! Pour prendre rendez-vous, dites-moi d'abord votre nom.",
      askPhone: "Merci, {name} ! À quel numéro pouvons-nous appeler pour confirmer ?",
      booked: "C'est fait, {name} ! Votre demande est enregistrée. Nous vous appellerons pour confirmer.[[ En cas d'urgence : {phone}.]]",
      services: "Nos services et prix :", hours: "Nos horaires :", address: "Vous nous trouverez à : {address}",
      phone: "Vous pouvez nous appeler au {phone}.",
      human: "Bien sûr — une personne de notre équipe vous contactera.[[ Vous pouvez aussi appeler le {phone}.]] Comment vous appelez-vous ?",
      thanks: "Avec plaisir ! N'hésitez pas à poser d'autres questions.",
      aiError: "Pardon, le service d'IA (Gemini) a expiré ou renvoyé une erreur. Réessayez dans un instant ou contactez directement l'entreprise.", fallback: "Pardon, je ne suis pas sûr d'avoir compris. Je peux aider avec les prix, les horaires, l'adresse et les rendez-vous. Écrivez \"prendre rendez-vous\"[[ ou appelez le {phone}]].",
      leadFailed: "L'envoi a échoué. Saisissez à nouveau votre e-mail ou « passer » pour réessayer[[ ou appelez le {phone}]].",
      consent: "En saisissant votre numéro, vous acceptez que {business} vous contacte au sujet de cette demande.",
      badPhone: "Je n'ai pas reconnu ce numéro. Saisissez un numéro d'au moins 7 chiffres ou écrivez \"annuler\".",
      cancelled: "D'accord, j'ai annulé la demande. N'hésitez pas à poser d'autres questions.",
      leadMessage: "Demande de rendez-vous depuis le chat du site", askEmail: "Merci ! Si vous souhaitez une confirmation automatique par e-mail, écrivez votre adresse e-mail. Sinon, écrivez « passer ».", badEmail: "Cet e-mail ne semble pas valide. Écrivez un e-mail valide, par ex. nom@example.com, ou « passer ».", bookedEmail: "C'est fait, {name} ! Votre demande est enregistrée et nous enverrons une confirmation à {email}. Nous vous appellerons aussi pour confirmer.[[ En cas d'urgence : {phone}.]]" },
    tr: { greeting: "Merhaba! Ben Volt AI Chatbot, {name} sanal asistanıyım. Fiyatlar, çalışma saatleri ve randevu konusunda yardımcı olabilirim. Ne öğrenmek istersiniz?",
      quick: ["Fiyatlar", "Çalışma saatleri", "Randevu al", "Adres"], placeholder: "Mesaj yazın…", send: "Gönder",
      subtitle: "Genellikle hemen cevap veririz", launcher: "💬 Sohbet", openChat: "Sohbeti aç", closeChat: "Sohbeti kapat",
      chatWith: "{name} ile sohbet", messages: "Sohbet mesajları",
      askName: "Memnuniyetle! Randevu almak için önce adınızı söyler misiniz?",
      askPhone: "Teşekkürler, {name}! Onay için hangi telefondan arayalım?",
      booked: "Tamamdır, {name}! Talebinizi kaydettim. Onay için sizi arayacağız.[[ Acilse bizi arayın: {phone}.]]",
      services: "Hizmetlerimiz ve fiyatlarımız:", hours: "Çalışma saatlerimiz:", address: "Adresimiz: {address}",
      phone: "Bizi {phone} numarasından arayabilirsiniz.",
      human: "Elbette — ekibimizden biri sizinle iletişime geçecek.[[ Bizi {phone} numarasından da arayabilirsiniz.]] Adınız nedir?",
      thanks: "Rica ederim! Başka sorunuz varsa çekinmeyin.",
      aiError: "Üzgünüm, yapay zekâ hizmeti (Gemini) zaman aşımına uğradı veya hata döndürdü. Lütfen birazdan tekrar deneyin ya da işletmeyle doğrudan iletişime geçin.", fallback: "Üzgünüm, tam anlayamadım. Fiyatlar, çalışma saatleri, adres ve randevu konusunda yardımcı olabilirim. \"Randevu al\" yazın[[ veya {phone} numarasını arayın]].",
      leadFailed: "Gönderilemedi. Tekrar denemem için lütfen e-postanızı tekrar yazın ya da \"geç\" yazın[[ veya {phone} numarasını arayın]].",
      consent: "Numaranızı yazarak {business} işletmesinin bu talep için sizinle iletişime geçmesini kabul etmiş olursunuz.",
      badPhone: "Bu telefon numarasını anlayamadım. Lütfen en az 7 haneli bir numara yazın ya da \"iptal\" yazın.",
      cancelled: "Tamam, talebi iptal ettim. Başka bir şey sorabilirsiniz.",
      leadMessage: "Web sitesi sohbetinden randevu talebi", askEmail: "Teşekkürler! E-posta ile otomatik onay almak isterseniz e-posta adresinizi yazın. İstemiyorsanız \"geç\" yazın.", badEmail: "Bu e-posta geçerli görünmüyor. Lütfen geçerli bir e-posta yazın, örn. ad@example.com, ya da \"geç\" yazın.", bookedEmail: "Tamamdır, {name}! Talebinizi kaydettim ve {email} adresine onay göndereceğiz. Onay için sizi ayrıca arayacağız.[[ Acilse bizi arayın: {phone}.]]" },
    ru: { greeting: "Здравствуйте! Я Volt AI Chatbot, виртуальный помощник {name}. Могу помочь с ценами, часами работы и записью. Что вы хотите узнать?",
      quick: ["Цены", "Часы работы", "Записаться", "Адрес"], placeholder: "Напишите сообщение…", send: "Отправить",
      subtitle: "Обычно отвечаем сразу", launcher: "💬 Чат", openChat: "Открыть чат", closeChat: "Закрыть чат",
      chatWith: "Чат с {name}", messages: "Сообщения чата",
      askName: "С удовольствием! Чтобы записаться, сначала скажите ваше имя.",
      askPhone: "Спасибо, {name}! На какой телефон позвонить для подтверждения?",
      booked: "Готово, {name}! Я сохранил вашу заявку. Мы позвоним для подтверждения.[[ Если срочно, звоните: {phone}.]]",
      services: "Наши услуги и цены:", hours: "Часы работы:", address: "Наш адрес: {address}",
      phone: "Вы можете позвонить нам: {phone}.",
      human: "Конечно — человек из нашей команды свяжется с вами.[[ Можно также позвонить: {phone}.]] Как вас зовут?",
      thanks: "Пожалуйста! Спрашивайте, если есть ещё вопросы.",
      aiError: "Извините, ИИ-сервис (Gemini) не ответил вовремя или вернул ошибку. Попробуйте ещё раз чуть позже или свяжитесь с бизнесом напрямую.", fallback: "Извините, я не уверен, что понял. Могу помочь с ценами, часами работы, адресом и записью. Напишите «записаться»[[ или позвоните: {phone}]].",
      leadFailed: "Не удалось отправить. Введите ваш email ещё раз или «пропустить», чтобы я попробовал снова[[ или позвоните: {phone}]].",
      consent: "Вводя номер, вы соглашаетесь, что {business} свяжется с вами по этой заявке.",
      badPhone: "Не удалось распознать номер. Введите номер минимум из 7 цифр или напишите «отмена».",
      cancelled: "Хорошо, заявка отменена. Спрашивайте, если нужно что-то ещё.",
      leadMessage: "Заявка на запись из чата сайта", askEmail: "Спасибо! Если хотите автоматическое подтверждение по почте, напишите ваш email. Если нет — напишите «пропустить».", badEmail: "Этот email выглядит недействительным. Напишите действительный email, напр. name@example.com, или «пропустить».", bookedEmail: "Готово, {name}! Я сохранил вашу заявку и мы отправим подтверждение на {email}. Мы также позвоним для подтверждения.[[ Если срочно, звоните: {phone}.]]" }, ko:{greeting:"안녕하세요! Volt AI Chatbot, {name}의 가상 도우미입니다. 가격, 영업시간, 예약에 대해 도와드릴 수 있습니다. 무엇을 알고 싶으신가요?", quick:["가격","영업시간","예약하기","주소"], placeholder:"메시지를 입력하세요…", send:"보내기", subtitle:"보통 바로 답변드립니다", launcher:"💬 채팅", openChat:"채팅 열기", closeChat:"채팅 닫기", chatWith:"{name} 채팅", messages:"채팅 메시지", askName:"네, 기꺼이 도와드리겠습니다! 예약을 위해 먼저 성함을 알려 주세요.", askPhone:"감사합니다, {name}님! 확인을 위해 어떤 전화번호로 연락드리면 될까요? (+82 10-1234-5678 형식도 가능합니다)", booked:"완료했습니다, {name}님! 요청을 저장했습니다. 확인을 위해 전화드리겠습니다.[[ 급하시면 {phone}(으)로 전화해 주세요.]]", services:"서비스와 가격은 다음과 같습니다:", hours:"영업시간:", address:"주소는 다음과 같습니다: {address}", phone:"{phone}(으)로 전화하실 수 있습니다.", human:"네, 물론입니다. 담당자가 연락드리겠습니다.[[ {phone}(으)로 전화하셔도 됩니다.]] 성함을 알려 주시겠어요?", thanks:"천만에요! 다른 궁금한 점이 있으시면 편하게 물어보세요.",aiError:"죄송합니다. AI 서비스(Gemini) 응답이 지연되거나 오류가 발생했습니다. 잠시 후 다시 시도하거나 사업장에 직접 문의해 주세요.", fallback:"죄송합니다. 잘 이해하지 못했습니다. 가격, 영업시간, 주소, 예약에 대해 도와드릴 수 있습니다. 담당자의 전화를 원하시면 \"예약하기\"라고 입력해 주세요[[ 또는 {phone}(으)로 전화해 주세요]].", leadFailed:"전송에 실패했습니다. 다시 시도할 수 있도록 이메일을 다시 입력하시거나 \"건너뛰기\"라고 입력해 주세요[[ 또는 {phone}(으)로 전화해 주세요]].", consent:"전화번호를 입력하시면 {business}에서 이 요청과 관련해 연락드리는 데 동의하시는 것입니다.", badPhone:"전화번호를 확인할 수 없습니다. +82 10-1234-5678처럼 최소 7자리 숫자로 입력하시거나 \"취소\"라고 입력해 주세요.", cancelled:"알겠습니다. 요청을 취소했습니다. 다른 궁금한 점이 있으시면 물어보세요.", leadMessage:"웹사이트 채팅을 통한 예약 요청", askEmail:"감사합니다! 이메일로 자동 확인을 받으시려면 이메일 주소를 입력해 주세요. 원하지 않으시면 \"건너뛰기\"라고 입력해 주세요.", badEmail:"이메일 주소가 올바르지 않은 것 같습니다. name@example.com처럼 올바른 이메일을 입력하시거나 \"건너뛰기\"라고 입력해 주세요.", bookedEmail:"완료했습니다, {name}님! 요청을 저장했고 {email}(으)로 확인 메일을 보내드리겠습니다. 확인을 위해 전화도 드리겠습니다.[[ 급하시면 {phone}(으)로 전화해 주세요.]]"}
  };


  // Допълнителни текстове (2026-12-16): отказ на съществуваща резервация,
  // отбелязан имейл след вече изпратена заявка, пропускане на имейла след
  // изпращане. В отделен блок, за да не се пипат големите редове по-горе.
  var EXTRA_I18N = {
    bg: { cancelReservation: "Разбирам — отказ на вече направена резервация не става през чата. Моля, обадете се на бизнеса[[ на {phone}]], за да откажете часа си.", emailNoted: "Благодаря! Отбелязах имейла ви {email}. Заявката ви вече е записана и ще ви се обадим на посочения телефон, за да потвърдим часа.", emailSaved: "Благодаря! Записах имейла ви {email} към заявката. Ще ви се обадим на посочения телефон, за да потвърдим часа.", emailSkipOk: "Добре — без потвърждение по имейл. Заявката ви вече е записана; ще ви се обадим на посочения телефон, за да потвърдим часа." },
    en: { cancelReservation: "I understand — cancelling an existing reservation cannot be done through this chat. Please call the business[[ at {phone}]] to cancel your appointment.", emailNoted: "Thank you! I noted your email {email}. Your request is already saved and we will call you to confirm the appointment.", emailSaved: "Thank you! I saved your email {email} to your request. We will call you to confirm the appointment.", emailSkipOk: "Okay — no email confirmation. Your request is already saved; we will call you to confirm the appointment." },
    de: { cancelReservation: "Verstanden — eine bestehende Reservierung kann nicht über diesen Chat storniert werden. Bitte rufen Sie das Unternehmen[[ unter {phone}]] an, um Ihren Termin abzusagen.", emailNoted: "Danke! Ich habe Ihre E-Mail {email} notiert. Ihre Anfrage ist bereits gespeichert; wir rufen Sie zur Bestätigung an.", emailSaved: "Danke! Ich habe Ihre E-Mail {email} zu Ihrer Anfrage gespeichert. Wir rufen Sie zur Bestätigung an.", emailSkipOk: "In Ordnung — keine E-Mail-Bestätigung. Ihre Anfrage ist bereits gespeichert; wir rufen Sie zur Bestätigung an." },
    es: { cancelReservation: "Entiendo: cancelar una reserva existente no se puede hacer desde este chat. Llame al negocio[[ al {phone}]] para cancelar su cita.", emailNoted: "¡Gracias! He anotado su email {email}. Su solicitud ya está guardada y le llamaremos para confirmar la cita.", emailSaved: "¡Gracias! Guardé su email {email} en su solicitud. Le llamaremos para confirmar la cita.", emailSkipOk: "De acuerdo: sin confirmación por email. Su solicitud ya está guardada; le llamaremos para confirmar la cita." },
    fr: { cancelReservation: "Je comprends — l'annulation d'une réservation existante ne peut pas se faire via ce chat. Veuillez appeler l'entreprise[[ au {phone}]] pour annuler votre rendez-vous.", emailNoted: "Merci ! J'ai noté votre e-mail {email}. Votre demande est déjà enregistrée et nous vous appellerons pour confirmer le rendez-vous.", emailSaved: "Merci ! J'ai enregistré votre e-mail {email} dans votre demande. Nous vous appellerons pour confirmer le rendez-vous.", emailSkipOk: "D'accord — pas de confirmation par e-mail. Votre demande est déjà enregistrée ; nous vous appellerons pour confirmer le rendez-vous." },
    tr: { cancelReservation: "Anlıyorum — mevcut bir rezervasyon bu sohbet üzerinden iptal edilemez. Randevunuzu iptal etmek için lütfen işletmeyi[[ {phone} numarasından]] arayın.", emailNoted: "Teşekkürler! E-postanızı ({email}) not aldım. Talebiniz zaten kaydedildi; randevuyu onaylamak için sizi arayacağız.", emailSaved: "Teşekkürler! E-postanızı ({email}) talebinize kaydettim. Randevuyu onaylamak için sizi arayacağız.", emailSkipOk: "Tamam — e-posta onayı yok. Talebiniz zaten kaydedildi; randevuyu onaylamak için sizi arayacağız." },
    ru: { cancelReservation: "Понимаю — отменить существующую запись через этот чат нельзя. Пожалуйста, позвоните в бизнес[[ по телефону {phone}]], чтобы отменить запись.", emailNoted: "Спасибо! Я отметил ваш email {email}. Ваша заявка уже сохранена, и мы позвоним для подтверждения.", emailSaved: "Спасибо! Я сохранил ваш email {email} в вашей заявке. Мы позвоним для подтверждения.", emailSkipOk: "Хорошо — без подтверждения по почте. Ваша заявка уже сохранена; мы позвоним для подтверждения." },
    ko: { cancelReservation: "이해합니다 — 기존 예약 취소는 이 채팅으로 할 수 없습니다. 예약을 취소하시려면 사업장[[ {phone}]](으)로 전화해 주세요.", emailNoted: "감사합니다! 이메일 {email}(을)를 기록했습니다. 요청은 이미 저장되었으며, 예약 확인을 위해 전화드리겠습니다.", emailSaved: "감사합니다! 이메일 {email}(을)를 요청에 저장했습니다. 예약 확인을 위해 전화드리겠습니다.", emailSkipOk: "알겠습니다 — 이메일 확인은 보내지 않습니다. 요청은 이미 저장되었으며, 예약 확인을 위해 전화드리겠습니다." }
  };
  Object.keys(EXTRA_I18N).forEach(function (lang) {
    if (!I18N[lang]) return;
    Object.keys(EXTRA_I18N[lang]).forEach(function (k) { I18N[lang][k] = EXTRA_I18N[lang][k]; });
  });

  // Етап 2 (16.12.2026): текстове за онлайн резервация (bookingUrl),
  // бутона „Говори с човек" (handoff) и проактивната подкана.
  var STAGE2_I18N = {
    bg: { bookOnline: "Ако предпочитате, запазете час онлайн — натиснете бутона:", bookOnlineBtn: "📅 Запази час онлайн", handoffBtn: "🙋 Говори с човек", handoffSent: "Готово! Уведомих собственика в Telegram току-що — човек от екипа ще се свърже с вас възможно най-скоро.[[ Ако е спешно, звъннете на {phone}.]]", handoffFailed: "Не успях да изпратя известието. Моля, опитайте отново[[ или звъннете на {phone}]].", handoffWillNotify: "Добре — щом оставите име и телефон, веднага уведомявам човек от екипа в Telegram.", proactive: "Здравейте! 👋 Мога да помогна с цени, работно време и запазване на час. Натиснете тук, за да започнем.", handoffMessage: "Клиент иска разговор с човек (от чата на сайта)" },
    en: { bookOnline: "If you prefer, book your appointment online — tap the button:", bookOnlineBtn: "📅 Book appointment online", handoffBtn: "🙋 Talk to a person", handoffSent: "Done! I just notified the owner on Telegram — someone from the team will contact you as soon as possible.[[ If it is urgent, call {phone}.]]", handoffFailed: "I could not send the notification. Please try again[[ or call {phone}]].", handoffWillNotify: "Okay — as soon as you leave your name and phone, I will notify a team member on Telegram right away.", proactive: "Hi there! 👋 I can help with prices, opening hours and booking. Tap here to start.", handoffMessage: "Customer wants to talk to a person (website chat)" },
    de: { bookOnline: "Wenn Sie möchten, buchen Sie Ihren Termin online — tippen Sie auf die Schaltfläche:", bookOnlineBtn: "📅 Termin online buchen", handoffBtn: "🙋 Mit einem Menschen sprechen", handoffSent: "Erledigt! Ich habe den Inhaber gerade per Telegram benachrichtigt — jemand aus dem Team meldet sich so bald wie möglich.[[ In dringenden Fällen: {phone}.]]", handoffFailed: "Die Benachrichtigung konnte nicht gesendet werden. Bitte versuchen Sie es erneut[[ oder rufen Sie {phone} an]].", handoffWillNotify: "In Ordnung — sobald Sie Name und Telefonnummer hinterlassen, benachrichtige ich sofort ein Teammitglied per Telegram.", proactive: "Hallo! 👋 Ich helfe mit Preisen, Öffnungszeiten und Terminbuchung. Tippen Sie hier, um zu starten.", handoffMessage: "Kunde möchte mit einem Menschen sprechen (Website-Chat)" },
    es: { bookOnline: "Si lo prefiere, reserve su cita en línea — toque el botón:", bookOnlineBtn: "📅 Reservar cita en línea", handoffBtn: "🙋 Hablar con una persona", handoffSent: "¡Listo! Acabo de avisar al propietario por Telegram: una persona del equipo se pondrá en contacto lo antes posible.[[ Si es urgente, llame al {phone}.]]", handoffFailed: "No pude enviar el aviso. Inténtelo de nuevo[[ o llame al {phone}]].", handoffWillNotify: "De acuerdo: en cuanto deje su nombre y teléfono, avisaré enseguida a una persona del equipo por Telegram.", proactive: "¡Hola! 👋 Puedo ayudar con precios, horario y reservas. Toque aquí para empezar.", handoffMessage: "El cliente quiere hablar con una persona (chat del sitio)" },
    fr: { bookOnline: "Si vous préférez, réservez en ligne — touchez le bouton :", bookOnlineBtn: "📅 Réserver en ligne", handoffBtn: "🙋 Parler à une personne", handoffSent: "C'est fait ! Je viens de prévenir le propriétaire sur Telegram — une personne de l'équipe vous contactera dès que possible.[[ En cas d'urgence : {phone}.]]", handoffFailed: "Je n'ai pas pu envoyer la notification. Réessayez[[ ou appelez le {phone}]].", handoffWillNotify: "D'accord — dès que vous laissez votre nom et votre téléphone, je préviens aussitôt une personne de l'équipe sur Telegram.", proactive: "Bonjour ! 👋 Je peux aider avec les prix, les horaires et les rendez-vous. Touchez ici pour commencer.", handoffMessage: "Le client veut parler à une personne (chat du site)" },
    tr: { bookOnline: "İsterseniz randevunuzu çevrimiçi alın — düğmeye dokunun:", bookOnlineBtn: "📅 Çevrimiçi randevu al", handoffBtn: "🙋 Bir insanla konuş", handoffSent: "Tamamdır! Sahibine az önce Telegram'dan bildirdim — ekibimizden biri en kısa sürede sizinle iletişime geçecek.[[ Acilse arayın: {phone}.]]", handoffFailed: "Bildirim gönderilemedi. Lütfen tekrar deneyin[[ veya {phone} numarasını arayın]].", handoffWillNotify: "Tamam — adınızı ve telefonunuzu bırakır bırakmaz ekibimizden birini Telegram üzerinden hemen bilgilendireceğim.", proactive: "Merhaba! 👋 Fiyatlar, çalışma saatleri ve randevu konusunda yardımcı olabilirim. Başlamak için buraya dokunun.", handoffMessage: "Müşteri bir insanla konuşmak istiyor (web sitesi sohbeti)" },
    ru: { bookOnline: "Если удобно, запишитесь онлайн — нажмите кнопку:", bookOnlineBtn: "📅 Записаться онлайн", handoffBtn: "🙋 Поговорить с человеком", handoffSent: "Готово! Я только что уведомил владельца в Telegram — человек из команды свяжется с вами как можно скорее.[[ Если срочно, звоните: {phone}.]]", handoffFailed: "Не удалось отправить уведомление. Попробуйте ещё раз[[ или позвоните: {phone}]].", handoffWillNotify: "Хорошо — как только вы оставите имя и телефон, я сразу уведомлю человека из команды в Telegram.", proactive: "Здравствуйте! 👋 Могу помочь с ценами, часами работы и записью. Нажмите здесь, чтобы начать.", handoffMessage: "Клиент хочет поговорить с человеком (чат на сайте)" },
    ko: { bookOnline: "원하시면 온라인으로 예약하세요 — 버튼을 눌러 주세요:", bookOnlineBtn: "📅 온라인으로 예약하기", handoffBtn: "🙋 담당자와 상담", handoffSent: "완료했습니다! 방금 소유자에게 Telegram으로 알렸습니다 — 담당자가 최대한 빨리 연락드리겠습니다.[[ 급하시면 {phone}(으)로 전화해 주세요.]]", handoffFailed: "알림을 보내지 못했습니다. 다시 시도해 주세요[[ 또는 {phone}(으)로 전화해 주세요]].", handoffWillNotify: "알겠습니다 — 이름과 전화번호를 남겨 주시면 바로 담당자에게 Telegram으로 알리겠습니다.", proactive: "안녕하세요! 👋 가격, 영업시간, 예약을 도와드릴 수 있습니다. 시작하려면 여기를 눌러 주세요.", handoffMessage: "고객이 담당자와 상담을 원합니다(웹사이트 채팅)" }
  };
  Object.keys(STAGE2_I18N).forEach(function (lang) {
    if (!I18N[lang]) return;
    Object.keys(STAGE2_I18N[lang]).forEach(function (k) { I18N[lang][k] = STAGE2_I18N[lang][k]; });
  });

  // Късите думи за отказ („стоп“, „stop“, „спри“, „stopp“) се търсят само
  // като ЦЕЛИ думи/токени — иначе фамилия като „Стопанов“ се приемаше за отказ.
  var SHORT_CANCEL_WORDS = ["стоп", "stop", "спри", "stopp"];
  function isCancel(text) {
    var tokens = text.split(" ");
    for (var i = 0; i < SHORT_CANCEL_WORDS.length; i++) {
      if (tokens.indexOf(SHORT_CANCEL_WORDS[i]) !== -1) return true;
    }
    var rest = CANCEL_WORDS.filter(function (w) { return SHORT_CANCEL_WORDS.indexOf(w) === -1; });
    return hasWord(text, rest);
  }

  // Отказ на ВЕЧЕ направена резервация — отделно от отказа на текущата заявка.
  var CANCEL_RESERVATION_WORDS = ["откажа резервацията", "откажи резервацията", "откажа часа", "откажи часа",
    "откажа записания час", "анулирам резервация", "анулирай резервацията", "отменям резервацията",
    "cancel my reservation", "cancel my booking", "cancel my appointment", "cancel the reservation", "cancel the booking"];
  function isCancelReservation(text) { return containsAny(text, CANCEL_RESERVATION_WORDS); }

  // Вади телефон от цяло изречение („моят номер е 0888123456“): търси се
  // последователност от 7–15 цифри с позволени разделители/плюс.
  function extractPhone(raw) {
    var s = String(raw || "");
    var m = s.match(/\+?\d[\d\s().\-]{5,}\d/);
    if (m) {
      var digits = m[0].replace(/\D/g, "");
      if (digits.length >= 7 && digits.length <= 15) return m[0].trim();
    }
    return validPhone(s) ? s.trim() : "";
  }

  // Отговор на въпрос за факт (FAQ, цени/услуги, работно време, адрес,
  // телефон на бизнеса) ПО ВРЕМЕ на заявка — без да се губи събраното.
  function inFlowFactReply(text) {
    for (var i = 0; i < BUSINESS.faq.length; i++) {
      if (containsAny(text, BUSINESS.faq[i].keywords)) return BUSINESS.faq[i].answer;
    }
    var info = [];
    if (BUSINESS.services.length && (hasWord(text, PRICE_WORDS) || hasWord(text, SERVICE_WORDS))) info.push(servicesText());
    if (BUSINESS.workingHours && hasWord(text, HOURS_WORDS)) info.push(t("hours") + "\n" + BUSINESS.workingHours);
    if (BUSINESS.address && hasWord(text, ADDRESS_WORDS)) info.push(t("address"));
    if (!info.length && BUSINESS.phone && hasWord(text, PHONE_WORDS)) info.push(t("phone"));
    return info.length ? info.join("\n\n") : null;
  }

  // Името, останало след изваждане на телефона от съобщение като
  // „Иван, номерът ми е 0888123456“; "" ако няма чисто име от 1–3 думи.
  function cleanNameText(raw, phoneStr) {
    var stop = ["номер", "номерът", "телефон", "телефонът", "ми", "е", "my", "number", "phone", "is", "the"];
    var words = String(raw).replace(phoneStr, " ").split(/\s+/).map(function (w) {
      return w.replace(/^[.,;:!?„“"']+|[.,;:!?„“"']+$/g, "");
    }).filter(function (w) { return w && stop.indexOf(w.toLowerCase()) === -1 && !/\d/.test(w); });
    return words.length >= 1 && words.length <= 3 ? words.join(" ") : "";
  }

  // Контекст на разговора до тук (за handoff заявката): последните до 6
  // разменени съобщения от историята към AI, съкратени до 1000 знака.
  function conversationContext() {
    var lines = state.history.slice(-6).map(function (h) {
      return (h.role === "user" ? "Клиент" : "Бот") + ": " + h.content;
    });
    return lines.join("\n").slice(0, 1000);
  }

  // Заявката се изпраща ВЕДНАГА щом има валиден телефон (bug: затварянето
  // на чата на въпроса за имейл губеше заявката). Имейлът остава опционален
  // следващ шаг, който НЕ създава втора заявка.
  function submitLeadAfterPhone() {
    var lead = { name: state.lead.name, phone: state.lead.phone, email: "" };
    state.lead = { name: lead.name, phone: lead.phone };
    state.leadSubmitted = true;
    // Етап 2: заявка „говори с човек" — същият lead механизъм, но с тип
    // human-handoff и контекста на разговора; без стъпка за имейл.
    if (state.handoff) {
      state.handoff = false;
      state.leadStep = null;
      lead.type = "human-handoff";
      lead.message = t("handoffMessage");
      lead.context = conversationContext();
      return { text: t("handoffSent"), lead: lead };
    }
    state.leadStep = "email"; state.emailTries = 0;
    return { text: t("booked", { name: lead.name }) + "\n\n" + t("askEmail"), lead: lead };
  }

  /* Език: config > браузър (напр. ko-KR -> ko) > страница > en. */ function detectLanguage() {
    var candidates = [
      BUSINESS.language,
      navigator.language,
      (navigator.languages && navigator.languages[0]) || "",
      document.documentElement && document.documentElement.lang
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
    vars.business = BUSINESS.name;
    vars.name = vars.name || BUSINESS.name;
    vars.phone = vars.phone || BUSINESS.phone;
    vars.address = vars.address || BUSINESS.address;
    vars.url = vars.url || BUSINESS.bookingUrl || "";
    // [[ ... ]] = незадължителен откъс; изпада, ако бизнесът няма телефон.
    text = text.replace(/\[\[([\s\S]*?)\]\]/g, function (m, inner) { return vars.phone ? inner : ""; });
    return text.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
  }
  // Поздрав: ако бизнесът е задал собствен greeting в config, ползваме него;
  // иначе — преведения шаблон на избрания език.
  var GREETING = (window.BUSINESS_CONFIG && window.BUSINESS_CONFIG.greeting)
    ? BUSINESS.greeting : t("greeting");
  // Бяла марка: ако бизнесът е задал assistantName, то заменя „Volt AI Chatbot"
  // в поздрава — клиентът вижда само марката на бизнеса.
  if (BUSINESS.assistantName) {
    GREETING = GREETING.replace(/Volt AI Chatbot/g, BUSINESS.assistantName);
  }


  var state = {
    open: false,
    greeted: false,
    leadStep: null, // null | "name" | "phone" | "email"
    lead: {},
    leadSubmitted: false, // заявката вече е изпратена (веднага след телефона)
    phoneTries: 0, emailTries: 0,
    handoff: false, // етап 2: текущата заявка е „говори с човек"
    proactiveShown: false, // етап 2: проактивната подкана е показана/затворена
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

  // Подниз навсякъде в текста — за FAQ ключовите думи на бизнеса.
  function containsAny(text, words) {
    return words.some(function (w) { return text.indexOf(w) !== -1; });
  }

  function isLetter(ch) { return ch.toLowerCase() !== ch.toUpperCase(); }

  // Съвпадение само в НАЧАЛОТО на дума (окончанията са свободни), за да не
  // се хващат случайни подниизове: "hi" в "this", "час" в "участие" и т.н.
  function hasWord(text, words) {
    return words.some(function (w) {
      var from = 0, idx;
      while ((idx = text.indexOf(w, from)) !== -1) {
        if (idx === 0 || !isLetter(text.charAt(idx - 1))) return true;
        from = idx + 1;
      }
      return false;
    });
  }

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
  // Внимание: голо "час" НЕ е ключова дума — "в колко часа отваряте?" е въпрос
  // за работно време, не заявка за час.
  var BOOK_WORDS = ["запаз", "запиш", "запис", "резервац", "резервир", "искам час",
    "свободен час", "свободни часове", "свободни ли", "час за ",
    "искам да дойда", "да дойда", "дойда утре", "iskam chas", "chas za", "iskam da doida", "zapisvam chas", "rezerviram",
    "book", "booking", "appointment", "reserve", "reservation", "termin", "buchen", "reservar",
    "cita", "rendez-vous", "rendez vous", "réserver", "randevu", "записаться", "запись", "записать", "예약", "예약하기"];
  // Само ясни фрази за "искам човек" — не голо "човек"/"human"/"person"/"agent"
  // ("група от 5 човека", "human hair extensions" не трябва да пускат обратно обаждане).
  var HUMAN_WORDS = ["оператор", "искам човек", "искам жив", "жив човек", "живо лице", "истински човек", "реален човек", "с човек", "със служител", "с представител",
    "want a human", "need a human", "talk to a human", "speak to a human", "talk with a human", "speak with a human", "to a human", "to a person", "real person", "real human",
    "live person", "live agent", "human agent", "representative", "operator", "talk to someone", "speak to someone", "speak with someone", "talk to somebody",
    "einen menschen", "mit einem menschen", "echten menschen", "einen mitarbeiter", "echte person", "mit einem mitarbeiter", "echten mitarbeiter", "mit jemandem",
    "hablar con una persona", "hablar con un humano", "hablar con alguien", "persona real", "agente humano", "con un humano", "con una persona", "con un agente", "operador",
    "parler à un humain", "parler à une personne", "parler à quelqu", "un humain", "une vraie personne", "un conseiller", "opérateur",
    "insanla", "insan istiyorum", "bir insan", "gerçek biri", "yetkili", "temsilci", "canlı destek", "biriyle",
    "хочу человека", "нужен человек", "живой человек", "живым человеком", "с человеком", "с сотрудником", "с кем-то", "с кем нибудь", "реальный человек",
    "상담원", "담당자", "사람과", "사람이랑", "사람하고", "직원과", "직원이랑", "직원하고"];
  var CANCEL_WORDS = ["отказ", "отказвам", "не искам", "спри", "стоп", "cancel", "stop", "never mind",
    "abbrechen", "stopp", "cancelar", "annuler", "iptal", "отмена", "отменить", "취소"];
  // Въпрос за работно време: отговаря се винаги локално от
  // BUSINESS.workingHours (в getBotReply), без AI/сървърна заявка.
  var HOURS_WORDS = [
    // само фрази за работно време; голи думи като "работи", "open", "close",
    // "до колко" хващаха въпроси като "как работи чатът" и "до колко дни е валиден ваучерът"
    "работно време", "до колко часа", "до колко работите", "до колко е отворено",
    "в колко часа", "колко часа работите", "кога работите", "кога отваряте", "кога затваряте",
    "отваряте", "затваряте", "отворено ли", "работите ли в неделя", "работите ли в събота",
    "opening hours", "opening times", "business hours", "closing time", "what time do you",
    "when do you open", "when do you close", "are you open",
    "öffnungszeiten", "wann öffnet", "wann schließt", "wann habt ihr geöffnet", "wann haben sie geöffnet",
    "horario", "a qué hora abren", "a qué hora cierran", "a que hora abren", "a que hora cierran",
    "horaires", "quelle heure", "à quelle heure", "heures d'ouverture",
    "çalışma saatleri", "saat kaçta", "kaçta açıl", "kaçta kapan",
    "часы работы", "график работы", "режим работы", "во сколько", "до скольки", "когда работаете", "영업시간", "영업 시간", "몇 시까지", "몇 시에 열", "몇시에 열", "몇시에열", "몇 시에 여", "몇시에 여", "몇 시에 닫", "몇시에 닫", "언제 열", "언제 여", "몇 시부터", "몇시부터", "문 여는 시간", "문 닫는 시간", "문 열어요", "오픈 시간", "몇 시 오픈", "몇시에 오픈"
  ];
  var PRICE_WORDS = ["가격", "얼마", "цена", "цени", "колко струва", "колко е", "тариф", "price", "prices", "how much", "cost", "preis", "preise", "was kostet", "precio", "precios", "cuanto cuesta", "cuánto cuesta", "prix", "combien", "fiyat", "ne kadar", "цены", "сколько стоит"];
  var SERVICE_WORDS = ["서비스", "헤어컷", "커트", "면도", "수염", "услуг", "предлагате", "правите", "подстригване", "брада", "бръснене", "service", "services", "haircut", "beard", "leistung", "leistungen", "servicio", "servicios", "prestation", "hizmet", "услуги", "стрижка"];
  var ADDRESS_WORDS = ["주소", "어디", "адрес", "къде", "намирате", "локация", "address", "where", "location", "adresse", "wo ", "dirección", "direccion", "donde", "dónde", "où", "adres", "nerede", "где"];
  var PHONE_WORDS = ["전화", "전화번호", "연락처", "телефон", "обаждане", "звънна", "контакт", "phone", "call", "contact", "telefon", "anrufen", "teléfono", "telefono", "llamar", "téléphone", "appeler", "ara", "позвонить"];
  var PHONE_MAX_TRIES = 3; var EMAIL_MAX_TRIES = 3; /* Опционален имейл: пропусни/skip/... на 8 езика = без имейл, заявката продължава. */ var SKIP_EMAIL_WORDS = ["пропусни", "пропускам", "пропуснете", "без имейл", "без email", "нямам имейл", "нямам", "не", "не благодаря", "не искам", "по-късно", "skip", "no", "none", "no email", "no thanks", "not now", "later", "pass", "no thank you", "überspringen", "überspring", "ueberspringen", "nein", "keine", "keine e-mail", "keine email", "ohne e-mail", "später", "omitir", "saltar", "sin correo", "sin email", "no gracias", "ahora no", "no quiero", "passer", "ignorer", "non", "sans e-mail", "sans email", "non merci", "pas maintenant", "geç", "atla", "hayır", "hayir", "e-postam yok", "eposta yok", "yok", "istemiyorum", "sonra", "пропустить", "пропусти", "нет", "без почты", "без email", "нет почты", "не надо", "позже", "건너뛰기", "건너뛰", "건너뛸게요", "없음", "없어요", "아니요", "이메일 없음", "나중에", "패스", "-"]; function isSkipEmail(raw) { var n = normalize(raw); if (SKIP_EMAIL_WORDS.indexOf(n) !== -1) return true;
    // Фрази, не само цели думи: „не искам имейл“, „нямам имейл“, „без имейл“,
    // "no email", "I don't want email" (normalize прави от апострофа интервал: "don t").
    var hasMailWord = n.indexOf("имейл") !== -1 || n.indexOf("email") !== -1 || n.indexOf("мейл") !== -1;
    if (n.indexOf("no email") !== -1) return true;
    if (hasMailWord && containsAny(n, ["не искам", "не желая", "без имейл", "без email", "без мейл", "нямам", "don t want", "do not want", "keine e-mail", "keine email"])) return true; var tokens = n.split(" "); return ["пропусни", "skip", "überspringen", "omitir", "saltar", "passer", "ignorer", "geç", "atla", "пропустить", "건너뛰기", "건너뛰"].some(function (w) { return tokens.indexOf(w) !== -1; }); } function validEmail(raw) { var email = String(raw || "").trim(); if (email.length < 6 || email.length > 254) return false; var parts = email.split("@"); if (parts.length !== 2 || !parts[0] || parts[0].length > 64 || parts[0].charAt(0) === "." || parts[0].slice(-1) === "." || email.indexOf("..") !== -1) return false; return /^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(email.replace(/ /g, "")) && email.indexOf(" ") === -1; } function extractEmail(raw) { var m = String(raw || "").match(/[^\s<>()[\]{}„“"']+@[^\s<>()[\]{}„“"']+/); return m ? m[0].replace(/[.,;:!?]+$/, "") : ""; }

  // Факти от конфигурацията на бизнеса (работно време, цени/услуги,
  // адрес, телефон, FAQ) се отговарят локално, без AI/сървърна заявка —
  // така демо данните на избрания език (напр. корейски услуги в 원 и
  // 영업시간) не се заменят от сървърните данни на друг бизнес.
  // Цена/услуга/адрес/телефон се отговарят локално само при КЪСИ въпроси (до 4 думи:
  // "Колко струва?", "Къде сте?", "Телефон"). По-дълги изречения ("Къде да намеря промоциите ви?",
  // "Can I call you tomorrow about a wedding?") отиват към AI, който получава същите данни през businessContext.
  function isShortQuestion(n) { return n.split(" ").filter(Boolean).length <= 4; }
  function wantsLocalFact(text) { var n = normalize(text), short = isShortQuestion(n);
    return (!!BUSINESS.workingHours && hasWord(n, HOURS_WORDS)) ||
      (short && !!BUSINESS.services.length && (hasWord(n, PRICE_WORDS) || hasWord(n, SERVICE_WORDS))) ||
      (short && !!BUSINESS.address && hasWord(n, ADDRESS_WORDS)) ||
      (short && !!BUSINESS.phone && hasWord(n, PHONE_WORDS)) ||
      BUSINESS.faq.some(function (f) { return containsAny(n, f.keywords); });
  }

  function wantsBooking(text) { return hasWord(normalize(text), BOOK_WORDS); }
  // Етап 2: валиден ли е онлайн адресът за резервация (само http/https).
  function hasBookingUrl() { return !!BUSINESS.bookingUrl && /^https?:\/\//.test(String(BUSINESS.bookingUrl)); }
  function wantsHuman(text) { return hasWord(normalize(text), HUMAN_WORDS); }
  function wantsHours(text) { return hasWord(normalize(text), HOURS_WORDS); }

  function isQuickLabel(text) {
    var n = normalize(text);
    return T.quick.some(function (label) { return normalize(label) === n; });
  }

  function leaveLeadFlow() { state.leadStep = null; state.lead = {}; state.leadSubmitted = false; state.phoneTries = 0; state.emailTries = 0; state.handoff = false; }

  // Дали съобщението по време на заявка е вход за стъпката (име/телефон),
  // или клиентът е питал нещо друго / иска да откаже.
  function isOffFlow(rawText, text) {
    var raw = String(rawText);
    if (isCancel(text) || isQuickLabel(raw) ||
        (BUSINESS.workingHours && wantsHours(text)) ||
        raw.indexOf("?") !== -1 || raw.length > 60) return true;
    // На стъпка "телефон" цяло изречение без цифри е въпрос, не номер.
    if (state.leadStep === "phone" && !/\d/.test(raw) && raw.trim().split(/\s+/).length >= 3) return true;
    return false;
  }

  /* Телефон: 7-15 цифри; корейски +82 10-1234-5678 и 010-1234-5678 са валидни. */ function validPhone(raw) {
    var digits = String(raw).replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15 && /^[\d\s()+\-./]+$/.test(String(raw).trim());
  }

  function getBotReply(rawText) {
    var text = normalize(rawText);

    // Lead capture flow: чакаме име, после телефон, после опционален имейл.
    if (state.leadStep) {
      // --- Стъпка "имейл" (опционален) ---
      if (state.leadStep === "email") {
        if (isSkipEmail(rawText)) {
          // Заявката вече е изпратена след телефона: пропускането на имейла
          // НЕ създава втора заявка.
          if (state.leadSubmitted) { leaveLeadFlow(); return { text: t("emailSkipOk") }; }
          var skipLead = { name: state.lead.name, phone: state.lead.phone, email: "" };
          leaveLeadFlow();
          return { text: t("booked", { name: skipLead.name }), lead: skipLead };
        }
        var foundEmail = extractEmail(rawText);
        if (foundEmail && validEmail(foundEmail)) {
          if (state.leadSubmitted) {
            // Кръг 3: заявката вече е изпратена (след телефона) — имейлът
            // НЕ прави втора заявка, а тръгва отделно към leadEmailEndpoint
            // (ако е зададен). Текстът е честен: „записан към заявката"
            // само когато endpoint има; иначе — само „отбелязан".
            var emailSent = sendLeadEmail(foundEmail);
            leaveLeadFlow();
            return { text: emailSent ? t("emailSaved", { email: foundEmail }) : t("emailNoted", { email: foundEmail }) };
          }
          var emailLead = { name: state.lead.name, phone: state.lead.phone, email: foundEmail };
          leaveLeadFlow();
          return { text: t("bookedEmail", { name: emailLead.name, email: emailLead.email }), lead: emailLead };
        }
        // Въпрос за факт на тази стъпка: отговаряме и питаме пак за имейл.
        var emailFact = inFlowFactReply(text);
        if (emailFact) return { text: emailFact + "\n\n" + t("askEmail") };
        if (isCancel(text)) { leaveLeadFlow(); return { text: t("cancelled") }; }
        state.emailTries = (state.emailTries || 0) + 1;
        if (state.emailTries >= EMAIL_MAX_TRIES) {
          if (state.leadSubmitted) { leaveLeadFlow(); return { text: t("emailSkipOk") }; }
          var noEmailLead = { name: state.lead.name, phone: state.lead.phone, email: "" };
          leaveLeadFlow();
          return { text: t("booked", { name: noEmailLead.name }), lead: noEmailLead };
        }
        return { text: t("badEmail") };
      }

      // --- Стъпки "име" и "телефон" ---
      if (isCancel(text)) { leaveLeadFlow(); return { text: t("cancelled") }; }

      // На стъпка "телефон" номерът може да е в цяло изречение
      // („моят номер е 0888123456“) — вадим го и изпращаме заявката веднага.
      if (state.leadStep === "phone") {
        var extracted = extractPhone(rawText);
        if (extracted) {
          state.lead.phone = extracted;
          return submitLeadAfterPhone();
        }
      }

      // Въпрос за факт по време на заявката (работно време, цени, услуги,
      // адрес, телефон, FAQ): отговаряме и НЕ губим събраното име/телефон —
      // питаме отново за текущата стъпка. Това оправя и случая въпрос за
      // цена на стъпка "име" да бъде приет за име.
      var fact = inFlowFactReply(text);
      if (fact) {
        var prompt = state.leadStep === "name" ? t("askName") : t("askPhone", { name: state.lead.name });
        return { text: fact + "\n\n" + prompt };
      }

      if (isOffFlow(rawText, text)) {
        leaveLeadFlow();
        // иначе — клиентът пита нещо друго: отговаряме нормално по-долу
      } else if (state.leadStep === "name") {
        // Телефон, даден заедно с името („Иван, номерът ми е 0888…“):
        // пазим номера; ако остане чисто име — изпращаме заявката веднага.
        var namePhone = extractPhone(rawText);
        if (namePhone && !state.lead.phone) {
          state.lead.phone = namePhone;
          var cleaned = cleanNameText(rawText, namePhone);
          if (!cleaned) return { text: t("askName") };
          state.lead.name = cleaned;
          return submitLeadAfterPhone();
        }
        state.lead.name = rawText.trim();
        // Телефонът вече е даден при самото желание за час — прескачаме
        // стъпката за телефон и изпращаме заявката.
        if (state.lead.phone) return submitLeadAfterPhone();
        state.leadStep = "phone";
        return { text: t("askPhone", { name: state.lead.name }) + " " + t("consent") };
      } else if (state.leadStep === "phone") {
        state.phoneTries = (state.phoneTries || 0) + 1;
        if (state.phoneTries >= PHONE_MAX_TRIES) {
          leaveLeadFlow();
          return { text: t("fallback") };
        }
        return { text: t("badPhone") };
      }
    }

    // FAQ от конфигурацията.
    for (var i = 0; i < BUSINESS.faq.length; i++) {
      if (containsAny(text, BUSINESS.faq[i].keywords)) {
        return { text: BUSINESS.faq[i].answer };
      }
    }

    // Отказ на ВЕЧЕ направена резервация: не започваме нова заявка.
    if (isCancelReservation(text)) {
      return { text: t("cancelReservation") };
    }

    var wantsBook = hasWord(text, BOOK_WORDS);
    var wantsPrice = BUSINESS.services.length && (hasWord(text, PRICE_WORDS) || hasWord(text, ["колко за", "колко излиза", "колко ще струва", "колко ще е"]));
    var wantsHours = BUSINESS.workingHours && hasWord(text, HOURS_WORDS);
    if ((wantsBook && (wantsPrice || wantsHours)) || (wantsPrice && wantsHours)) {
      var info = [];
      if (wantsPrice) info.push(servicesText());
      if (wantsHours) info.push(t("hours") + "\n" + BUSINESS.workingHours);
      if (wantsBook) {
        state.leadStep = "name";
        var comboPhone = extractPhone(rawText);
        if (comboPhone) state.lead.phone = comboPhone;
        info.push(t("askName"));
        if (hasBookingUrl()) info.push(t("bookOnline"));
      }
      var comboReply = { text: info.join("\n\n") };
      // Кръг 3: бутонът за онлайн резервация се рисува от botRespond
      // като истински линк под съобщението (не като текст с адрес).
      if (wantsBook && hasBookingUrl()) comboReply.bookingUrl = BUSINESS.bookingUrl;
      return comboReply;
    }
    if (wantsBook) {
      state.leadStep = "name";
      // Телефон, даден заедно с желанието за час, се пази за заявката,
      // вместо съобщението да отиде като общ въпрос към AI.
      var earlyPhone = extractPhone(rawText);
      if (earlyPhone) state.lead.phone = earlyPhone;
      // Етап 2/кръг 3: ако бизнесът има онлайн резервация (Cal.com/Calendly),
      // отговорът носи bookingUrl и botRespond показва истински бутон
      // „📅 Запази час онлайн" под съобщението; без bookingUrl — само телефон.
      var bookReply = { text: t("askName") + (hasBookingUrl() ? "\n\n" + t("bookOnline") : "") };
      if (hasBookingUrl()) bookReply.bookingUrl = BUSINESS.bookingUrl;
      return bookReply;
    }
    if (hasWord(text, HUMAN_WORDS)) {
      state.leadStep = "name";
      return { text: t("human") };
    }
    if (BUSINESS.services.length && hasWord(text, PRICE_WORDS)) {
      return { text: servicesText() };
    }
    if (BUSINESS.workingHours && hasWord(text, HOURS_WORDS)) {
      return { text: t("hours") + "\n" + BUSINESS.workingHours };
    }
    if (BUSINESS.address && hasWord(text, ADDRESS_WORDS)) {
      return { text: t("address") };
    }
    if (BUSINESS.services.length && hasWord(text, SERVICE_WORDS)) {
      return { text: servicesText() };
    }
    if (BUSINESS.phone && hasWord(text, PHONE_WORDS)) {
      return { text: t("phone") };
    }
    if (hasWord(text, ["안녕하세요", "안녕", "здравей", "здрасти", "добър ден", "добро утро", "добър вечер", "hello", "hi", "hey", "hallo", "guten tag", "hola", "buenos", "bonjour", "salut", "merhaba", "selam", "здравствуйте", "привет", "добрый день"])) {
      return { text: GREETING };
    }
    if (hasWord(text, ["감사합니다", "감사", "благодаря", "мерси", "thank", "thanks", "danke", "gracias", "merci", "teşekkür", "tesekkur", "спасибо"])) {
      return { text: t("thanks") };
    }

    // Fallback: не разбрахме — предлагаме lead capture / човек.
    return { text: t("fallback") };
  }

  // Неотговорен въпрос: fire-and-forget запис към n8n webhook (ако е зададен
  // BUSINESS_CONFIG.unansweredEndpoint). Никога не блокира и не чупи чата —
  // при липса на endpoint или грешка просто не се записва нищо.
  function logUnanswered(question) {
    try {
      if (!BUSINESS.unansweredEndpoint || !window.fetch) return;
      window.fetch(BUSINESS.unansweredEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: String(question || "").slice(0, 500),
          businessId: BUSINESS.businessId || "",
          business: BUSINESS.name || "",
          language: LANG,
          market: market(),
          createdAt: new Date().toISOString()
        })
      }).catch(function () {});
    } catch (e) { /* записът е пожелателен — чатът продължава */ }
  }

  // Кръг 3: имейл, даден СЛЕД вече изпратена заявка, тръгва с отделен
  // fire-and-forget POST към BUSINESS_CONFIG.leadEmailEndpoint (n8n
  // webhook chatbot-lead-email), за да се закачи към първата заявка —
  // без втора дублирана заявка. Връща true само ако endpoint е зададен
  // и fetch е наличен; при липса/грешка чатът продължава както преди.
  function sendLeadEmail(email) {
    try {
      if (!BUSINESS.leadEmailEndpoint || !window.fetch) return false;
      window.fetch(BUSINESS.leadEmailEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "lead-email",
          name: state.lead.name || "",
          phone: state.lead.phone || "",
          email: email,
          businessId: BUSINESS.businessId || "",
          business: BUSINESS.name || "",
          language: LANG,
          createdAt: new Date().toISOString()
        })
      }).catch(function () {});
      return true;
    } catch (e) { return false; }
  }

  var leadSubmitting = false;
  function saveLead(lead) {
    if (leadSubmitting) return Promise.reject(new Error("duplicate"));
    var name=(lead.name||"").trim(), phone=(lead.phone||"").trim(), email=(lead.email||"").trim();
    if (name.length<2 || phone.replace(/[^0-9+]/g,"").length<7 || (email && !validEmail(email))) return Promise.reject(new Error("validation"));
    leadSubmitting=true;
    var url = BUSINESS.leadEndpoint || (BUSINESS.apiBase ? BUSINESS.apiBase.replace(/\/$/,"")+"/api/lead" : "");
    if (!url || !window.fetch) { leadSubmitting=false; return Promise.reject(new Error("no endpoint")); }
    // Етап 2: тип на заявката ("appointment" по подразбиране или
    // "human-handoff") и по желание съобщение/контекст (за handoff).
    var payload = BUSINESS.leadEndpoint ? {name:name,phone:phone,email:email,business:BUSINESS.name,source:"website-chat-widget",language:LANG,businessId:BUSINESS.businessId||"",market:market(),createdAt:new Date().toISOString(),type:lead.type||"appointment",message:lead.message||t("leadMessage")} : {name:name,phone:phone,email:email,businessId:BUSINESS.businessId||undefined,message:lead.message||t("leadMessage"),type:lead.type||"appointment",language:LANG,market:market(),business:BUSINESS.name,businessContext:businessContext()};
    if (lead.context) payload.context = lead.context;
    return window.fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})
      .then(function(r){
        if(!r.ok) throw new Error("http "+r.status);
        // Потвърждение от сървъра: при /api/lead (през apiBase) тялото трябва
        // изрично да каже ok:true / success:true — гол HTTP 200 не стига,
        // защото заявката може да е отхвърлена след приемането ѝ и тогава
        // клиентът не трябва да вижда „Готово“. При директен leadEndpoint
        // (n8n webhook) n8n не връща {ok:true}, затова там HTTP 200 без
        // изрично ok:false / success:false се приема за успех.
        var viaApi = !BUSINESS.leadEndpoint;
        function confirmed(data){
          if (data && (data.ok === false || data.success === false)) throw new Error("lead not confirmed");
          if (viaApi && !(data && (data.ok === true || data.success === true))) throw new Error("lead not confirmed");
          return r;
        }
        if (r.json) return r.json().then(confirmed, function(){ return confirmed(null); });
        return confirmed(null);
      })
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

  // Кръг 3: истински бутон за онлайн резервация под съобщението на бота —
  // <a> с href към bookingUrl, отваря се в нов таб (target _blank,
  // rel noopener). Преди беше само текст с адрес през textContent.
  // Стил: клас .acw-book-btn (готов CSS откъс има в README-BG.md).
  function addBookingButton(msgEl, url) {
    if (!/^https?:\/\//.test(String(url || ""))) return;
    var a = el("a", "acw-book-btn", t("bookOnlineBtn"));
    a.setAttribute("href", String(url));
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener");
    msgEl.appendChild(a);
    messagesEl.scrollTop = messagesEl.scrollHeight;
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

  // Данни за бизнеса за AI контекста (без apiBase/leadEndpoint/тайни).
  // Така при language:"ko" корейските демо данни от BUSINESS_CONFIG
  // (име, адрес, услуги в ₩, FAQ) стигат до сървъра, а не само businessId.
  function market() { return BUSINESS.market || ({ bg: "bg", en: "en", de: "de", es: "es", fr: "fr", tr: "tr", ru: "ru", ko: "kr" })[LANG] || LANG; }  function businessContext() {
    var ctx = { language: LANG, businessId: BUSINESS.businessId || "", market: market() };
    ["name", "tagline", "phone", "address", "workingHours", "services", "faq", "bookingUrl"].forEach(function(k) {
      if (BUSINESS[k] != null) ctx[k] = BUSINESS[k];
    });
    return ctx;
  }

  function botRespond(userText) {
    var typing = addMessage("…", "bot");
    function show(text, skipHistory) {
      typing.textContent = text;
      messagesEl.scrollTop = messagesEl.scrollHeight;
      // Съобщенията от резервацията (име/телефон/имейл) не влизат в историята, която се праща към AI.
      if (skipHistory) return;
      state.history.push({ role: "user", content: userText });
      state.history.push({ role: "assistant", content: text });
      if (state.history.length > 20) state.history = state.history.slice(-20);
    }
    // Запазването на час (име → телефон → опционален имейл) винаги се води локално,
    // за да стигне заявката сигурно до /api/lead.
    // Фактите за бизнеса (работно време, цени/услуги, адрес, телефон, FAQ) се отговарят локално преди AI/сървърната заявка:
    // „до колко часа работите“, „работно време“ и „opening hours“ не
    // стигат до /api/chat, а минават през getBotReply по-долу.
    var isLocalFactQuestion = wantsLocalFact(userText);
    var inLeadFlow = state.leadStep !== null || wantsBooking(userText) || wantsHuman(userText);
    if (!BUSINESS.apiBase || !window.fetch || inLeadFlow || isLocalFactQuestion) {
      setTimeout(function () {
        var r = getBotReply(userText);
        if (r && r.text === t("fallback")) logUnanswered(userText);
        // Кръг 3: ако отговорът носи bookingUrl, след текста под същото
        // съобщение се добавя и кликаемият бутон за резервация.
        function showReply(text, skipHistory) {
          show(text, skipHistory);
          if (r.bookingUrl) addBookingButton(typing, r.bookingUrl);
        }
        if (r.lead) {
          // "Готово" само след потвърждение от сървъра.
          saveLead(r.lead)
            .then(function () { showReply(r.text, true); })
            .catch(function () {
              // Handoff заявка: при неуспех показваме нейното съобщение и
              // затваряме потока, вместо стъпката за имейл.
              if (r.lead.type === "human-handoff") {
                show(t("handoffFailed"), true);
                state.leadStep = null; state.handoff = false;
                return;
              }
              show(t("leadFailed"), true);
              // клиентът може да въведе имейла отново или „пропусни“, без име и телефон пак
              state.leadStep = "email"; state.lead = { name: r.lead.name, phone: r.lead.phone, email: r.lead.email || "" }; state.emailTries = 0; state.leadSubmitted = false;
            });
        } else showReply(r.text, inLeadFlow);
      }, 450);
      return;
    }
    // Volt AI Chatbot: истински AI (Gemini) през сървъра; при timeout/грешка — ясно съобщение (aiError), без тих демо fallback.
    var controller = window.AbortController ? new AbortController() : null;     var timeoutId = controller ? setTimeout(function () { controller.abort(); }, BUSINESS.chatTimeoutMs || 20000) : null;
    window.fetch(BUSINESS.apiBase.replace(/\/$/, "") + "/api/chat", { signal: controller ? controller.signal : undefined,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: userText,
        language: LANG,
        history: state.history,
        businessId: BUSINESS.businessId || undefined, market: market(),
            businessContext: businessContext()
      })
    })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.reply) throw new Error("празен отговор");
        if (data.mode === "fallback") logUnanswered(userText);
        if (timeoutId) clearTimeout(timeoutId); show(data.reply);
      })
      .catch(function () { if (timeoutId) clearTimeout(timeoutId); show(t("aiError"), true); });
  }

  function handleUserText(text) {
    var clean = String(text || "").trim();
    if (!clean) return;
    addMessage(clean, "user");
    botRespond(clean);
  }

  // Етап 2: бутон „Говори с човек". Ако в тази сесия вече има изпратена
  // заявка с име+телефон, известието тръгва ВЕДНАГА през съществуващия
  // lead механизъм (тип "human-handoff" + контекста на разговора).
  // Иначе започва краткият поток име → телефон и заявката тръгва щом
  // телефонът е даден (виж submitLeadAfterPhone). Връща Promise със
  // статус: "sent" | "failed" | "flow" | "queued".
  function requestHumanHandoff() {
    if (state.leadSubmitted && state.lead.name && state.lead.phone) {
      var lead = {
        name: state.lead.name, phone: state.lead.phone, email: "",
        type: "human-handoff", message: t("handoffMessage"), context: conversationContext()
      };
      return saveLead(lead).then(
        function () { addMessage(t("handoffSent"), "bot"); return "sent"; },
        function () { addMessage(t("handoffFailed"), "bot"); return "failed"; }
      );
    }
    state.handoff = true;
    if (state.leadStep) {
      addMessage(t("handoffWillNotify"), "bot");
      return Promise.resolve("queued");
    }
    state.leadStep = "name";
    addMessage(t("human"), "bot");
    return Promise.resolve("flow");
  }

  // Етап 2: проактивна подкана — показва се веднъж, не се повтаря в
  // същата сесия на браузъра (sessionStorage, ако е наличен).
  var proactiveEl = null, proactiveTimer = null;
  function proactiveSeen() {
    try { return typeof sessionStorage !== "undefined" && sessionStorage.getItem("acwProactiveSeen") === "1"; }
    catch (e) { return false; }
  }
  function markProactiveSeen() {
    state.proactiveShown = true;
    try { if (typeof sessionStorage !== "undefined") sessionStorage.setItem("acwProactiveSeen", "1"); } catch (e) { /* без storage — само за тази страница */ }
  }
  function hideProactive() { if (proactiveEl) proactiveEl.style.display = "none"; }
  function maybeShowProactive() {
    if (state.proactiveShown || state.open || proactiveSeen()) return;
    markProactiveSeen();
    if (proactiveEl) proactiveEl.style.display = "block";
  }

  function togglePanel(force) {
    state.open = typeof force === "boolean" ? force : !state.open;
    if (state.open) { hideProactive(); if (proactiveTimer) { clearTimeout(proactiveTimer); proactiveTimer = null; } markProactiveSeen(); }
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
    // Цвят на марката на клиента (само hex, напр. "#b91c1c").
    if (/^#[0-9a-fA-F]{3,8}$/.test(String(BUSINESS.primaryColor || ""))) {
      root.style.setProperty("--acw-primary", BUSINESS.primaryColor);
    }

    panel = el("section", "acw-panel");
    panel.setAttribute("aria-label", t("chatWith"));
    panel.setAttribute("aria-hidden", "true");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");

    var header = el("header", "acw-header");
    var titleWrap = el("div", "acw-header-text");
    // Бяла марка: заглавието е името на бизнеса или неговото текст-лого.
    // Никъде в интерфейса няма чужда марка или надпис „задвижвано от".
    titleWrap.appendChild(el("div", "acw-title", BUSINESS.logoText || BUSINESS.name));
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
    inputEl.maxLength = 500;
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

    // Етап 2: бутон „Говори с човек" — винаги видим над формата.
    var handoffBtn = el("button", "acw-handoff", t("handoffBtn"));
    handoffBtn.type = "button";
    handoffBtn.addEventListener("click", function () { requestHumanHandoff(); });

    panel.appendChild(header);
    panel.appendChild(messagesEl);
    panel.appendChild(handoffBtn);
    panel.appendChild(form);

    // Етап 2: проактивен балон-подкана (скрит; показва се веднъж след
    // BUSINESS.proactiveDelayMs, ако чатът още не е отворен).
    proactiveEl = el("div", "acw-proactive");
    proactiveEl.style.display = "none";
    var proactiveTextEl = el("span", "acw-proactive-text", BUSINESS.proactiveText || t("proactive"));
    var proactiveClose = el("button", "acw-proactive-close", "×");
    proactiveClose.type = "button";
    proactiveClose.setAttribute("aria-label", T.closeChat);
    proactiveClose.addEventListener("click", function (ev) {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      markProactiveSeen(); hideProactive();
    });
    proactiveEl.appendChild(proactiveTextEl);
    proactiveEl.appendChild(proactiveClose);
    proactiveEl.addEventListener("click", function () { hideProactive(); togglePanel(true); });
    var proactiveDelay = BUSINESS.proactiveDelayMs;
    if (typeof proactiveDelay === "number" && proactiveDelay > 0) {
      proactiveTimer = setTimeout(maybeShowProactive, proactiveDelay);
    }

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
    root.appendChild(proactiveEl);
    root.appendChild(launcher);
    document.body.appendChild(root);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }

  // За тестове и бъдеща интеграция.
  window.AIChatWidget = { getBotReply: getBotReply, saveLead: saveLead, sendLeadEmail: sendLeadEmail, validEmail: validEmail, isSkipEmail: isSkipEmail, extractPhone: extractPhone, isCancel: isCancel, isCancelReservation: isCancelReservation, businessContext: businessContext, BUSINESS: BUSINESS, language: LANG, market: market, I18N: I18N, t: t, botRespond: botRespond, requestHumanHandoff: requestHumanHandoff, maybeShowProactive: maybeShowProactive, conversationContext: conversationContext, hasBookingUrl: hasBookingUrl, _state: state };
})();
