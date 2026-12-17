import {
  LOCALES,
  type AllergenId,
  type BookingError,
  type CategoryId,
  type Dish,
  type HallSnapshot,
  type Locale,
  type MenuCopy,
  type PortionUnit,
  type TableId,
  type TableStatus,
  type VisitDate,
  type ZoneId,
} from "../types/bistro";

export const DEFAULT_LOCALE: Locale = "uk";
export const LOCALE_STORAGE_KEY = "tlevo.locale";
export const LOCALE_LABELS = { uk: "UK", en: "EN" } as const satisfies Record<Locale, string>;
export const LOCALE_TAGS = { uk: "uk-UA", en: "en-GB" } as const satisfies Record<Locale, string>;

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

function forms(one: string, few: string, many = few) {
  return { one, few, many, other: few };
}

const uk = {
  brand: "TLEVO",
  meta: {
    title: "TLEVO · Гастробістро на вугіллі",
    description: "Роздивіться страви в 3D, оберіть столик і замовте вечерю до свого приходу.",
  },
  language: { label: "Мова сайту", uk: "Українська", en: "Англійська" },
  nav: {
    label: "Головна навігація", home: "Головна", menu: "3D-меню",
    booking: "Бронювання", kitchen: "Кухня", skip: "До вмісту",
    open: "Відкрити навігацію", close: "Закрити навігацію",
  },
  common: {
    close: "Закрити", retry: "Спробувати ще", back: "Назад",
    optional: "Необов’язково", loading: "Завантажуємо…",
  },
  hero: {
    eyebrow: "Гастробістро на вугіллі",
    title: "Смак повільного вогню",
    intro: "Готуємо без поспіху. На жарі краї глив стають хрусткими, а мед на зрізі груші темнішає до кольору бурштину.",
    book: "Забронювати столик", explore: "Відкрити 3D-меню",
    signature: "Фірмова страва",
  },
  hall: {
    label: "Зал зараз",
    status: { open: "Відчинено", closed: "Зачинено" } satisfies Record<HallSnapshot["status"], string>,
    full: "Усі столики зайняті", updated: "Оновлено",
    checking: "Перевіряємо столики…", unavailable: "Дані про зал тимчасово недоступні.",
  },
  counts: {
    guests: forms("гість", "гості", "гостей"),
    seats: forms("місце", "місця", "місць"),
    availableTables: forms("вільний столик", "вільні столики", "вільних столиків"),
    portions: forms("порція", "порції", "порцій"),
  },
  units: {
    portion: { g: "г", ml: "мл" } satisfies Record<PortionUnit, string>,
    kcal: "ккал", minutes: "хв",
  },
  menu: {
    title: "З вогню до столу", categories: "Категорії меню", all: "Усе меню",
    previous: "Попередня страва", next: "Наступна страва",
    portion: "Порція", calories: "Калорійність", preparation: "Час подачі",
    ingredients: "Склад", allergens: "Алергени", pairing: "Що пити", price: "Ціна",
    add: "До передзамовлення", added: "Додано до передзамовлення",
    unavailable: "Сьогодні страва недоступна", viewOrder: "Моє замовлення",
  },
  categories: {
    coffee: "Спешелті-кава", mains: "Основні страви", desserts: "Авторські десерти",
  } satisfies Record<CategoryId, string>,
  allergens: {
    milk: "Молоко", hazelnut: "Фундук", celery: "Селера",
  } satisfies Record<AllergenId, string>,
  viewer: {
    label: "Огляд страви у 3D", loading: "Готуємо 3D-модель…",
    drag: "Потягніть, щоб обернути. Натисніть на мітку, щоб дізнатися більше.",
    keyboard: "Стрілки обертають страву. Клавіші + і − змінюють масштаб.",
    rotateLeft: "Обернути ліворуч", rotateRight: "Обернути праворуч",
    zoomIn: "Наблизити", zoomOut: "Віддалити", reset: "Початковий ракурс",
    pause: "Зупинити обертання", play: "Відновити обертання",
    details: "Деталі подачі", show: "Показати мітки", hide: "Сховати мітки",
    closeDetail: "Закрити опис", fallback: "3D-модель недоступна. Деталі подачі є під зображенням.",
    image: "Зображення", model: "3D-модель", retry: "Завантажити 3D ще раз",
  },
  dishes: {
    cortado: {
      name: "Медовий кортадо",
      description: "Подвійне еспресо й тепле молоко порівну. На дні склянки залишається крапля каштанового меду.",
      alt: "Кортадо в низькій склянці з тонким шаром молочної піни.",
      ingredients: "Еспресо, молоко, каштановий мед.",
      pairing: "Келих газованої води між ковтками освіжає піднебіння.",
      hotspots: {
        espresso: { title: "Еспресо", description: "Зерно середнього обсмаження дає смак какао й стиглої вишні." },
        foam: { title: "Мікропіна", description: "Тонкий шар піни з крихітними бульбашками робить перший ковток шовковистим." },
        honey: { title: "Каштановий мед", description: "Перемішайте каву, щоб відчути легку гірчинку меду." },
      },
    },
    oysterMushrooms: {
      name: "Гливи на вугіллі",
      description: "Ціле гроно глив із хрусткими краями на м’якій поленті. Поряд — ложка насиченого грибного соусу.",
      alt: "Рум’яні гливи на золотистій поленті з темним грибним соусом.",
      ingredients: "Гливи, кукурудзяна крупа, молоко, вершкове масло, грибний бульйон, селера, чебрець.",
      pairing: "Холодний улун із нотами печеного яблука.",
      hotspots: {
        edges: { title: "Хрусткі краї", description: "Притискаємо гливи до решітки. Краї підсмажуються, а середина зберігає сік." },
        polenta: { title: "Полента", description: "Додаємо холодне вершкове масло наприкінці, щоб полента повільно стікала з ложки." },
        jus: { title: "Грибний соус", description: "Виварюємо бульйон із селерою та чебрецем до густоти сиропу." },
      },
    },
    pear: {
      name: "Груша з печі",
      description: "Тепла груша в медовій глазурі, прохолодний сметанний крем і хрумке гречане праліне.",
      alt: "Половинка запеченої груші з бурштиновою глазур’ю, білим кремом і крихтою праліне.",
      ingredients: "Груша, мед, сметана, гречка, фундук, цукор, морська сіль.",
      pairing: "Чорний чай із бергамотом підкреслює кислинку крему.",
      hotspots: {
        glaze: { title: "Медова глазур", description: "Поливаємо грушу власним соком і медом, доки зріз не вкриється тонкою карамельною скоринкою." },
        cream: { title: "Сметанний крем", description: "Відціджуємо сметану всю ніч. Холодний крем поволі тане поруч із теплою грушею." },
        praline: { title: "Гречане праліне", description: "Ламаємо карамель з обсмаженою гречкою та фундуком просто перед подачею." },
      },
    },
  } satisfies MenuCopy,
  zones: { window: "Біля вікна", hearth: "Біля печі", alcove: "У ніші" } satisfies Record<ZoneId, string>,
  tables: {
    "01": "Світанок", "02": "Сутінки", "03": "Іскра", "04": "Жар", "05": "Тиша",
  } satisfies Record<TableId, string>,
  floor: {
    title: "Оберіть столик", label: "Схема залу", zone: "Зона", all: "Усі зони",
    table: "Столик", capacity: "Місць", selected: "Ваш столик", choose: "Обрати",
    status: { available: "Вільний", reserved: "Заброньовано", selected: "Обрано" } satisfies Record<TableStatus, string>,
    needSlot: "Спершу оберіть дату й час.", tooSmall: "Замало місць",
    empty: "Тут немає вільних столиків для вашої компанії. Змініть зону або час.",
    refresh: "Оновити наявність", loadError: "Не вдалося перевірити вільні столики.",
  },
  booking: {
    title: "Ваш столик у TLEVO", date: "Дата", time: "Час", guests: "Кількість гостей",
    chooseDate: "Оберіть дату", chooseTime: "Оберіть час", today: "Сьогодні", tomorrow: "Завтра",
    previousMonth: "Попередній місяць", nextMonth: "Наступний місяць",
    noSlots: "На цей день вільного часу немає. Оберіть іншу дату.",
    moreGuests: "Додати гостя", fewerGuests: "Зменшити кількість гостей",
    guestName: "Ваше ім’я", nameHint: "На яке ім’я забронювати столик?",
    wishes: "Побажання", wishesHint: "Наприклад, потрібен дитячий стільчик",
    review: "Деталі бронювання", confirm: "Забронювати", submitting: "Бронюємо…",
    changed: "Умови бронювання змінилися. Оберіть столик ще раз.",
  },
  preorder: {
    title: "Передзамовлення", include: "Подати до мого приходу",
    empty: "Додайте страви з меню або забронюйте лише столик.",
    browse: "Обрати страви", quantity: "Кількість", increase: "Додати порцію",
    decrease: "Зменшити кількість порцій", remove: "Прибрати з передзамовлення",
    removed: "Страву прибрано", total: "Разом", none: "Без передзамовлення",
  },
  errors: {
    invalidDate: "Оберіть доступну дату, починаючи із сьогоднішнього дня.",
    invalidTime: "Оберіть доступний час на цей день.",
    invalidGuests: "Оберіть кількість гостей зі списку.",
    missingTable: "Оберіть столик на схемі залу.",
    insufficientSeats: "За цим столиком замало місць. Оберіть більший.",
    tableTaken: "Цей столик щойно забронювали. Оберіть інший столик або час.",
    invalidName: "Вкажіть ім’я гостя.", longWishes: "Скоротіть текст побажань.",
    invalidPreorder: "Склад меню змінився. Перевірте передзамовлення.",
    tooLate: "Ми не встигнемо приготувати страви. Оберіть пізніший час або вимкніть передзамовлення.",
    network: "Зв’язок перервався. Перевірте з’єднання та повторіть спробу.",
    server: "Не вдалося підтвердити бронювання. Спробуйте ще раз.",
  } satisfies Record<BookingError, string>,
  invitation: {
    title: "Чекаємо на вас у TLEVO", confirmed: "Бронювання підтверджено",
    code: "Номер бронювання", guest: "Гість", visit: "Дата й час", party: "Гості",
    table: "Столик", zone: "Зона", wishes: "Побажання", preorder: "До вашого приходу",
    total: "Сума передзамовлення", hint: "Покажіть цю картку, коли завітаєте.",
    save: "Зберегти картку", saved: "Картку збережено", done: "Готово",
    saveError: "Не вдалося зберегти картку. Зробіть знімок екрана.",
  },
  kitchen: {
    title: "Коли полум’я стихає",
    text: "Поки дрова прогорають, ми збиваємо крем і варимо поленту. Гливи кладемо просто над вугіллям, а груші печемо в теплі, яке тримає камінь.",
    metrics: {
      cream: { value: "12 год", label: "відціджуємо сметану для крему" },
      pear: { value: "35 хв", label: "запікаємо грушу" },
      coffee: { value: "1 ∶ 1", label: "еспресо й молоко в кортадо" },
    },
  },
  footer: { nav: "Навігація внизу сторінки", top: "Нагору" },
};

