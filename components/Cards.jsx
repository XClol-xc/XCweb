'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { playClick } from '@/lib/sound';
import { DEFAULT_SITE_DATA, SITE_DATA_EVENT, loadSiteData } from '@/lib/siteData';

/* ---------------------------------------------------------------------- */
/* Иконки — маленькие инлайн-SVG в духе тонких иконок iOS, без внешних    */
/* зависимостей (в проекте нет icon-библиотеки).                          */
/* ---------------------------------------------------------------------- */

const baseIconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

function ArrowUpRightIcon({ className = '' }) {
  return (
    <svg {...baseIconProps} width={15} height={15} className={className}>
      <path d="M7 17L17 7M9 7h8v8" />
    </svg>
  );
}

function GithubIcon({ className = '' }) {
  return (
    <svg {...baseIconProps} width={14} height={14} fill="currentColor" stroke="none" className={className}>
      <path d="M12 2C6.48 2 2 6.58 2 12.17c0 4.49 2.87 8.3 6.84 9.64.5.1.68-.22.68-.49 0-.24-.01-1.03-.01-1.87-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.49-1.11-1.49-.9-.63.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.31.1-2.73 0 0 .84-.27 2.75 1.05a9.3 9.3 0 0 1 5 0c1.91-1.32 2.75-1.05 2.75-1.05.55 1.42.2 2.47.1 2.73.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.79-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.02 10.02 0 0 0 22 12.17C22 6.58 17.52 2 12 2z" />
    </svg>
  );
}

function TelegramIcon({ className = '' }) {
  return (
    <svg {...baseIconProps} width={14} height={14} fill="currentColor" stroke="none" className={className}>
      <path d="M21.5 4.5L2.7 11.9c-1.2.5-1.2 1.2-.2 1.5l4.8 1.5 1.8 5.6c.2.6.4.9.9.9.4 0 .6-.2.9-.5l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14c.3-1.3-.4-1.9-1.3-1.4-.1 0-.5 0-.5 0zM8.6 14.4l9-5.7c.4-.3.8-.1.5.2l-7.3 6.7-.3 3.2-.9-4.4z" />
    </svg>
  );
}

function MailIcon({ className = '' }) {
  return (
    <svg {...baseIconProps} width={14} height={14} className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M4 7l8 6 8-6" />
    </svg>
  );
}

const LINK_ICONS = { github: GithubIcon, telegram: TelegramIcon, mail: MailIcon };

/* ---------------------------------------------------------------------- */
/* Анимация появления карточек — тот же паттерн, что в hero-секции page.jsx */
/* ---------------------------------------------------------------------- */

const gridContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const cardVariant = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

/* ---------------------------------------------------------------------- */
/* Карточки                                                                */
/* ---------------------------------------------------------------------- */

function AboutCard({ about, className = '' }) {
  return (
    <motion.div variants={cardVariant} className={`glass-panel rounded-4xl p-6 shadow-glass sm:p-7 ${className}`}>
      <span className="glass-chip inline-flex w-fit items-center rounded-full px-3 py-1 font-mono text-[11px] text-muted">
        обо мне
      </span>
      <p className="mt-4 text-pretty text-sm leading-relaxed text-ink sm:text-[15px]">{about}</p>
    </motion.div>
  );
}

function StatusCard({ status, className = '' }) {
  return (
    <motion.div
      variants={cardVariant}
      className={`glass-panel flex flex-col justify-between rounded-4xl p-6 shadow-glass sm:p-7 ${className}`}
    >
      <span className="glass-chip inline-flex w-fit items-center rounded-full px-3 py-1 font-mono text-[11px] text-muted">
        текущий статус
      </span>
      <div className="mt-5 flex items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {status.online && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#28c840] opacity-60" />
          )}
          <span
            className={`relative inline-flex h-2.5 w-2.5 rounded-full ${status.online ? 'bg-[#28c840]' : 'bg-muted'}`}
          />
        </span>
        <p className="text-sm leading-snug text-ink">{status.text}</p>
      </div>
    </motion.div>
  );
}

function VideoCard({ className = '' }) {
  return (
    <motion.div
      variants={cardVariant}
      className={`glass-panel relative flex flex-col overflow-hidden rounded-4xl p-6 shadow-glass sm:p-7 ${className}`}
    >
      <span className="glass-chip inline-flex w-fit items-center rounded-full px-3 py-1 font-mono text-[11px] text-muted">
        видео
      </span>
      <div className="mt-4 overflow-hidden rounded-3xl bg-black">
        <video
          src="/video/reel.mp4"
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full object-cover"
        />
      </div>
    </motion.div>
  );
}

function ProjectsCard({ projects, className = '' }) {
  return (
    <motion.div variants={cardVariant} className={`glass-panel rounded-4xl p-6 shadow-glass sm:p-7 ${className}`}>
      <span className="glass-chip inline-flex w-fit items-center rounded-full px-3 py-1 font-mono text-[11px] text-muted">
        проекты
      </span>
      <div className="mt-4 flex flex-col gap-1.5">
        {projects.map((p) => (
          <a
            key={p.id}
            href={p.url}
            onClick={() => playClick()}
            className="group flex items-center justify-between gap-3 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-white/[0.04]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm text-ink">{p.title}</p>
                <span className="glass-chip shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] text-muted">
                  {p.tag}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-muted">{p.description}</p>
            </div>
            <ArrowUpRightIcon className="shrink-0 text-muted transition-colors group-hover:text-ink" />
          </a>
        ))}
      </div>
    </motion.div>
  );
}

function LinksCard({ links, className = '' }) {
  return (
    <motion.div variants={cardVariant} className={`glass-panel rounded-4xl p-6 shadow-glass sm:p-7 ${className}`}>
      <span className="glass-chip inline-flex w-fit items-center rounded-full px-3 py-1 font-mono text-[11px] text-muted">
        на связи
      </span>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {links.map((link) => {
          const Icon = LINK_ICONS[link.icon] || ArrowUpRightIcon;
          return (
            <a
              key={link.id}
              href={link.url}
              target={link.url?.startsWith('http') ? '_blank' : undefined}
              rel="noopener noreferrer"
              onClick={() => playClick()}
              className="glass-chip flex items-center gap-2 rounded-full px-4 py-2.5 text-xs text-ink transition-transform hover:-translate-y-0.5"
            >
              <Icon />
              {link.label}
            </a>
          );
        })}
      </div>
    </motion.div>
  );
}

/* ---------------------------------------------------------------------- */
/* Корневой компонент — грид, подтягивает данные с сервера (общие для всех */
/* посетителей) и живёт синхронно с AdminModal через SITE_DATA_EVENT.      */
/* ---------------------------------------------------------------------- */

export default function Cards() {
  const [data, setData] = useState(DEFAULT_SITE_DATA);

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

  return (
    <motion.div
      variants={gridContainer}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.15 }}
      className="grid grid-cols-1 gap-5 sm:grid-cols-6"
    >
      <AboutCard about={data.about} className="sm:col-span-4" />
      <StatusCard status={data.status} className="sm:col-span-2" />
      <VideoCard className="sm:col-span-3" />
      <ProjectsCard projects={data.projects} className="sm:col-span-3" />
      <LinksCard links={data.links} className="sm:col-span-6" />
    </motion.div>
  );
}
