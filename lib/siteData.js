// Единый источник данных для публичной части сайта (page.jsx, Cards.jsx) и
// админ-панели (AdminModal.jsx). Хранится централизованно на сервере (в
// файле data/site-data.json, через /api/site-data) — поэтому изменения из
// админки видят ВСЕ посетители сайта, а не только тот браузер, где их
// сохранили. Все компоненты читают/пишут через эти хелперы, чтобы схема не
// разъезжалась между ними.

const SITE_DATA_ENDPOINT = '/api/site-data';

// Кастомное событие: рассылается при сохранении, чтобы страница и карточки
// в этой же вкладке могли перечитать данные сразу же, не дожидаясь опроса
// сервера по таймеру.
export const SITE_DATA_EVENT = 'xc:site-data-updated';

export const DEFAULT_SITE_DATA = {
  // Имя/логотип — используется в шапке и футере
  brand: 'Xc',

  // Маленькая иконка рядом с названием в шапке. src — картинка (base64),
  // radius — скругление углов в пикселях, задаётся ползунком в админке через
  // CSS-переменную --brand-icon-radius.
  brandIcon: {
    src: 'data:image/png;base64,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',
    radius: 6,
  },

  // Хиро-блок на весь экран
  hero: {
    badge: 'система активна',
    title: 'Интерфейсы на стыке стекла и кода',
    subtitle:
      'Я — независимый разработчик и дизайнер интерфейсов. Работаю один, без команды: веду проект от идеи до продакшена, где анимация, свет и структура работают заодно.',
    ctaPrimary: 'Начать проект',
    ctaSecondary: 'Смотреть подход',
  },

  // Чипы статуса под хиро-блоком
  statusChips: [
    { id: 'c1', label: 'uptime', value: '100%' },
    { id: 'c2', label: 'ответ', value: '< 24ч' },
    { id: 'c3', label: 'проектов', value: '40+' },
    { id: 'c4', label: 'стек', value: 'Next.js' },
  ],

  // Подписи у 3D-сцены с чёрной дырой — без «характеристик», просто ярлык
  scene: {
    label: 'TON 618',
    hint: 'перетащи — вращение · колесо — зум',
  },

  // Секция "Профиль"
  profileSection: {
    title: 'Профиль',
    subtitle: 'Статус, видео и то, чем сейчас занимаюсь.',
  },
  about:
    'Пишу интерфейсы на стыке дизайна и кода. Люблю стекло, свет и точную анимацию — и терминалы, в которых можно жить. Работаю один, без команды — от брифа до релиза.',
  status: {
    text: 'На связи · собираю новый релиз',
    online: true,
  },
  tracks: [
    { id: 't1', title: 'Nightcall', artist: 'Kavinsky', duration: 257 },
    { id: 't2', title: 'Resonance', artist: 'HOME', duration: 213 },
    { id: 't3', title: 'Redline', artist: 'Rezz', duration: 198 },
    { id: 't4', title: 'Digital Love', artist: 'Daft Punk', duration: 301 },
  ],
  favoriteArtists: ['Kavinsky', 'HOME', 'Daft Punk', 'Boards of Canada', 'Rezz'],
  projects: [
    {
      id: 'p1',
      title: 'TON 618',
      tag: 'WebGL',
      description: 'Процедурная 3D-сцена сверхмассивной чёрной дыры на Canvas.',
      url: '#',
    },
    {
      id: 'p2',
      title: 'Xc Web OS',
      tag: 'Next.js',
      description: 'Личный сайт-система в стиле iOS Liquid Glass.',
      url: '#',
    },
    {
      id: 'p3',
      title: 'Glass UI Kit',
      tag: 'Design',
      description: 'Библиотека карточек и компонентов на Tailwind CSS.',
      url: '#',
    },
  ],
  links: [
    { id: 'l1', label: 'GitHub', url: 'https://github.com/XClol-xc', icon: 'github' },
    { id: 'l2', label: 'Telegram', url: 'https://t.me/Xc_Xc_Xc_Xc', icon: 'telegram' },
    { id: 'l3', label: 'Канал', url: 'https://t.me/cyberPr0ject', icon: 'telegram' },
  ],

  // Секция "Принципы"
  principlesSection: {
    title: 'Как я работаю',
    subtitle: 'Три принципа, на которых держится каждый проект — от лендинга до продуктового интерфейса.',
  },
  principles: [
    {
      id: 'pr1',
      glyph: '</>',
      title: 'Дизайн-инженерия',
      text: 'От вайрфрейма до продакшена: интерфейс собирается сразу в коде, без разрыва между дизайном и вёрсткой.',
    },
    {
      id: 'pr2',
      glyph: '◐',
      title: 'Движение со смыслом',
      text: 'Анимация появляется там, где меняется состояние — открытие, подтверждение, переход — а не ради украшения.',
    },
    {
      id: 'pr3',
      glyph: '▢',
      title: 'Стеклянная система',
      text: 'Единая библиотека карточек, границ и теней на основе iOS Liquid Glass — предсказуемая и лёгкая в расширении.',
    },
  ],

  // Секция "Стек"
  stackSection: {
    eyebrow: '$ xc --stack',
    title: 'Собрано на предсказуемых инструментах',
  },
  stack: ['Next.js 14', 'App Router', 'Tailwind CSS', 'Framer Motion'],

  // Секция "Контакты"
  contactSection: {
    title: 'Готовы начать?',
    subtitle: 'Опишите задачу — вернусь с планом и сроками в течение дня.',
    buttonLabel: 'Написать мне',
    telegram: 'https://t.me/Xc_Xc_Xc_Xc',
    terminalLine: '$ xc contact --start',
  },

  // Футер
  footer: {
    text: '© 2026 Xc. Сделано на Next.js.',
  },
};

