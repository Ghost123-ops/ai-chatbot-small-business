#!/usr/bin/env node
/*
 * Node harness for the Volt widget tests.
 * Loads widget.js in a vm with minimal DOM stubs and replicates the
 * checks from tests.html (which needs a browser) plus the 2026-12-16
 * bug-fix regression checks. Run: node run-tests.js
 */
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || "" });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail && !ok ? " — " + detail : ""));
}

/* ---------- minimal DOM stub ---------- */
class El {
  constructor(tag) {
    this.tagName = tag; this.children = []; this.className = "";
    this._text = ""; this.attributes = {}; this.listeners = {};
    this.classList = { toggle: () => {}, add: () => {}, remove: () => {} };
    this.style = { setProperty: () => {} };
    this.scrollTop = 0; this.scrollHeight = 0; this.value = "";
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() {
    return this._text + this.children.map((c) => c.textContent).join("");
  }
  appendChild(c) { this.children.push(c); return c; }
  setAttribute(k, v) { this.attributes[k] = v; }
  getAttribute(k) { return this.attributes[k]; }
  addEventListener(k, fn) { (this.listeners[k] = this.listeners[k] || []).push(fn); }
  focus() {}
  click() { (this.listeners.click || []).forEach((f) => f()); }
}

function loadWidget(config) {
  const documentStub = {
    readyState: "complete",
    documentElement: new El("html"),
    body: new El("body"),
    createElement: (tag) => new El(tag),
    addEventListener: () => {},
    querySelector: () => null,
  };
  documentStub.documentElement.lang = (config && config.language) || "bg";
  const sandbox = {
    console,
    setTimeout, clearTimeout,
    navigator: { language: "bg", languages: ["bg"] },
    document: documentStub,
    BUSINESS_CONFIG: config || {},
    fetch: undefined, // set per-test via sandbox.fetch
    AbortController,
  };
  sandbox.window = sandbox;
  sandbox.window.fetch = undefined;
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "widget.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "widget.js" });
  return sandbox;
}

function okJson(data) {
  return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data || {}) });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async function main() {
  /* ===== Part A: replicate tests.html (config = ko test business) ===== */
  const s = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "ko", market: "kr",
    businessId: "test-business", leadEndpoint: "https://example.test/webhook",
    services: [], faq: [],
  });
  const W = s.window.AIChatWidget;
  const LANGS = ["bg", "en", "de", "es", "fr", "tr", "ru", "ko"];
  check("widget exports AIChatWidget", !!W);
  LANGS.forEach(function (lang) {
    const str = (W && W.I18N && W.I18N[lang]) || {};
    check(lang + " greeting is Volt AI Chatbot", /Volt AI Chatbot/.test(str.greeting || ""));
    check(lang + " aiError mentions Gemini", /Gemini/.test(str.aiError || ""));
    check(lang + " asks optional email", !!str.askEmail && !!str.badEmail && !!str.bookedEmail && /имейл|e-?mail|correo|e-posta|почт|이메일/i.test(str.askEmail || ""));
  });
  check("language from config", W.language === "ko", W.language);
  check("market() from config", W.market() === "kr", W.market());

  let calls = [];
  s.window.fetch = function (url, opts) {
    calls.push({ url: String(url), opts: opts || {}, body: opts && opts.body ? JSON.parse(opts.body) : null });
    // Round 2 fix 1: /api/lead must explicitly confirm with {ok:true};
    // the direct webhook accepts a bare HTTP 200.
    return /\/api\/lead$/.test(String(url)) ? okJson({ ok: true }) : okJson({});
  };
  await W.saveLead({ name: "Test User", phone: "+359881234567", email: "test@example.com" });
  check("lead webhook called", calls.length === 1 && /example\.test\/webhook/.test(calls[0].url));
  check("lead webhook includes language", !!(calls[0] && calls[0].body.language === "ko"));
  check("lead webhook includes businessId", !!(calls[0] && calls[0].body.businessId === "test-business"));
  check("lead webhook includes market", !!(calls[0] && calls[0].body.market === "kr"));
  check("lead webhook email", !!(calls[0] && calls[0].body.email === "test@example.com"));

  calls = [];
  W.BUSINESS.leadEndpoint = "";
  W.BUSINESS.apiBase = "https://example.test";
  await W.saveLead({ name: "Test User", phone: "+359881234567" });
  check("/api/lead called", calls.length === 1 && /\/api\/lead$/.test(calls[0].url));
  check("/api/lead includes language", !!(calls[0] && calls[0].body.language === "ko"));
  check("/api/lead includes businessId", !!(calls[0] && calls[0].body.businessId === "test-business"));
  check("/api/lead includes market", !!(calls[0] && calls[0].body.market === "kr"));
  check("/api/lead email empty when skipped", !!(calls[0] && calls[0].body.email === ""));
  let rejected = false;
  try { await W.saveLead({ name: "Test User", phone: "+359881234567", email: "not-valid" }); }
  catch (e) { rejected = e.message === "validation"; }
  check("saveLead rejects invalid email", rejected);
  await sleep(400);

  // Gemini HTTP error -> aiError (botRespond, stub DOM)
  calls = [];
  s.window.fetch = function (url, opts) {
    calls.push({ url: String(url), opts: opts || {}, body: opts && opts.body ? JSON.parse(opts.body) : null });
    return Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) });
  };
  W.botRespond("가격이 얼마인가요?");
  await sleep(300);
  check("Gemini error shows aiError", s.document.body.textContent.indexOf(W.I18N.ko.aiError) !== -1);
  check("chat payload includes language/businessId/market",
    !!(calls[0] && calls[0].body.language === "ko" && calls[0].body.businessId === "test-business" && calls[0].body.market === "kr"),
    JSON.stringify(calls[0] && calls[0].body));

  // Gemini timeout -> aiError
  const beforeCount = s.document.body.textContent.split(W.I18N.ko.aiError).length;
  W.BUSINESS.chatTimeoutMs = 50;
  s.window.fetch = function (url, opts) {
    return new Promise(function (resolve, reject) {
      if (opts.signal) opts.signal.addEventListener("abort", function () {
        const e = new Error("aborted"); e.name = "AbortError"; reject(e);
      });
    });
  };
  W.botRespond("영업시간은요?");
  await sleep(600);
  check("Gemini timeout shows aiError",
    s.document.body.textContent.split(W.I18N.ko.aiError).length > beforeCount);

  // Routing regressions
  const keepSvc = W.BUSINESS.services, keepAddr = W.BUSINESS.address, keepApi = W.BUSINESS.apiBase;
  W.BUSINESS.services = [{ name: "Cut", price: "10" }]; W.BUSINESS.address = "Seoul"; W.BUSINESS.apiBase = "https://example.test";
  function startsCallback(q) { W._state.leadStep = null; W.getBotReply(q); const on = W._state.leadStep === "name"; W._state.leadStep = null; return on; }
  check("'group of 5 people' does not start the callback flow", !startsCallback("Имате ли място за група от 5 човека?"));
  check("'human hair extensions' does not start the callback flow", !startsCallback("Do you use human hair extensions?"));
  check("explicit 'real person' request starts the callback flow", startsCallback("I want to talk to a real person"));
  check("explicit Bulgarian human request starts the callback flow", startsCallback("искам човек"));
  calls = [];
  s.window.fetch = function (url, opts) {
    calls.push({ url: String(url), opts: opts || {}, body: opts && opts.body ? JSON.parse(opts.body) : null });
    return new Promise(function () {});
  };
  W.botRespond("Where do you buy your products from?");
  check("long address-like question goes to the AI", calls.length === 1 && /\/api\/chat$/.test(calls[0].url), String(calls.length));
  calls = [];
  W.botRespond("Where are you located?");
  await sleep(600);
  check("short address question is answered locally (no AI call)", calls.length === 0, String(calls.length));
  W.BUSINESS.services = keepSvc; W.BUSINESS.address = keepAddr; W.BUSINESS.apiBase = keepApi;

  // Booking lead flow (updated expectations for bug 1)
  W._state.leadStep = null; W._state.lead = {};
  const rBook = W.getBotReply("예약하기");
  check("booking flow asks name first", W._state.leadStep === "name", rBook.text);
  const rName = W.getBotReply("Тест Тестов");
  check("booking flow asks phone after name", W._state.leadStep === "phone", rName.text);
  const rPhone = W.getBotReply("+359 88 123 4567");
  check("booking flow submits the lead right after phone (bug 1 fix; email stays optional)",
    W._state.leadStep === "email" && !!rPhone.lead && rPhone.lead.name === "Тест Тестов" &&
    rPhone.lead.phone === "+359 88 123 4567" && rPhone.lead.email === "" && /이메일/.test(rPhone.text), rPhone.text);
  const rBad = W.getBotReply("not-an-email@");
  check("invalid email is re-asked without a second lead", W._state.leadStep === "email" && !rBad.lead && rBad.text === W.I18N.ko.badEmail, rBad.text);
  const rEmail = W.getBotReply("test@example.com");
  check("email after submission is noted, no duplicate lead (bug 1)", !rEmail.lead && rEmail.text.indexOf("test@example.com") !== -1 && W._state.leadStep === null, rEmail.text);
  W._state.leadStep = "email"; W._state.lead = { name: "Тест Тестов", phone: "+359 88 123 4567" }; W._state.leadSubmitted = false; W._state.emailTries = 0;
  const rSkip = W.getBotReply("пропусни");
  check("пропусни skips optional email", !!rSkip.lead && rSkip.lead.email === "" && W._state.leadStep === null, JSON.stringify(rSkip.lead));
  W._state.leadStep = "email"; W._state.lead = { name: "Test Testov", phone: "+359 88 123 4567" }; W._state.leadSubmitted = false;
  const rSkipEn = W.getBotReply("skip");
  check("skip skips optional email", !!rSkipEn.lead && rSkipEn.lead.email === "");
  check("validEmail accepts/rejects", W.validEmail("a.b+tag@example.co.uk") && !W.validEmail("a@b") && !W.validEmail("a b@example.com") && !W.validEmail("@example.com"));
  check("isSkipEmail knows 8 languages", ["пропусни", "skip", "überspringen", "omitir", "passer", "geç", "пропустить", "건너뛰기"].every(function (w) { return W.isSkipEmail(w); }));

  // File-content checks (tests.html reads index/privacy/README over HTTP; here: index only, the other two were not downloaded)
  const index = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  check("index.html rebranded", index.indexOf("Volt AI Chatbot") !== -1);
  ["bg", "en", "ko"].forEach(function (lang) {
    check("index SEO " + lang + " title/description", new RegExp(lang + ": \\{ title: \"Volt AI Chatbot").test(index));
    check("index hreflang " + lang, index.indexOf('hreflang="' + lang + '"') !== -1);
  });
  check("index syncs og/twitter meta", index.indexOf("og:title") !== -1 && index.indexOf("twitter:description") !== -1 && index.indexOf("seo.description") !== -1);
  check("index has og:image + large twitter card", index.indexOf('property="og:image"') !== -1 && index.indexOf("summary_large_image") !== -1);
  check("index has English demo business override (bug 8)",
    index.indexOf('lang === "en"') !== -1 && index.indexOf("Men's haircut") !== -1 &&
    index.indexOf("Haircut + beard") !== -1 && index.indexOf("Burgas, 1 Aleksandrovska St. (sample address)") !== -1 &&
    index.indexOf("We accept payment in cash and by bank card.") !== -1);

  // Combo routing
  W.BUSINESS.language = "bg";
  W.BUSINESS.services = [{ name: "Тест", price: "€10" }];
  W.BUSINESS.workingHours = "Събота 10:00–18:00";
  W._state.leadStep = null; W._state.lead = {};
  const combo = W.getBotReply("женя се в събота, има ли свободен час и колко за двама").text;
  check("book+price: prices first, then ask name", combo.indexOf("€10") !== -1 && combo.length > combo.indexOf("€10") + 10 && W._state.leadStep === "name", combo);
  W._state.leadStep = null; W._state.lead = {};
  const bothInfo = W.getBotReply("колко струва и работно време в събота").text;
  check("price+hours: answers both", bothInfo.indexOf("€10") !== -1 && bothInfo.indexOf("Събота 10:00") !== -1, bothInfo);
  W.BUSINESS.services = []; W.BUSINESS.workingHours = ""; W._state.leadStep = null; W._state.lead = {};

  /* ===== Part B: 2026-12-16 bug-fix regression checks ===== */
  check("isSkipEmail recognises 'не искам имейл' as skip (bug 2)",
    W.isSkipEmail("не искам имейл") && W.isSkipEmail("без имейл") && W.isSkipEmail("нямам имейл") &&
    W.isSkipEmail("I don't want email") && W.isSkipEmail("no email"));
  W._state.leadStep = "email"; W._state.lead = { name: "A B", phone: "+359881234567" }; W._state.leadSubmitted = false; W._state.emailTries = 0;
  const rSkipPhrase = W.getBotReply("не искам имейл");
  check("'не искам имейл' completes the lead without email (bug 2)", !!rSkipPhrase.lead && rSkipPhrase.lead.email === "" && W._state.leadStep === null, JSON.stringify(rSkipPhrase.lead));
  check("extractPhone pulls a number out of a sentence (bug 4)", W.extractPhone("моят номер е 0888123456") === "0888123456" && W.extractPhone("няма номер тук") === "");

  W.BUSINESS.services = [{ name: "Мъжко подстригване", price: "13 €" }];
  W.BUSINESS.workingHours = "Понеделник – Събота: 09:00 – 19:00";
  W._state.leadStep = null; W._state.lead = {};
  W.getBotReply("запази час");
  const rPriceAtName = W.getBotReply("колко струва подстригването");
  check("price question at the name step is answered, not taken as a name (bug 7)",
    W._state.leadStep === "name" && !W._state.lead.name && rPriceAtName.text.indexOf("13 €") !== -1, rPriceAtName.text);
  const rStopanov = W.getBotReply("Иван Стопанов");
  check("name 'Иван Стопанов' is not treated as cancel (bug 6)", W._state.leadStep === "phone" && W._state.lead.name === "Иван Стопанов", rStopanov.text);
  const rHoursAtPhone = W.getBotReply("В колко часа отваряте?");
  check("hours question at the phone step is answered and the lead is kept (bug 3)",
    W._state.leadStep === "phone" && W._state.lead.name === "Иван Стопанов" && rHoursAtPhone.text.indexOf("09:00") !== -1, rHoursAtPhone.text);
  const rPhoneSentence = W.getBotReply("моят номер е 0888123456");
  check("phone inside a sentence submits the lead immediately (bugs 4+1)",
    !!rPhoneSentence.lead && rPhoneSentence.lead.phone === "0888123456" && rPhoneSentence.lead.name === "Иван Стопанов" && W._state.leadStep === "email",
    JSON.stringify(rPhoneSentence.lead));
  const rEmailLate = W.getBotReply("test@example.com");
  check("email given after submission does not duplicate the lead (bug 1)", !rEmailLate.lead && W._state.leadStep === null, rEmailLate.text);

  W._state.leadStep = null; W._state.lead = {};
  W.getBotReply("Искам да дойда утре в 15:00");
  check("'Искам да дойда утре в 15:00' starts booking (bug 5)", W._state.leadStep === "name");
  W._state.leadStep = null; W._state.lead = {};
  W.getBotReply("iskam chas za utre");
  check("'iskam chas za utre' starts booking (bug 5)", W._state.leadStep === "name");
  W._state.leadStep = null; W._state.lead = {};
  W.getBotReply("iskam chas, nomerat mi e 0888123456");
  const rNameAfterPhone = W.getBotReply("Ivan Petrov");
  check("phone given with booking intent is captured and used after the name (bug 5)",
    !!rNameAfterPhone.lead && rNameAfterPhone.lead.phone === "0888123456" && rNameAfterPhone.lead.name === "Ivan Petrov",
    JSON.stringify(rNameAfterPhone.lead));
  W._state.leadStep = null; W._state.lead = {};
  const rCancelRes = W.getBotReply("Искам да откажа резервацията си");
  check("cancelling an existing reservation does not start a booking (bug 6)",
    W._state.leadStep === null && rCancelRes.text === W.t("cancelReservation"), rCancelRes.text);
  W._state.leadStep = null; W._state.lead = {};
  W.getBotReply("запази час");
  const rStop = W.getBotReply("стоп");
  check("a real 'стоп' still cancels the flow (bug 6)", W._state.leadStep === null && rStop.text === W.I18N[W.language].cancelled, rStop.text);

  /* ===== Part C: bug 1 end-to-end through botRespond (lead sent at phone step) ===== */
  const s2 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    businessId: "test-business", leadEndpoint: "https://example.test/webhook",
    services: [{ name: "Мъжко подстригване", price: "13 €" }],
    workingHours: "Понеделник – Събота: 09:00 – 19:00", faq: [],
  });
  const W2 = s2.window.AIChatWidget;
  let leadCalls = [];
  s2.window.fetch = function (url, opts) {
    leadCalls.push({ url: String(url), body: opts && opts.body ? JSON.parse(opts.body) : null });
    return okJson({});
  };
  W2.getBotReply("запази час");
  W2.botRespond("Георги Димитров"); // name step via botRespond (local path, 450ms)
  await sleep(700);
  check("e2e: name accepted via botRespond", W2._state.leadStep === "phone", W2._state.leadStep);
  W2.botRespond("0888123456"); // phone step -> lead must be POSTed now, before any email answer
  await sleep(700);
  check("e2e: lead POSTed immediately after phone, before the email step is answered (bug 1)",
    leadCalls.length === 1 && leadCalls[0].body.name === "Георги Димитров" && leadCalls[0].body.phone === "0888123456",
    JSON.stringify(leadCalls));
  check("e2e: booked text shown after phone", s2.document.body.textContent.indexOf("Готово, Георги Димитров!") !== -1);
  // closing the chat here would previously lose the lead; now it is already sent.
  W2.botRespond("не искам имейл"); // skip at email step -> must NOT POST a second lead
  await sleep(700);
  check("e2e: 'не искам имейл' after submission sends no second lead (bugs 1+2)", leadCalls.length === 1, String(leadCalls.length));

  /* ===== Part D: bug 8 — English demo config from index.html actually drives the widget ===== */
  const enBlock = index.match(/if \(lang === "en"\) \{[\s\S]*?Object\.assign\(config, \{([\s\S]*?)\}\);\s*\}/);
  check("index en override block parseable for widget test", !!enBlock);
  if (enBlock) {
    const enCfg = vm.runInNewContext("({" + enBlock[1] + "})");
    const s3 = loadWidget(Object.assign({ language: "en", market: "en" }, enCfg));
    const W3 = s3.window.AIChatWidget;
    check("en widget business name is English", W3.BUSINESS.name.indexOf("Barbershop") !== -1, W3.BUSINESS.name);
    const svc = W3.getBotReply("How much is a haircut?");
    check("en chat answers with English services and euro prices", svc.text.indexOf("Men's haircut") !== -1 && svc.text.indexOf("€13") !== -1, svc.text);
    const faq = W3.getBotReply("Do you accept card payment?");
    check("en FAQ payment answer is English", faq.text.indexOf("cash and by bank card") !== -1, faq.text);
  }

  /* ===== Part E: round 2 fix 1 — saveLead requires server confirmation on /api/lead ===== */
  W.BUSINESS.leadEndpoint = ""; W.BUSINESS.apiBase = "https://example.test";
  async function saveLeadOutcome(body) {
    s.window.fetch = function () { return okJson(body); };
    try { await W.saveLead({ name: "Test User", phone: "+359881234567" }); return true; }
    catch (e) { return false; }
  }
  check("/api/lead HTTP 200 with {} (no confirmation) rejects (fix 1a)", !(await saveLeadOutcome({})));
  check("/api/lead {ok:false} rejects (fix 1b)", !(await saveLeadOutcome({ ok: false })));
  check("/api/lead {success:false} rejects (fix 1b)", !(await saveLeadOutcome({ success: false })));
  check("/api/lead {ok:true} succeeds (fix 1c)", await saveLeadOutcome({ ok: true }));
  check("/api/lead {success:true} succeeds (fix 1c)", await saveLeadOutcome({ success: true }));
  W.BUSINESS.leadEndpoint = "https://example.test/webhook";
  check("leadEndpoint webhook HTTP 200 {} still succeeds (fix 1d)", await saveLeadOutcome({}));
  check("leadEndpoint webhook {ok:false} rejects (fix 1d)", !(await saveLeadOutcome({ ok: false })));
  W.BUSINESS.leadEndpoint = ""; W.BUSINESS.apiBase = "https://example.test";

  /* ===== Part F: stage 2 (2026-12-16) — booking link, handoff, proactive, white label, templates, unanswered log, partners ===== */
  function findByClass(node, cls) {
    if (!node) return null;
    if (node.className === cls) return node;
    const kids = node.children || [];
    for (let i = 0; i < kids.length; i++) { const f = findByClass(kids[i], cls); if (f) return f; }
    return null;
  }

  // F1) Unanswered logging (stage-1 patch applied): local fallback path
  const widgetSrc = fs.readFileSync(path.join(__dirname, "widget.js"), "utf8");
  check("stage2: unanswered patch is in widget.js (logUnanswered + unansweredEndpoint)",
    widgetSrc.indexOf("logUnanswered") !== -1 && widgetSrc.indexOf("unansweredEndpoint") !== -1);
  check("stage2: widget.js has no foreign brand mark", widgetSrc.indexOf("Powered by") === -1);
  const s4 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    businessId: "test-business", unansweredEndpoint: "https://example.test/unanswered",
    services: [], faq: [],
  });
  const W4 = s4.window.AIChatWidget;
  let unCalls = [];
  s4.window.fetch = function (url, opts) {
    unCalls.push({ url: String(url), body: opts && opts.body ? JSON.parse(opts.body) : null });
    return okJson({});
  };
  W4.botRespond("какъв е смисълът на живота изобщо");
  await sleep(700);
  check("stage2: local fallback is logged to unansweredEndpoint",
    unCalls.length === 1 && /\/unanswered$/.test(unCalls[0].url) &&
    unCalls[0].body.question === "какъв е смисълът на живота изобщо" && unCalls[0].body.language === "bg",
    JSON.stringify(unCalls));
  // F1b) server fallback mode is logged too
  const s5 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    businessId: "test-business", apiBase: "https://example.test",
    unansweredEndpoint: "https://example.test/unanswered", services: [], faq: [],
  });
  const W5 = s5.window.AIChatWidget;
  let unCalls5 = [];
  s5.window.fetch = function (url) {
    unCalls5.push(String(url));
    return /\/api\/chat$/.test(String(url)) ? okJson({ reply: "Не зная.", mode: "fallback" }) : okJson({});
  };
  W5.botRespond("разкажи ми нещо интересно за космоса");
  await sleep(300);
  check("stage2: server mode=fallback is logged to unansweredEndpoint",
    unCalls5.filter((u) => /\/unanswered$/.test(u)).length === 1, JSON.stringify(unCalls5));
  // F1c) no endpoint -> no call, no crash
  const s5b = loadWidget({ name: "Test Business", phone: "+359 88 123 4567", language: "bg", services: [], faq: [] });
  const W5b = s5b.window.AIChatWidget;
  let unCalls5b = 0;
  s5b.window.fetch = function () { unCalls5b++; return okJson({}); };
  W5b.botRespond("какъв е смисълът на живота изобщо");
  await sleep(700);
  check("stage2: without unansweredEndpoint nothing is sent", unCalls5b === 0, String(unCalls5b));

  // F2) Booking link inside the chat
  const s6 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    businessId: "test-business", bookingUrl: "https://cal.com/example-test",
    services: [{ name: "Мъжко подстригване", price: "13 €" }], faq: [],
  });
  const W6 = s6.window.AIChatWidget;
  W6._state.leadStep = null; W6._state.lead = {};
  const rBookLink = W6.getBotReply("запази час");
  check("stage2->round3: booking intent carries bookingUrl for the button (no raw URL in text)",
    W6._state.leadStep === "name" && rBookLink.bookingUrl === "https://cal.com/example-test" &&
    rBookLink.text.indexOf("https://cal.com/example-test") === -1 && rBookLink.text.indexOf(W6.t("bookOnline")) !== -1, rBookLink.text);
  check("stage2: businessContext carries bookingUrl", W6.businessContext().bookingUrl === "https://cal.com/example-test");
  W2._state.leadStep = null; W2._state.lead = {};
  const rBookNoLink = W2.getBotReply("запази час");
  check("stage2: without bookingUrl the flow is unchanged (phone only)",
    W2._state.leadStep === "name" && !rBookNoLink.bookingUrl && rBookNoLink.text.indexOf("cal.com") === -1 && rBookNoLink.text.indexOf("http") === -1, rBookNoLink.text);

  // F3) Human handoff — flow path (name -> phone -> typed lead)
  W6._state.leadStep = null; W6._state.lead = {}; W6._state.handoff = false; W6._state.history = [];
  const hStatus = await W6.requestHumanHandoff();
  check("stage2: handoff button starts the name/phone flow",
    hStatus === "flow" && W6._state.leadStep === "name" && W6._state.handoff === true, hStatus);
  W6.getBotReply("Иван Петров");
  const rHand = W6.getBotReply("0888123456");
  check("stage2: handoff lead has type human-handoff, message and confirmation text",
    !!rHand.lead && rHand.lead.type === "human-handoff" &&
    rHand.lead.message === W6.t("handoffMessage") && rHand.text === W6.t("handoffSent") &&
    W6._state.leadStep === null, JSON.stringify(rHand.lead));
  // F3b) Human handoff — immediate path when a lead was already submitted
  const s7 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    businessId: "test-business", leadEndpoint: "https://example.test/webhook", services: [], faq: [],
  });
  const W7 = s7.window.AIChatWidget;
  let handCalls = [];
  s7.window.fetch = function (url, opts) {
    handCalls.push({ url: String(url), body: opts && opts.body ? JSON.parse(opts.body) : null });
    return okJson({});
  };
  W7.getBotReply("запази час");
  W7.getBotReply("Георги Димитров");
  W7.getBotReply("0888123456"); // lead submitted -> state keeps name+phone at the email step
  // botRespond пази историята на свободните съобщения; симулираме я тук:
  W7._state.history.push({ role: "user", content: "Искам да питам за групова резервация" });
  W7._state.history.push({ role: "assistant", content: "Разбира се, кажете за колко души." });
  const hStatus2 = await W7.requestHumanHandoff();
  check("stage2: handoff with an existing lead sends immediately via the lead mechanism",
    hStatus2 === "sent" && handCalls.length === 1 && handCalls[0].body.type === "human-handoff" &&
    handCalls[0].body.name === "Георги Димитров" &&
    typeof handCalls[0].body.context === "string" && handCalls[0].body.context.indexOf("групова резервация") !== -1,
    JSON.stringify(handCalls));

  // F4) Proactive prompt — once, after the delay, not when the chat is open
  const s8 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    proactiveDelayMs: 40, services: [], faq: [],
  });
  const proactiveEl8 = findByClass(s8.document.body, "acw-proactive");
  check("stage2: proactive bubble exists with the localised text",
    !!proactiveEl8 && proactiveEl8.textContent.indexOf(s8.window.AIChatWidget.t("proactive")) !== -1);
  await sleep(200);
  check("stage2: proactive bubble shows after the delay", !!proactiveEl8 && proactiveEl8.style.display === "block",
    proactiveEl8 && proactiveEl8.style.display);
  const s9 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    proactiveDelayMs: 0, services: [], faq: [],
  });
  await sleep(120);
  const proactiveEl9 = findByClass(s9.document.body, "acw-proactive");
  check("stage2: proactiveDelayMs 0 disables the bubble", !!proactiveEl9 && proactiveEl9.style.display !== "block");
  const s10 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    proactiveDelayMs: 60000, services: [], faq: [],
  });
  const launcher10 = findByClass(s10.document.body, "acw-launcher");
  if (launcher10) launcher10.click(); // open the chat
  s10.window.AIChatWidget.maybeShowProactive();
  const proactiveEl10 = findByClass(s10.document.body, "acw-proactive");
  check("stage2: proactive bubble does not show when the chat is open",
    !!proactiveEl10 && proactiveEl10.style.display !== "block");

  // F5) White label — logoText in the header, assistantName in the greeting
  const s11 = loadWidget({
    name: "Салон Тест", phone: "+359 88 123 4567", language: "bg",
    logoText: "Салон Тест ✨", assistantName: "Асистент на Салон Тест", services: [], faq: [],
  });
  const titleEl = findByClass(s11.document.body, "acw-title");
  check("stage2: header shows the business logoText", !!titleEl && titleEl.textContent === "Салон Тест ✨",
    titleEl && titleEl.textContent);
  const launcher11 = findByClass(s11.document.body, "acw-launcher");
  if (launcher11) launcher11.click();
  check("stage2: greeting uses assistantName instead of the Volt name",
    s11.document.body.textContent.indexOf("Асистент на Салон Тест") !== -1 &&
    s11.document.body.textContent.indexOf("Аз съм Volt AI Chatbot") === -1);

  // F6) Trade templates library
  const tplSandbox = { window: {} };
  vm.createContext(tplSandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "templates", "templates.js"), "utf8"), tplSandbox);
  const TPL = tplSandbox.window.VOLT_TEMPLATES;
  check("stage2: templates library has 4 trades", !!TPL && ["barber", "restaurant", "dentist", "beauty"].every((k) => !!TPL[k]));
  check("stage2: every template has bg+en with services, faq, hours and an example bookingUrl",
    ["barber", "restaurant", "dentist", "beauty"].every((k) =>
      ["bg", "en"].every((l) => {
        const c = TPL[k][l];
        return c && c.services.length >= 3 && c.faq.length >= 2 && !!c.workingHours &&
          /^https:\/\/cal\.com\/example-/.test(c.bookingUrl || "");
      })));
  const s12 = loadWidget(Object.assign({ language: "bg" }, TPL.dentist.bg));
  const W12 = s12.window.AIChatWidget;
  const rDent = W12.getBotReply("колко струва преглед");
  check("stage2: dentist template answers prices in the chat",
    rDent.text.indexOf("Преглед") !== -1 && rDent.text.indexOf("30 €") !== -1, rDent.text);
  check("stage2: index.html loads templates and switches demo by ?trade=",
    index.indexOf("templates/templates.js") !== -1 && index.indexOf('params.get("trade")') !== -1);
  check("stage2: index.html offers free white label at pricing",
    index.indexOf("Бяла марка безплатно") !== -1);

  // F7) Partners page
  const partners = fs.readFileSync(path.join(__dirname, "partners.html"), "utf8");
  check("stage2: partners.html states the 15% commission (BG+EN)",
    partners.indexOf("15% от месечната") !== -1 && partners.indexOf("15% of its monthly fee") !== -1);
  check("stage2: partners.html explains the partner code at enquiry time",
    partners.indexOf("партньорски код") !== -1 && partners.indexOf("partner code") !== -1 &&
    partners.indexOf("pf-code") !== -1 && partners.indexOf("Партньорски код: ") !== -1);
  check("stage2: index.html footer links to partners.html", index.indexOf('href="partners.html"') !== -1);

  /* ===== Part G: round 3 (2026-12-16) — real booking button, lead-email endpoint, partner form, honest white label ===== */
  // G1) New i18n keys in all 8 languages; bookOnline no longer carries a raw URL
  LANGS.forEach(function (lang) {
    const str = (W && W.I18N && W.I18N[lang]) || {};
    check("round3 " + lang + " bookOnlineBtn is the calendar button label", !!str.bookOnlineBtn && str.bookOnlineBtn.indexOf("📅") === 0, str.bookOnlineBtn);
    check("round3 " + lang + " emailSaved exists and differs from emailNoted", !!str.emailSaved && str.emailSaved !== str.emailNoted);
    check("round3 " + lang + " bookOnline text has no {url} placeholder", (str.bookOnline || "").indexOf("{url}") === -1, str.bookOnline);
  });
  check("round3: widget.js renders the booking button (addBookingButton + acw-book-btn, new tab)",
    widgetSrc.indexOf("addBookingButton") !== -1 && widgetSrc.indexOf("acw-book-btn") !== -1 &&
    widgetSrc.indexOf('setAttribute("target", "_blank")') !== -1 && widgetSrc.indexOf('setAttribute("rel", "noopener")') !== -1);

  // G2) Booking button actually appears in the DOM under the bot message
  const s13 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    businessId: "test-business", bookingUrl: "https://cal.com/example-test",
    services: [{ name: "Мъжко подстригване", price: "13 €" }], faq: [],
  });
  const W13 = s13.window.AIChatWidget;
  W13.botRespond("запази час");
  await sleep(700);
  const bookBtn = findByClass(s13.document.body, "acw-book-btn");
  check("round3: booking intent renders a real <a> button under the message", !!bookBtn && bookBtn.tagName === "a", bookBtn && bookBtn.tagName);
  check("round3: booking button points to bookingUrl, new tab, noopener",
    !!bookBtn && bookBtn.getAttribute("href") === "https://cal.com/example-test" &&
    bookBtn.getAttribute("target") === "_blank" && /noopener/.test(bookBtn.getAttribute("rel") || ""),
    bookBtn && JSON.stringify(bookBtn.attributes));
  check("round3: booking button label is the localised bookOnlineBtn", !!bookBtn && bookBtn.textContent === W13.t("bookOnlineBtn"), bookBtn && bookBtn.textContent);
  // G2b) No bookingUrl -> no button, flow unchanged
  const s14 = loadWidget({ name: "Test Business", phone: "+359 88 123 4567", language: "bg", services: [], faq: [] });
  const W14 = s14.window.AIChatWidget;
  W14.botRespond("запази час");
  await sleep(700);
  check("round3: without bookingUrl there is no booking button", !findByClass(s14.document.body, "acw-book-btn"));

  // G3) Email after submission -> separate POST to leadEmailEndpoint, no duplicate lead
  const s15 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    businessId: "test-business", leadEndpoint: "https://example.test/webhook",
    leadEmailEndpoint: "https://example.test/lead-email",
    services: [], faq: [],
  });
  const W15 = s15.window.AIChatWidget;
  let mailCalls = [];
  s15.window.fetch = function (url, opts) {
    mailCalls.push({ url: String(url), body: opts && opts.body ? JSON.parse(opts.body) : null });
    return okJson({});
  };
  W15.getBotReply("запази час");
  W15.getBotReply("Иван Петров");
  const rPhone15 = W15.getBotReply("0888123456");
  check("round3: lead is still submitted right after the phone", !!rPhone15.lead && W15._state.leadSubmitted === true);
  const rMail = W15.getBotReply("ivan@example.com");
  const mailCall = mailCalls.filter((c) => /\/lead-email$/.test(c.url))[0];
  check("round3: email after submission is POSTed to leadEmailEndpoint as lead-email (no second lead)",
    !rMail.lead && !!mailCall && mailCall.body.type === "lead-email" && mailCall.body.email === "ivan@example.com" &&
    mailCall.body.name === "Иван Петров" && mailCall.body.phone === "0888123456" && mailCall.body.businessId === "test-business",
    JSON.stringify(mailCalls));
  check("round3: with leadEmailEndpoint the text says the email is saved to the request",
    rMail.text === W15.t("emailSaved", { email: "ivan@example.com" }), rMail.text);
  check("round3: sendLeadEmail is exported and reports false without an endpoint",
    typeof W15.sendLeadEmail === "function" && W14.sendLeadEmail("a@b.co") === false);
  // G3b) Without leadEmailEndpoint: nothing is sent, the email is only noted
  const s16 = loadWidget({
    name: "Test Business", phone: "+359 88 123 4567", language: "bg",
    businessId: "test-business", leadEndpoint: "https://example.test/webhook",
    services: [], faq: [],
  });
  const W16 = s16.window.AIChatWidget;
  let mailCalls16 = [];
  s16.window.fetch = function (url) { mailCalls16.push(String(url)); return okJson({}); };
  W16.getBotReply("запази час");
  W16.getBotReply("Иван Петров");
  W16.getBotReply("0888123456");
  const rMail16 = W16.getBotReply("ivan@example.com");
  check("round3: without leadEmailEndpoint nothing is sent and the email is only noted",
    mailCalls16.length === 0 && !rMail16.lead && rMail16.text === W16.t("emailNoted", { email: "ivan@example.com" }),
    rMail16.text + " | calls=" + mailCalls16.length);

  // G4) Demo config, partner form and honest white-label line (file contents)
  check("round3: index demo config sets leadEmailEndpoint to chatbot-lead-email",
    index.indexOf('leadEmailEndpoint: "https://vmi3549273.contaboserver.net/n8n/webhook/chatbot-lead-email"') !== -1);
  check("round3: partners form posts directly to the chatbot-partner webhook (no mailto form)",
    partners.indexOf("https://vmi3549273.contaboserver.net/n8n/webhook/chatbot-partner") !== -1 &&
    partners.indexOf('method: "POST"') !== -1 && partners.indexOf('location.href = "mailto:') === -1);
  check("round3: partners form has business/phone/message fields and a status area",
    partners.indexOf('id="pf-business"') !== -1 && partners.indexOf('id="pf-phone"') !== -1 &&
    partners.indexOf('id="pf-message"') !== -1 && partners.indexOf('id="pf-status"') !== -1);
  check("round3: partners page keeps the direct-email fallback visible",
    partners.indexOf("Или пиши директно на") !== -1 && partners.indexOf("voltaichatbot@gmail.com") !== -1);
  check("round3: white-label line is honest (assistant name, colours, text logo; no graphic-logo promise)",
    index.indexOf("текстово лого на вашия бизнес") !== -1 &&
    index.indexOf("и логото на вашия бизнес") === -1 &&
    index.indexOf("colours and logo") === -1 &&
    index.indexOf("a text logo") !== -1);

  const failed = results.filter((r) => !r.ok);
  console.log("\n" + results.length + " checks, " + failed.length + " failed");
  process.exit(failed.length ? 1 : 0);
})().catch(function (err) {
  check("test run completed without exception", false, String((err && err.stack) || err));
  const failed = results.filter((r) => !r.ok);
  console.log("\n" + results.length + " checks, " + failed.length + " failed");
  process.exit(1);
});
