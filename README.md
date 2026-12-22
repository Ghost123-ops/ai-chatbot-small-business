# Volt AI Chatbot — AI Receptionist for Businesses

Volt AI Chatbot is an AI receptionist for business websites — in **8 languages**.
It recovers the enquiries businesses lose outside working hours: it answers
customers instantly and turns missed questions into name-and-phone leads.
Customers tap the chat button, ask about prices, opening hours and address, or
book an appointment, and get an instant answer — even at 23:00, when nobody is
at the phone. When a customer wants an appointment, the chat collects their
name and phone number so the business never loses the enquiry.

**▶ Live demo:** https://ghost123-ops.github.io/ai-chatbot-small-business/
(BG/EN/한국어 toggle at the top, or add `?lang=en` / `?lang=ko` — the Korean
version loads Korean demo business data: name, Seoul address, services in ₩ and FAQ)
**YouTube:** https://www.youtube.com/@Nuri230

## Who is it for?

Almost any business that gets the same questions every day:

- 💇 Salon, barbershop, beauty studio
- 🛍️ Shop, online store
- 🍽️ Restaurant, café
- 🔧 Auto service
- 🦷 Clinic, dentist
- 🏨 Hotel, guest house
- 🏠 Real estate agency
- 🎓 Courses and local services

For each client we only change their own data: services, prices, opening
hours, address and phone. The language is detected automatically, so it works
for businesses in any country. For businesses where every request is highly
specific and needs a human immediately, the chat still collects name + phone
and forwards the lead to the owner.

## Languages

Volt AI Chatbot speaks **Bulgarian, English, German, Spanish, French, Turkish, Russian and
Korean** — greeting, quick buttons, booking questions and fallback messages.
Language is auto-detected (`language` in config → browser language → page `<html lang>` → English) and can
be forced with `window.BUSINESS_CONFIG = { language: "ko" }` — set it explicitly on single-language client sites, otherwise a visitor with an English browser will get English. In demo mode the
keyword matching understands all eight languages; with the AI backend, answers
are given in the customer's language.

## Pricing

> **All prices are in euros (€).**

| Package | Price |
|---|---|
| **Standard** — ready, prepared answers, Telegram + email leads, 8 languages, name+phone lead capture, setup, small monthly changes | **First payment €128 (€99 setup + €29 first month), then €29/mo** |
| **Pilot** — 7-day free trial, then monthly; no contract, cancel anytime | **First payment €0 — first 7 days free, then €29/mo** |
| **AI** — free AI conversation, Telegram + email leads, 8 languages, conversation summary/report | **First payment €198 (€149 setup + €49 first month), then €49/mo** |

Standard means ready, prepared answers; AI means a free AI conversation. Both deliver leads to Telegram + email in 8 languages. Booking is honest name+phone lead capture — the bot sends the lead and the business confirms the appointment. No contract, cancel anytime. [Terms of Use / Условия / 이용약관](terms.html) · [Privacy / Поверителност](privacy.html). Contact: voltaichatbot@gmail.com — Volt AI Chatbot, Burgas, Bulgaria.

## Partner programme

Recommend Volt AI Chatbot to businesses and earn **30% of the monthly fee**
for every client you bring — recurring, for as long as they stay subscribed
(€29/mo plan → €8.70/mo, €49/mo plan → €14.70/mo). You get a personal partner
code that is recorded with every enquiry, and commissions are calculated
from those records.
Details and the sign-up form: [Partners page](partners.html) ·
live: https://ghost123-ops.github.io/ai-chatbot-small-business/partners.html

## How it works

- **Quick buttons:** Prices / Opening hours / Book appointment / Address.
- **Instant answers** about services, prices, hours, address, phone, payment,
  parking and more — from the business's own data only.
- **Lead capture:** "Book appointment" asks for name, then phone, and sends the
  lead to the owner (backend endpoint / webhook → e-mail, Telegram or CRM). Every lead payload (webhook and `/api/lead`) includes `language`, `businessId` and `market` (e.g. `bg` / `en` / `kr`, configurable via `market` in `BUSINESS_CONFIG`).