export type Dictionary = typeof uk;

const en: Dictionary = {
  brand: "TLEVO",
  meta: {
    title: "TLEVO · Charcoal bistro",
    description: "Explore the dishes in 3D, choose your table and pre-order dinner for your arrival.",
  },
  language: { label: "Site language", uk: "Ukrainian", en: "English" },
  nav: {
    label: "Main navigation", home: "Home", menu: "3D menu",
    booking: "Reservations", kitchen: "Kitchen", skip: "Skip to content",
    open: "Open navigation", close: "Close navigation",
  },
  common: {
    close: "Close", retry: "Try again", back: "Back",
    optional: "Optional", loading: "Loading…",
  },
  hero: {
    eyebrow: "Charcoal bistro",
    title: "The taste of a slow fire",
    intro: "We give the embers time to crisp the edges of oyster mushrooms and turn the honey on a cut pear deep amber.",
    book: "Book a table", explore: "Explore the 3D menu",
    signature: "Signature dish",
  },
  hall: {
    label: "Dining room now",
    status: { open: "Open", closed: "Closed" },
    full: "All tables taken", updated: "Updated",
    checking: "Checking tables…", unavailable: "We can’t show live table counts right now.",
  },
  counts: {
    guests: forms("guest", "guests"),
    seats: forms("seat", "seats"),
    availableTables: forms("table available", "tables available"),
    portions: forms("portion", "portions"),
  },
  units: {
    portion: { g: "g", ml: "ml" },
    kcal: "kcal", minutes: "min",
  },
  menu: {
    title: "From fire to table", categories: "Menu categories", all: "Full menu",
    previous: "Previous dish", next: "Next dish",
    portion: "Serving size", calories: "Calories", preparation: "Ready in",
    ingredients: "Ingredients", allergens: "Allergens", pairing: "Drink pairing", price: "Price",
    add: "Add to pre-order", added: "Added to pre-order",
    unavailable: "Unavailable today", viewOrder: "My order",
  },
  categories: {
    coffee: "Specialty coffee", mains: "Mains", desserts: "Signature desserts",
  },
  allergens: {
    milk: "Milk", hazelnut: "Hazelnut", celery: "Celery",
  },
  viewer: {
    label: "3D dish viewer", loading: "Loading 3D model…",
    drag: "Drag to rotate. Select a marker to explore a detail.",
    keyboard: "Use the arrow keys to rotate and + or − to zoom.",
    rotateLeft: "Rotate left", rotateRight: "Rotate right",
    zoomIn: "Zoom in", zoomOut: "Zoom out", reset: "Reset view",
    pause: "Pause rotation", play: "Resume rotation",
    details: "Plating details", show: "Show markers", hide: "Hide markers",
    closeDetail: "Close detail", fallback: "3D is unavailable. Explore the details below the image.",
    image: "Image", model: "3D model", retry: "Reload 3D model",
  },
  dishes: {
    cortado: {
      name: "Honey cortado",
      description: "A double espresso with an equal pour of warm milk. A drop of chestnut honey settles at the bottom of the glass.",
      alt: "A cortado in a short glass topped with a thin layer of milk foam.",
      ingredients: "Espresso, milk, chestnut honey.",
      pairing: "Sparkling water refreshes the palate between sips.",
      hotspots: {
        espresso: { title: "Espresso", description: "A medium roast brings out notes of cocoa and ripe cherry." },
        foam: { title: "Microfoam", description: "A thin layer of tiny bubbles gives the first sip a silky texture." },
        honey: { title: "Chestnut honey", description: "Give it a stir to bring out the honey’s gently bitter finish." },
      },
    },
    oysterMushrooms: {
      name: "Charred oyster mushrooms",
      description: "A whole cluster of crisp-edged oyster mushrooms on soft polenta, with a spoonful of rich mushroom jus.",
      alt: "Browned oyster mushrooms on golden polenta with dark mushroom jus.",
      ingredients: "Oyster mushrooms, cornmeal, milk, butter, mushroom stock, celery, thyme.",
      pairing: "Cold-brewed oolong with notes of baked apple.",
      hotspots: {
        edges: { title: "Crisp edges", description: "We press the mushrooms against the grill to crisp the edges while the centres stay juicy." },
        polenta: { title: "Polenta", description: "A last knob of cold butter lets the polenta slip slowly off the spoon." },
        jus: { title: "Mushroom jus", description: "We reduce the stock with celery and thyme until it coats the spoon like syrup." },
      },
    },
    pear: {
      name: "Hearth-roasted pear",
      description: "Warm honey-glazed pear with cool soured cream and a crackle of buckwheat praline.",
      alt: "Half a roasted pear with amber glaze, white cream and shards of praline.",
      ingredients: "Pear, honey, soured cream, buckwheat, hazelnuts, sugar, sea salt.",
      pairing: "Black tea with bergamot brings out the tang of the cream.",
      hotspots: {
        glaze: { title: "Honey glaze", description: "We baste the pear with honey and its own juices until a thin caramel crust forms on the cut side." },
        cream: { title: "Soured cream", description: "We strain the cream overnight. It slowly melts beside the warm pear." },
        praline: { title: "Buckwheat praline", description: "We break the caramel studded with toasted buckwheat and hazelnuts just before serving." },
      },
    },
  },
  zones: { window: "By the window", hearth: "By the hearth", alcove: "In the alcove" },
  tables: {
    "01": "Dawn", "02": "Dusk", "03": "Spark", "04": "Ember", "05": "Stillness",
  },
  floor: {
    title: "Choose your table", label: "Dining room layout", zone: "Area", all: "All areas",
    table: "Table", capacity: "Seats", selected: "Your table", choose: "Choose",
    status: { available: "Available", reserved: "Reserved", selected: "Selected" },
    needSlot: "Choose a date and time first.", tooSmall: "Too few seats",
    empty: "No tables here fit your party at this time. Try another area or time.",
    refresh: "Refresh availability", loadError: "We couldn’t check table availability.",
  },
  booking: {
    title: "Your table at TLEVO", date: "Date", time: "Time", guests: "Party size",
    chooseDate: "Choose a date", chooseTime: "Choose a time", today: "Today", tomorrow: "Tomorrow",
    previousMonth: "Previous month", nextMonth: "Next month",
    noSlots: "There are no times left on this date. Choose another day.",
    moreGuests: "Add a guest", fewerGuests: "Remove a guest",
    guestName: "Your name", nameHint: "What name should we put on the booking?",
    wishes: "Special requests", wishesHint: "For example, we’ll need a high chair",
    review: "Booking details", confirm: "Confirm booking", submitting: "Booking…",
    changed: "Your selection has changed. Choose a table for the new booking details.",
  },
  preorder: {
    title: "Pre-order", include: "Serve on arrival",
    empty: "Add dishes from the menu or book just the table.",
    browse: "Choose dishes", quantity: "Quantity", increase: "Add a portion",
    decrease: "Remove a portion", remove: "Remove from pre-order",
    removed: "Dish removed", total: "Total", none: "No pre-order",
  },
  errors: {
    invalidDate: "Choose an available date from today onwards.",
    invalidTime: "Choose an available time for this date.",
    invalidGuests: "Choose a party size from the list.",
    missingTable: "Choose a table on the seating plan.",
    insufficientSeats: "This table is too small for your party. Choose a larger one.",
    tableTaken: "Someone just booked this table. Choose another table or time.",
    invalidName: "Enter a guest name.", longWishes: "Please shorten your special requests.",
    invalidPreorder: "The menu has changed. Review your pre-order.",
    tooLate: "We need more time to prepare your dishes. Choose a later time or turn off the pre-order.",
    network: "Connection lost. Check your connection and try again.",
    server: "We couldn’t confirm your booking. Please try again.",
  },
  invitation: {
    title: "See you at TLEVO", confirmed: "Booking confirmed",
    code: "Booking reference", guest: "Guest name", visit: "Date and time", party: "Guests",
    table: "Table", zone: "Area", wishes: "Special requests", preorder: "On arrival",
    total: "Pre-order total", hint: "Show this card when you arrive.",
    save: "Save card", saved: "Card saved", done: "Done",
    saveError: "We couldn’t save the card. Take a screenshot instead.",
  },
  kitchen: {
    title: "When the flames die down",
    text: "As the wood burns down, we whip the cream and stir the polenta. The mushrooms go straight over the embers. The pears bake in the heat held by the stone.",
    metrics: {
      cream: { value: "12 hrs", label: "to strain the soured cream" },
      pear: { value: "35 min", label: "to roast the pear" },
      coffee: { value: "1 ∶ 1", label: "espresso to milk in a cortado" },
    },
  },
  footer: { nav: "Footer navigation", top: "Back to top" },
};

