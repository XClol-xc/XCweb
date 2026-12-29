'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const ASCII_LOGO = `██╗  ██╗ ██████╗
╚██╗██╔╝██╔════╝
 ╚███╔╝ ██║     
 ██╔██╗ ██║     
██╔╝ ██╗╚██████╗
╚═╝  ╚═╝ ╚═════╝`;

const INFO_LINES = [
  { label: 'OS', value: 'Xc Web OS' },
  { label: 'Host', value: 'xc.dev' },
  { label: 'Kernel', value: 'Next.js 14 (App Router)' },
  { label: 'Shell', value: 'zsh' },
  { label: 'Uptime', value: '100%' },
  { label: 'Status', value: 'Online' },
];

const PALETTE = ['#7dd3fc', '#a78bfa', '#f2f2ef', '#ff5f57', '#febc2e', '#28c840'];

export default function Preloader() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Блокируем прокрутку, пока прелоадер на экране
    document.documentElement.style.overflow = 'hidden';

    const timer = setTimeout(() => setVisible(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!visible) {
      document.documentElement.style.overflow = '';
    }
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          aria-label="Загрузка Xc Web OS"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeInOut' }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-base px-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="glass-panel w-full max-w-md rounded-4xl px-6 py-6 font-mono text-[13px] shadow-glass-lg"
          >
            {/* Строка окна терминала */}
            <div className="mb-4 flex items-center gap-2 border-b border-white/[0.06] pb-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              <span className="ml-2 text-xs text-muted">guest@xc-web-os</span>
            </div>

            {/* ASCII-арт + системная информация */}
            <div className="flex gap-5">
              <pre className="select-none whitespace-pre text-[10.5px] leading-[1.2] text-accent">
                {ASCII_LOGO}
              </pre>

              <div className="flex flex-col justify-center gap-1.5">
                {INFO_LINES.map((line, i) => (
                  <motion.div
                    key={line.label}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.15 + i * 0.08, duration: 0.35 }}
                    className="flex gap-2 whitespace-nowrap"
                  >
                    <span className="text-accent-soft">{line.label}:</span>
                    <span className="text-ink">{line.value}</span>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Цветовая палитра — фирменный штрих fastfetch */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7, duration: 0.4 }}
              className="mt-4 flex gap-1.5"
            >
              {PALETTE.map((color) => (
                <span
                  key={color}
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{ backgroundColor: color }}
                />
              ))}
            </motion.div>

            {/* Командная строка с мигающим курсором */}
            <div className="mt-4 flex items-center gap-1 border-t border-white/[0.06] pt-3 text-xs text-muted">
              <span>xc@web-os ~ %</span>
              <motion.span
                animate={{ opacity: [1, 1, 0, 0] }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                className="inline-block h-[13px] w-[6px] bg-accent"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