- **Booking button:** when a customer wants an appointment, the chat shows a
  real booking button that opens the business's own online calendar
  (e.g. Cal.com) in a new tab.
- **Human handoff:** a "Talk to a human" button sends the lead — with the
  recent conversation as context — straight to the owner on Telegram, and the
  customer also sees the business phone number.
- **Honest fallback:** if a question is not understood, the chat says so and
  offers booking or a phone call instead of making things up. In the full
  version, questions the bot could not answer are logged for the owner, with
  a weekly digest, so the missing answers can be added.
- **Owner reporting (full version):** every lead arrives on Telegram and by
  email with a short AI summary, and once a month the owner gets a report of
  leads and unanswered questions.
- **Automatic activation via Stripe (full version):** the backend already
  implements the activation rules — a completed payment marks the client
  active, a failed payment leaves a 3-day grace period, and a cancelled
  subscription switches the chatbot off with a polite notice. The payment
  links do not carry the client ID yet, so the first client is connected
  manually and the automatic chain is proven end-to-end with the first real
  payment.

### Demo vs. full version — honestly

- **Demo (this repo, no key needed):** prepared keyword/FAQ answers in the
  languages above. Perfect for testing with potential clients. Served on its
  own, without a backend, it does **not** understand free conversation. The
  public live demo linked above is connected to the production backend, so
  free questions there are answered by the real AI from the demo business's
  server-side record; the `?trade=` and `?lang=` variants change the data
  shown on the page, while free AI answers use the server record.
- **Full version (private backend, not in this repo):** the widget talks to a
  privately hosted backend that connects it to a **real AI model** (Google
  Gemini, server-side). The API key stays on the server, never in the browser.
  The widget sends `businessId` with every `/api/chat` and `/api/lead`
  request, and the AI answers only from that business's record stored on the
  server — never from data sent by the browser, so prices cannot be changed
  from the page. (The widget also sends a `businessContext` object, which the
  server deliberately ignores.) Leads are forwarded via n8n + Telegram;
  payments use Stripe payment links. If the backend is unreachable, the
  widget shows a clear error message in the customer's language — it does not
  silently fall back to demo answers.

There is **no** follower/view/monetization automation or fake traffic in this
project — it is a customer-service tool.

## Quick start

Open `index.html` in a browser, or run a local server:

```bash
cd ai-chatbot-small-business
python3 -m http.server 8000   # then open http://localhost:8000
```

For the full version, point the widget at the private backend with `apiBase`
(and `businessId`) in `BUSINESS_CONFIG` — see "Embed on a website" below.
No backend code is included in this public repo.

## Embed on a website

```html
<link rel="stylesheet" href="widget.css">
<script>
  window.BUSINESS_CONFIG = {
    name: "My Salon",
    phone: "+1 555 123 4567",
    address: "12 Main Street",
    workingHours: "Mon – Fri: 09:00 – 18:00",
    // Full version (private backend):
    apiBase: "https://your-server.example.com",
    businessId: "my-salon", language: "en", market: "en", chatTimeoutMs: 20000,
    leadEndpoint: "https://your-server.example.com/api/lead"
    // services and faq — see config.example.json
  };
</script>
<script src="widget.js"></script>
```

Config notes:

- `name` is required for your own business. Without `name` the widget shows
  the built-in demo barbershop data; **with** `name` it starts empty, so
  nothing from the demo (prices, FAQ, phone) can leak into a client's chat.
  Also set `phone`, `workingHours`, `address`, `services` and `faq`; missing
  data is simply not offered by the chat (a console warning lists what is
  missing).
- `primaryColor: "#b91c1c"` recolours the chat to the client's brand (hex only).
- Booking flow: the phone is validated (7-15 digits), a consent line is shown
  before it is entered, "cancel" / a question / a quick button leaves the flow,
  and "Done" is shown only after the server confirmed the lead. Name and phone
  are never added to the chat history that is sent to the AI.
- With `apiBase` set, each chat/lead request also carries `businessContext`
  (the business data above, without `apiBase`/`leadEndpoint`). The production
  backend ignores it and answers only from its own server-side record for
  that `businessId` — browser data can never change the prices the AI quotes.