export const dictionaries = { uk, en } satisfies Record<Locale, Dictionary>;

export function formatCount(locale: Locale, kind: keyof Dictionary["counts"], count: number): string {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("count");
  const tag = LOCALE_TAGS[locale];
  const plural = new Intl.PluralRules(tag).select(count);
  const words = dictionaries[locale].counts[kind];
  const form = plural === "one" || plural === "few" || plural === "many" ? plural : "other";
  return `${count.toLocaleString(tag)}\u00a0${words[form]}`;
}

export function formatPrice(locale: Locale, kopiyky: number): string {
  if (!Number.isSafeInteger(kopiyky) || kopiyky < 0) throw new RangeError("kopiyky");
  return new Intl.NumberFormat(LOCALE_TAGS[locale], {
    style: "currency",
    currency: "UAH",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: kopiyky % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(kopiyky / 100);
}

export function formatPortion(locale: Locale, { amount, unit }: Dish["portion"]): string {
  return `${amount.toLocaleString(LOCALE_TAGS[locale])}\u00a0${dictionaries[locale].units.portion[unit]}`;
}

// Keep a calendar day unchanged even if the guest is in a different time zone.
export function formatVisitDate(locale: Locale, date: VisitDate): string {
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.valueOf()) || day.toISOString().slice(0, 10) !== date) {
    throw new RangeError("date");
  }
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(day);
}