// Сливает сохранённые данные с дефолтами (в т.ч. по вложенным объектам) —
// так старые записи не ломаются, если схема расширяется, а новые секции
// всё равно получают дефолтные значения.
function mergeWithDefaults(parsed) {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_SITE_DATA;
  return {
    ...DEFAULT_SITE_DATA,
    ...parsed,
    hero: { ...DEFAULT_SITE_DATA.hero, ...(parsed.hero || {}) },
    brandIcon: { ...DEFAULT_SITE_DATA.brandIcon, ...(parsed.brandIcon || {}) },
    scene: { ...DEFAULT_SITE_DATA.scene, ...(parsed.scene || {}) },
    profileSection: { ...DEFAULT_SITE_DATA.profileSection, ...(parsed.profileSection || {}) },
    principlesSection: { ...DEFAULT_SITE_DATA.principlesSection, ...(parsed.principlesSection || {}) },
    stackSection: { ...DEFAULT_SITE_DATA.stackSection, ...(parsed.stackSection || {}) },
    contactSection: { ...DEFAULT_SITE_DATA.contactSection, ...(parsed.contactSection || {}) },
    footer: { ...DEFAULT_SITE_DATA.footer, ...(parsed.footer || {}) },
    status: { ...DEFAULT_SITE_DATA.status, ...(parsed.status || {}) },
  };
}

// Читает актуальные данные сайта с сервера (общие для всех посетителей).
// На сервере (SSR) и при сетевой ошибке отдаёт дефолты, чтобы страница
// всегда могла отрендериться.
export async function loadSiteData() {
  if (typeof window === 'undefined') return DEFAULT_SITE_DATA;
  try {
    const res = await fetch(SITE_DATA_ENDPOINT, { cache: 'no-store' });
    if (!res.ok) return DEFAULT_SITE_DATA;
    const { data } = await res.json();
    return mergeWithDefaults(data);
  } catch {
    return DEFAULT_SITE_DATA;
  }
}

// Сохраняет данные на сервере — они сразу становятся видны всем
// посетителям сайта (не только текущему браузеру).
export async function saveSiteData(data) {
  if (typeof window === 'undefined') return { ok: true };
  try {
    const res = await fetch(SITE_DATA_ENDPOINT, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return { ok: false, error: body.error || `HTTP ${res.status}` };
    }
    window.dispatchEvent(new CustomEvent(SITE_DATA_EVENT));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err };
  }
}

export async function resetSiteData() {
  if (typeof window === 'undefined') return;
  try {
    await fetch(SITE_DATA_ENDPOINT, { method: 'DELETE' });
  } catch {
    // если запрос не прошёл — всё равно уведомим интерфейс, он подтянет
    // дефолты при следующем чтении
  }
  window.dispatchEvent(new CustomEvent(SITE_DATA_EVENT));
}