Without `apiBase` Volt AI Chatbot runs in demo mode. If Gemini times out (`chatTimeoutMs`, default 20s) or returns an error, it shows a clear `aiError` message in the customer's language (8 languages) instead of a silent fallback:
no silent demo fallback. A lead
without a lead endpoint cannot be sent: the customer sees a failure message
and nothing is stored in the browser.

## Files

| File | What it is |
|---|---|
| `index.html` | Volt AI Chatbot sales/demo page (BG/EN/한국어, SEO meta synced per language) with the chat embedded |
| `partners.html` | Partner programme page (30% recurring commission) with a sign-up form that posts straight to the owner |
| `widget.js` | Volt AI Chatbot logic — one file, no libraries, greeting + aiError in 8 languages, lead language/businessId/market, Gemini timeout |
| `widget.css` | Chat styles, mobile-friendly, accessible |
| `config.example.json` | Example business data structure |
| `privacy.html` | Volt AI Chatbot privacy policy (BG/EN/한국어) | 
| `tests.html` | Browser tests: Volt greeting/aiError in 8 languages, lead language/businessId/market, Gemini timeout/error, SEO meta BG/EN/KO (serve over HTTP and open) |

The production backend is private and is not part of this repo.

## Roadmap — upcoming AI upgrades

- 🤖 **Real AI model** connected by default (Google Gemini; answers only
  from business data, in the customer's language)
- 🎙️ **Voice** — customers talk to the chat, the chat talks back
- 💬 **WhatsApp / Instagram / Messenger** — the same assistant in the channels
  customers already use, with a shared inbox for the owner
- 📅 **Calendar booking** — real free slots, confirmations and reminders
- 💳 **Payments** — deposits and online payment inside the chat
- 📊 **Analytics** — top questions, leads per week, conversion tracking
- 🗂️ **CRM integrations** — leads straight into the tools the business uses
- 🌍 **More languages** and per-business tone/personality settings

## Contact

- Email: voltaichatbot@gmail.com
- Facebook Page: https://www.facebook.com/voltaichatbot
- Instagram: https://www.instagram.com/aibot.business/
- Live demo: https://ghost123-ops.github.io/ai-chatbot-small-business/

---

## Накратко на български

Volt AI Chatbot — лек чат за бизнеси на 8 езика (bg, en, de, es, fr, tr, ru, ko).
Отговаря веднага за цени, работно време и адрес и събира име и телефон за
запитвания и часове — заявките стигат до собственика (имейл/Telegram/CRM).
Става за салон, барбършоп, магазин, ресторант, автосервиз, клиника, хотел,
агенция за имоти, онлайн магазин, курсове и услуги.

- **Демо:** https://ghost123-ops.github.io/ai-chatbot-small-business/ —
  готови отговори по ключови думи, за тест пред клиенти; корейската версия е
  на `?lang=ko` с корейски демо данни.
- **Пълна версия:** частен backend (не е в това публично репо) свързва чата с
  истински AI модел (ключът стои само на сървъра); AI отговаря само от
  сървърния запис на бизнеса — данните от браузъра се игнорират нарочно,
  за да не може страницата да променя цените.
- **Цени (в евро):** Pilot първо плащане 0 € (първи месец безплатно), после 29 €/месец; Standard първо плащане 128 € (99 € инсталация + 29 € първи месец), после 29 €/месец; AI първо плащане 198 € (149 € инсталация + 49 € първи месец), после 49 €/месец. [Условия / Terms / 이용약관](terms.html).
- **Партньори:** 30% комисиона от месечната такса за всеки доведен клиент,
  докато е абониран — подробности и форма за записване:
  [Партньорска страница](partners.html).
- **Предстои:** истински AI по подразбиране, глас, WhatsApp/Instagram/
  Messenger, календар със свободни часове, плащания, анализи и CRM.

## Architecture

Public frontend/demo in this repo. Production backend is privately hosted on
Contabo (not in public repo), uses Google Gemini server-side, n8n + Telegram
for leads, Stripe payment links for Standard/AI.
