/*
 * Volt AI Chatbot — библиотека с шаблони по занаят (етап 2, 16.12.2026)
 *
 * Готови конфигурационни пакети за BUSINESS_CONFIG: услуги, примерни цени,
 * работно време и FAQ за 4 занаята. ВСИЧКИ цени, адреси, телефони и линкове
 * тук са ПРИМЕРНИ заместители — при пускане на истински бизнес се заменят
 * с неговите данни. bookingUrl сочи към примерен Cal.com адрес
 * (https://cal.com/example-...) и също се заменя.
 *
 * Употреба на страница:
 *   <script src="templates/templates.js"></script>
 *   <script>
 *     var tpl = window.VOLT_TEMPLATES.dentist;         // barber | restaurant | dentist | beauty
 *     window.BUSINESS_CONFIG = Object.assign({}, tpl.bg, { apiBase: "...", businessId: "..." });
 *   </script>
 *   <script src="widget.js"></script>
 *
 * В демото (index.html) шаблонът се сменя с параметър ?trade=dentist
 * (езикът се взима от страницата: bg/en; за ko се ползва en вариантът).
 */
window.VOLT_TEMPLATES = {
  barber: {
    label: { bg: "Бръснарски салон", en: "Barbershop" },
    bg: {
      name: "Барбършоп „Пример“",
      tagline: "Мъжко подстригване и бръснене",
      greeting: "Здравейте! Аз съм виртуалният асистент на Барбършоп „Пример“. Мога да помогна с цени, работно време и запазване на час. Какво ви интересува?",
      phone: "+359 88 000 0000 (примерен телефон)",
      address: "гр. Бургас, ул. „Примерна“ 1 (примерен адрес)",
      workingHours: "Понеделник – Събота: 09:00 – 19:00\nНеделя: почивен ден",
      bookingUrl: "https://cal.com/example-barber",
      services: [
        { name: "Мъжко подстригване", price: "13 €" },
        { name: "Подстригване + брада", price: "18 €" },
        { name: "Оформяне на брада", price: "8 €" },
        { name: "Детско подстригване", price: "10 €" }
      ],
      faq: [
        { keywords: ["паркинг", "паркира"], answer: "Наблизо има платен паркинг, а в околните улици често се намират свободни места." },
        { keywords: ["карта", "плащане", "плащам", "кеш", "в брой"], answer: "Приемаме плащане в брой и с банкова карта." },
        { keywords: ["деца", "детско", "дете"], answer: "Да, подстригваме и деца. Детското подстригване е 10 € (примерна цена)." }
      ]
    },
    en: {
      name: "Barbershop “Example”",
      tagline: "Men's haircuts and shaving",
      greeting: "Hello! I am the virtual assistant of Barbershop “Example”. I can help with prices, opening hours and booking an appointment. What would you like to know?",
      phone: "+359 88 000 0000 (sample phone)",
      address: "Burgas, 1 Primerna St. (sample address)",
      workingHours: "Monday – Saturday: 09:00 – 19:00\nSunday: closed",
      bookingUrl: "https://cal.com/example-barber",
      services: [
        { name: "Men's haircut", price: "€13" },
        { name: "Haircut + beard", price: "€18" },
        { name: "Beard trim", price: "€8" },
        { name: "Kids' haircut", price: "€10" }
      ],
      faq: [
        { keywords: ["parking", "park"], answer: "There is a paid car park nearby, and free spaces are often available on the surrounding streets." },
        { keywords: ["card", "payment", "pay", "cash"], answer: "We accept payment in cash and by bank card." },
        { keywords: ["kids", "children", "child"], answer: "Yes, we cut children's hair too. A kids' haircut is €10 (sample price)." }
      ]
    }
  },

  restaurant: {
    label: { bg: "Ресторант", en: "Restaurant" },
    bg: {
      name: "Ресторант „Пример“",
      tagline: "Кухня и резервации",
      greeting: "Здравейте! Аз съм виртуалният асистент на Ресторант „Пример“. Мога да помогна с меню, цени, работно време и резервация на маса. Какво ви интересува?",
      phone: "+359 88 000 0000 (примерен телефон)",
      address: "гр. Бургас, ул. „Примерна“ 2 (примерен адрес)",
      workingHours: "Понеделник – Неделя: 10:00 – 23:00",
      bookingUrl: "https://cal.com/example-restaurant",
      services: [
        { name: "Обедно меню", price: "12 €" },
        { name: "Пица „Маргарита“", price: "11 €" },
        { name: "Салата „Цезар“", price: "9 €" },
        { name: "Десерт на деня", price: "6 €" }
      ],
      faq: [
        { keywords: ["доставка", "доставяте", "за вкъщи"], answer: "Да, правим доставки в града за поръчки над 15 € (примерно условие). Поръчка — на телефона на ресторанта." },
        { keywords: ["паркинг", "паркира"], answer: "Пред ресторанта има паркинг за гости." },
        { keywords: ["веган", "вегетариан", "без глутен"], answer: "Имаме вегетариански и веган ястия в менюто; за безглутенови варианти попитайте сервитьора." }
      ]
    },
    en: {
      name: "Restaurant “Example”",
      tagline: "Kitchen and table reservations",
      greeting: "Hello! I am the virtual assistant of Restaurant “Example”. I can help with the menu, prices, opening hours and booking a table. What would you like to know?",
      phone: "+359 88 000 0000 (sample phone)",
      address: "Burgas, 2 Primerna St. (sample address)",
      workingHours: "Monday – Sunday: 10:00 – 23:00",
      bookingUrl: "https://cal.com/example-restaurant",
      services: [
        { name: "Lunch menu", price: "€12" },
        { name: "Pizza Margherita", price: "€11" },
        { name: "Caesar salad", price: "€9" },
        { name: "Dessert of the day", price: "€6" }
      ],
      faq: [
        { keywords: ["delivery", "deliver", "takeaway"], answer: "Yes, we deliver within the city for orders over €15 (sample condition). Order by phone." },
        { keywords: ["parking", "park"], answer: "There is guest parking in front of the restaurant." },
        { keywords: ["vegan", "vegetarian", "gluten"], answer: "We have vegetarian and vegan dishes on the menu; ask your waiter about gluten-free options." }
      ]
    }
  },

  dentist: {
    label: { bg: "Зъболекар", en: "Dentist" },
    bg: {
      name: "Дентална клиника „Пример“",
      tagline: "Прегледи, лечение и профилактика",
      greeting: "Здравейте! Аз съм виртуалният асистент на Дентална клиника „Пример“. Мога да помогна с цени, работно време и запазване на час за преглед. Какво ви интересува?",
      phone: "+359 88 000 0000 (примерен телефон)",
      address: "гр. Бургас, ул. „Примерна“ 3 (примерен адрес)",
      workingHours: "Понеделник – Петък: 09:00 – 18:00\nСъбота и неделя: почивни дни",
      bookingUrl: "https://cal.com/example-dentist",
      services: [
        { name: "Преглед", price: "30 €" },
        { name: "Почистване на зъбен камък", price: "50 €" },
        { name: "Пломба", price: "60 €" },
        { name: "Избелване", price: "150 €" }
      ],
      faq: [
        { keywords: ["боли", "болка", "спешно", "спешен"], answer: "При силна болка се обадете веднага на телефона на клиниката — стараем се спешните случаи да се приемат същия ден." },
        { keywords: ["нзок", "здравна каса", "застраховка"], answer: "Работим с частни пациенти; за конкретни дейности по здравна каса попитайте при записването (примерен отговор — заменете с реалната практика на клиниката)." },
        { keywords: ["упойка", "анестезия", "страх"], answer: "Лечението е с местна упойка. Ако имате притеснения, кажете при записването и лекарят ще ги вземе предвид." },
        { keywords: ["деца", "детски", "дете"], answer: "Да, приемаме и деца за преглед и лечение." }
      ]
    },
    en: {
      name: "Dental Clinic “Example”",
      tagline: "Check-ups, treatment and prevention",
      greeting: "Hello! I am the virtual assistant of Dental Clinic “Example”. I can help with prices, opening hours and booking a check-up. What would you like to know?",
      phone: "+359 88 000 0000 (sample phone)",
      address: "Burgas, 3 Primerna St. (sample address)",
      workingHours: "Monday – Friday: 09:00 – 18:00\nSaturday and Sunday: closed",
      bookingUrl: "https://cal.com/example-dentist",
      services: [
        { name: "Check-up", price: "€30" },
        { name: "Tartar cleaning", price: "€50" },
        { name: "Filling", price: "€60" },
        { name: "Teeth whitening", price: "€150" }
      ],
      faq: [
        { keywords: ["pain", "hurts", "emergency", "urgent"], answer: "If you are in severe pain, call the clinic right away — we try to see emergencies the same day." },
        { keywords: ["insurance", "cover"], answer: "We work with private patients; ask about specific coverage when booking (sample answer — replace with the clinic's real practice)." },
        { keywords: ["anaesthesia", "anesthesia", "afraid", "fear"], answer: "Treatment is done under local anaesthesia. If you are anxious, mention it when booking and the dentist will take it into account." },
        { keywords: ["kids", "children", "child"], answer: "Yes, we also see children for check-ups and treatment." }
      ]
    }
  },

  beauty: {
    label: { bg: "Козметичен салон", en: "Beauty salon" },
    bg: {
      name: "Козметичен салон „Пример“",
      tagline: "Маникюр, педикюр и грижа за лицето",
      greeting: "Здравейте! Аз съм виртуалният асистент на Козметичен салон „Пример“. Мога да помогна с цени, работно време и запазване на час. Какво ви интересува?",
      phone: "+359 88 000 0000 (примерен телефон)",
      address: "гр. Бургас, ул. „Примерна“ 4 (примерен адрес)",
      workingHours: "Понеделник – Събота: 09:00 – 19:00\nНеделя: почивен ден",
      bookingUrl: "https://cal.com/example-beauty",
      services: [
        { name: "Маникюр", price: "25 €" },
        { name: "Педикюр", price: "35 €" },
        { name: "Почистване на лице", price: "45 €" },
        { name: "Кола маска (крака)", price: "15 €" }
      ],
      faq: [
        { keywords: ["гел", "гель", "лакове", "продукти"], answer: "Работим с професионални продукти; конкретните марки можете да видите на място в салона (примерен отговор)." },
        { keywords: ["алергия", "алергии", "чувствителна кожа"], answer: "Ако имате алергии или чувствителна кожа, кажете при записването — преди процедура може да се направи тест." },
        { keywords: ["карта", "плащане", "плащам", "кеш", "в брой"], answer: "Приемаме плащане в брой и с банкова карта." }
      ]
    },
    en: {
      name: "Beauty Salon “Example”",
      tagline: "Manicure, pedicure and facial care",
      greeting: "Hello! I am the virtual assistant of Beauty Salon “Example”. I can help with prices, opening hours and booking an appointment. What would you like to know?",
      phone: "+359 88 000 0000 (sample phone)",
      address: "Burgas, 4 Primerna St. (sample address)",
      workingHours: "Monday – Saturday: 09:00 – 19:00\nSunday: closed",
      bookingUrl: "https://cal.com/example-beauty",
      services: [
        { name: "Manicure", price: "€25" },
        { name: "Pedicure", price: "€35" },
        { name: "Facial cleansing", price: "€45" },
        { name: "Waxing (legs)", price: "€15" }
      ],
      faq: [
        { keywords: ["gel", "products", "brands"], answer: "We work with professional products; you can see the specific brands at the salon (sample answer)." },
        { keywords: ["allergy", "allergies", "sensitive skin"], answer: "If you have allergies or sensitive skin, tell us when booking — a patch test can be done before the procedure." },
        { keywords: ["card", "payment", "pay", "cash"], answer: "We accept payment in cash and by bank card." }
      ]
    }
  }
};
