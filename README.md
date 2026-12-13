# AI Chat Widget for Small Businesses

A lightweight, embeddable website chat for small businesses — in **8 languages**.
Customers tap the chat button, ask about prices, opening hours and address, or
book an appointment, and get an instant answer — even at 23:00, when nobody is
at the phone. When a customer wants an appointment, the chat collects their
name and phone number so the business never loses the enquiry.

**▶ Live demo:** https://ghost123-ops.github.io/ai-chatbot-small-business/
(BG/EN toggle at the top, or add `?lang=en`)

## Who is it for?

Almost any small business that gets the same questions every day:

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

The widget speaks **Bulgarian, English, German, Spanish, French, Turkish, Russian and
Korean** — greeting, quick buttons, booking questions and fallback messages.
Language is auto-detected (page language → browser language → English) and can
be forced with `window.BUSINESS_CONFIG = { language: "en" }`. In demo mode the
keyword matching understands all eight languages; with the AI server, answers
are given in the customer's language.

## Pricing

| Package | Price |
|---|---|
| **Starter** — website chat with your services & prices, name+phone lead capture, setup, small monthly changes | **€99 one-time + €29/month** (≈ $269 + $53/month) |
| **Promo for the first 3 businesses** (in exchange for a testimonial) | **Pilot €0, then €29/month · AI €149 + €49/month** (≈ $159 + $42/month) |

## How it works

- **Quick buttons:** Prices / Opening hours / Book appointment / Address.
- **Instant answers** about services, prices, hours, address, phone, payment,
  parking and more — from the business's own data only.
- **Lead capture:** "Book appointment" asks for name, then phone, and sends the
  lead to the owner (server endpoint / webhook → e-mail, Telegram or CRM).
- **Human handoff:** on "I want a human" the chat gives the business phone
  number; in the full version the conversation can go to a shared inbox.
- **Honest fallback:** if a question is not understood, the chat says so and
  offers booking or a phone call instead of making things up.

### Demo vs. full version — honestly

- **Demo (this repo, no key needed):** prepared keyword/FAQ answers in the
  languages above. Perfect for testing with potential clients. It does **not**
  understand free conversation yet.
- **Full version (`server/`):** a small Node.js server (no external packages,
  Node 18+) that connects the widget to a **real AI model** through any
  Google Gemini AI. The API key stays on the server, never in the
  browser. The AI answers strictly from the business data and never invents
  prices. One server serves many clients via `server/businesses.json` and
  `businessId`. Without an AI key the server falls back to the demo answers,
  so everything can be tested immediately.

There is **no** follower/view/monetization automation or fake traffic in this
project — it is a customer-service tool.

## Quick start

Open `index.html` in a browser, or run a local server:

```bash
cd ai-chatbot-small-business
python3 -m http.server 8000   # then open http://localhost:8000
```

Full version:

```bash
cd server
cp .env.example .env   # add AI_API_KEY (server only!)
node server.js         # POST /api/chat, POST /api/lead, GET /health
```

See `DEPLOY.md` for hosting steps and costs.

## Embed on a website

```html
<link rel="stylesheet" href="widget.css">
<script>
  window.BUSINESS_CONFIG = {
    name: "My Salon",
    phone: "+1 555 123 4567",
    address: "12 Main Street",
    workingHours: "Mon – Fri: 09:00 – 18:00",
    // Full version:
    apiBase: "https://your-server.example.com",
    businessId: "my-salon",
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

Without `apiBase` the widget runs in demo mode. If the server is unreachable,
it automatically falls back to the demo answers. Leads without a
`leadEndpoint` are stored only in the browser's `localStorage` (demo).

## Files

| File | What it is |
|---|---|
| `index.html` | Sales/demo page (BG/EN) with the chat embedded |
| `widget.js` | Chat logic — one file, no libraries, 8 languages |
| `widget.css` | Chat styles, mobile-friendly, accessible |
| `config.example.json` | Example business data structure |
| `server/` | Node.js AI server (multi-client), Dockerfile, cloud-init |
| `DEPLOY.md` | Deployment guide, hosting options and costs |
| `ads/` | Ready-made ad texts (Facebook, Instagram, e-mail, …) |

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

- Facebook: https://www.facebook.com/profile.php?id=61556804540593
- Instagram: https://www.instagram.com/nuri11111111/
- Live demo: https://ghost123-ops.github.io/ai-chatbot-small-business/

---

## Накратко на български

Лек чат за уебсайт на малък бизнес на 8 езика (bg, en, de, es, fr, tr, ru, ko).
Отговаря веднага за цени, работно време и адрес и събира име и телефон за
запитвания и часове — заявките стигат до собственика (имейл/Telegram/CRM).
Става за салон, барбършоп, магазин, ресторант, автосервиз, клиника, хотел,
агенция за имоти, онлайн магазин, курсове и услуги.

- **Демо:** https://ghost123-ops.github.io/ai-chatbot-small-business/ —
  готови отговори по ключови думи, за тест пред клиенти.
- **Пълна версия:** `server/` свързва чата с истински AI модел (ключът стои
  само на сървъра); AI отговаря само с данните на бизнеса и не измисля цени.
- **Цени:** пилот 0 €, после 29 €/месец; стандарт 99 € + 29 €/месец; AI 149 € + 49 €/месец.
- **Предстои:** истински AI по подразбиране, глас, WhatsApp/Instagram/
  Messenger, календар със свободни часове, плащания, анализи и CRM.


## Architecture

Public frontend/demo in this repo. Production backend is privately hosted on Contabo (not in public repo), uses Google Gemini server-side, n8n + Telegram for leads, Stripe payment links for Standard/AI.
