'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import Cards from '@/components/Cards';
import AdminModal from '@/components/AdminModal';
import { DEFAULT_SITE_DATA, SITE_DATA_EVENT, loadSiteData } from '@/lib/siteData';

// WebGL-сцены рендерим только в браузере: на сервере нет document/canvas
const Ton618 = dynamic(() => import('@/components/Ton618'), { ssr: false });
const GravitySphere = dynamic(() => import('@/components/GravitySphere'), { ssr: false });

const heroContainer = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.12, delayChildren: 2.1 },
  },
};

const heroItem = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};

// Секретный вход в админку: нужно 5 быстрых кликов по логотипу подряд,
// иначе счётчик сбрасывается — так панель не открывается случайно.
const SECRET_CLICKS_REQUIRED = 5;
const SECRET_CLICK_WINDOW_MS = 1500;

export default function Home() {
  const [adminOpen, setAdminOpen] = useState(false);
  const [data, setData] = useState(DEFAULT_SITE_DATA);
  const [secretOpen, setSecretOpen] = useState(false);
  const secretClicks = useRef([]);
  const secretOverlayRef = useRef(null);

  // Подтягиваем тексты с сервера (общие для всех посетителей) и держим их в
  // синхроне с админ-панелью: событие — для мгновенного обновления в той же
  // вкладке сразу после сохранения, интервал и фокус окна — чтобы у уже
  // открытых вкладок других людей тоже подтягивались чужие изменения.
  useEffect(() => {
    let cancelled = false;
    const sync = async () => {
      const fresh = await loadSiteData();
      if (!cancelled) setData(fresh);
    };
    sync();
    const interval = setInterval(sync, 15000);
    window.addEventListener(SITE_DATA_EVENT, sync);
    window.addEventListener('focus', sync);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener(SITE_DATA_EVENT, sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  // 5 кликов подряд по логотипу за 1.5 секунды — открывает админку.
  // Если пауза между кликами больше окна, счётчик сбрасывается.
  const handleLogoClick = () => {
    const now = Date.now();
    secretClicks.current = [...secretClicks.current.filter((t) => now - t < SECRET_CLICK_WINDOW_MS), now];
    if (secretClicks.current.length >= SECRET_CLICKS_REQUIRED) {
      secretClicks.current = [];
      setAdminOpen(true);
    }
  };

  // Секретная зона — оверлей всегда есть в DOM со style.display: none.
  // Открытие: сначала выставляем display:flex, ждём кадр (force reflow),
  // затем добавляем класс is-open — только тогда браузер анимирует
  // opacity через CSS transition, а не дёргает элемент рывком.
  const openSecretZone = () => {
    const el = secretOverlayRef.current;
    if (!el) return;
    el.style.display = 'flex';
    // eslint-disable-next-line no-void
    void el.offsetHeight; // форсируем reflow между display и opacity
    el.classList.add('is-open');
    document.documentElement.style.overflow = 'hidden';
    setSecretOpen(true); // монтируем 3D-сцену ровно на время, пока оверлей виден
  };

  // Закрытие: убираем is-open (opacity плавно уходит в 0), а display
  // возвращаем в none только после окончания transition — иначе элемент
  // пропадёт рывком раньше, чем закончится анимация. Сцену размонтируем в
  // тот же момент — не гонять WebGL-рендер, пока зона скрыта.
  const closeSecretZone = () => {
    const el = secretOverlayRef.current;
    if (!el) return;
    el.classList.remove('is-open');
    document.documentElement.style.overflow = '';
    const handleTransitionEnd = (e) => {
      if (e.propertyName !== 'opacity') return;
      el.style.display = 'none';
      setSecretOpen(false);
      el.removeEventListener('transitionend', handleTransitionEnd);
    };
    el.addEventListener('transitionend', handleTransitionEnd);
  };

  // Esc закрывает секретную зону, если она сейчас открыта
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && secretOverlayRef.current?.classList.contains('is-open')) {
        closeSecretZone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <main className="relative overflow-hidden">
      {/* Декоративные размытые пятна для эффекта преломления стекла */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 right-[-10%] h-[420px] w-[420px] rounded-full bg-accent/20 blur-[120px]" />
        <div className="absolute bottom-[-15%] left-[-10%] h-[380px] w-[380px] rounded-full bg-accent-soft/20 blur-[120px]" />
      </div>

      {/* Навигация */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
        {/* Скрытый вход в админку: 5 быстрых кликов по логотипу открывают панель с паролем */}
        <button
          type="button"
          onClick={handleLogoClick}
          aria-label="Xc"
          className="flex items-center gap-2 p-0 font-mono text-sm tracking-tight"
        >
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden bg-white/[0.08] rounded-[var(--brand-icon-radius)]"
            style={{ '--brand-icon-radius': `${data.brandIcon.radius}px` }}
          >
            {data.brandIcon.src ? (
              <img src={data.brandIcon.src} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="font-mono text-[11px] text-accent">◆</span>
            )}
          </span>
          <span className="text-lg font-semibold text-ink">{data.brand}</span>
        </button>
        <nav className="hidden items-center gap-8 font-mono text-sm text-muted sm:flex">
          <a href="#profile" className="transition-colors hover:text-ink">
            Профиль
          </a>
          <a href="#principles" className="transition-colors hover:text-ink">
            Принципы
          </a>
          <a href="#stack" className="transition-colors hover:text-ink">
            Стек
          </a>
          <a href="#contact" className="transition-colors hover:text-ink">
            Контакты
          </a>
        </nav>
        <div className="glass-chip flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs text-muted">
          <span
            className={`h-1.5 w-1.5 rounded-full ${data.status.online ? 'animate-pulse bg-[#28c840]' : 'bg-muted'}`}
          />
          {data.status.online ? 'online' : 'offline'}
        </div>
      </header>

      {/* Hero */}
      <motion.section
        variants={heroContainer}
        initial="hidden"
        animate="show"
        className="mx-auto max-w-4xl px-6 pb-20 pt-16 text-center sm:px-10 sm:pt-24"
      >
        <motion.div
          variants={heroItem}
          className="glass-chip mx-auto mb-7 inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-xs text-muted"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          {data.hero.badge}
        </motion.div>

        <motion.h1
          variants={heroItem}
          className="text-balance text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-6xl"
        >
          {data.hero.title}
        </motion.h1>

        <motion.p
          variants={heroItem}
          className="mx-auto mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted sm:text-lg"
        >
          {data.hero.subtitle}
        </motion.p>

        <motion.div
          variants={heroItem}
          className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <a
            href="#contact"
            className="glass-panel rounded-full bg-accent/10 px-6 py-3 text-sm font-medium text-ink shadow-glass transition-transform hover:-translate-y-0.5"
          >
            {data.hero.ctaPrimary}
          </a>
          <a
            href="#principles"
            className="glass-chip rounded-full px-6 py-3 text-sm font-medium text-muted transition-colors hover:text-ink"
          >
            {data.hero.ctaSecondary}
          </a>
        </motion.div>

        <motion.div
          variants={heroItem}
          className="mx-auto mt-12 flex max-w-lg flex-wrap items-center justify-center gap-2 font-mono text-xs text-muted"
        >
          {data.statusChips.map((chip) => (
            <span key={chip.id} className="glass-chip rounded-full px-3 py-1.5">
              {chip.label}: <span className="text-ink">{chip.value}</span>
            </span>
          ))}
        </motion.div>
      </motion.section>

      {/* TON 618 — интерактивная 3D-сцена чёрной дыры в открытом космосе */}
      <section className="mx-auto max-w-6xl px-6 pb-16 sm:px-10">
        <div className="glass-panel relative aspect-[4/5] w-full overflow-hidden rounded-5xl bg-black shadow-glass-lg sm:aspect-video">
          <Ton618 className="absolute inset-0 h-full w-full" />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-5 font-mono text-xs text-muted sm:p-7">
            <span>{data.scene.label}</span>
            <span className="hidden sm:inline">{data.scene.hint}</span>
          </div>
        </div>
      </section>

      {/* Профиль — карточки "Обо мне", статус, плеер, проекты, соцссылки */}
      <section id="profile" className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="text-2xl font-semibold text-ink sm:text-3xl">{data.profileSection.title}</h2>
          <p className="max-w-sm text-sm text-muted">{data.profileSection.subtitle}</p>
        </div>
        <Cards />
      </section>

      {/* Принципы */}
      <section id="principles" className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="text-2xl font-semibold text-ink sm:text-3xl">{data.principlesSection.title}</h2>
          <p className="max-w-sm text-sm text-muted">{data.principlesSection.subtitle}</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          {data.principles.map((item) => (
            <div
              key={item.id}
              className="glass-panel rounded-4xl p-6 shadow-glass transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="glass-chip mb-5 flex h-10 w-10 items-center justify-center rounded-2xl font-mono text-accent">
                {item.glyph}
              </div>
              <h3 className="mb-2 text-lg font-medium text-ink">{item.title}</h3>
              <p className="text-sm leading-relaxed text-muted">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Стек */}
      <section id="stack" className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
        <div className="glass-panel flex flex-col items-center gap-6 rounded-5xl px-6 py-10 text-center shadow-glass sm:px-14">
          <span className="font-mono text-xs text-muted">{data.stackSection.eyebrow}</span>
          <h2 className="max-w-lg text-2xl font-semibold text-ink sm:text-3xl">{data.stackSection.title}</h2>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {data.stack.map((tech) => (
              <span key={tech} className="glass-chip rounded-full px-4 py-2 font-mono text-xs text-ink">
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Контакты */}
      <section id="contact" className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
        <div className="glass-panel rounded-5xl px-6 py-14 text-center shadow-glass-lg sm:px-16">
          <h2 className="text-2xl font-semibold text-ink sm:text-3xl">{data.contactSection.title}</h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base">
            {data.contactSection.subtitle}
          </p>
          <a
            href={data.contactSection.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-block rounded-full bg-accent px-7 py-3 text-sm font-semibold text-[#04050a] shadow-glass transition-transform hover:-translate-y-0.5 hover:bg-accent-soft"
          >
            {data.contactSection.buttonLabel}
          </a>
          <p className="mt-5 font-mono text-xs text-muted">{data.contactSection.terminalLine}</p>
        </div>
      </section>

      {/* Футер */}
      <footer className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-6 py-10 text-xs text-muted sm:px-10">
        <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
          <span>{data.footer.text}</span>
          <div className="flex gap-5 font-mono">
            {data.links.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-ink"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>

        {/* Точка входа в пасхалку — простая кнопка, ведущая в скрытый оверлей ниже */}
        <button
          type="button"
          onClick={openSecretZone}
          className="glass-chip rounded-full px-4 py-2 font-mono text-[11px] text-muted transition-colors hover:text-accent"
        >
          Секретная зона
        </button>
      </footer>

      {/*
        Секретная зона — оверлей на весь экран, база для будущего терминала.
        Скрыт по умолчанию через style="display: none" в globals.css
        (.secret-overlay). openSecretZone/closeSecretZone выше плавно
        переключают его через класс is-open.
      */}
      <div
        ref={secretOverlayRef}
        id="secret-zone-overlay"
        className="secret-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Секретная зона"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeSecretZone();
        }}
      >
        <div
          className="glass-panel relative w-full max-w-3xl overflow-hidden rounded-4xl shadow-glass-lg"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Строка окна терминала — в духе прелоадера */}
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-5 py-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-2 font-mono text-xs text-muted">guest@xc-web-os — secret zone</span>
            <button
              type="button"
              onClick={closeSecretZone}
              aria-label="Закрыть секретную зону"
              className="ml-auto text-muted transition-colors hover:text-ink"
            >
              ✕
            </button>
          </div>

          {/* Гравитационная аномалия — интерактивная 3D-сфера с кастомным  */}
          {/* шейдером преломления. Монтируется, только пока зона открыта. */}
          <div className="relative h-[380px] bg-black sm:h-[480px]">
            {secretOpen && <GravitySphere className="absolute inset-0 h-full w-full" />}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4 font-mono text-[11px] text-muted">
              <span>гравитационная аномалия</span>
              <span className="hidden sm:inline">перетащи — вращение · колесо — зум</span>
            </div>
          </div>
        </div>
      </div>

      <AdminModal open={adminOpen} onClose={() => setAdminOpen(false)} />
    </main>
  );
}
