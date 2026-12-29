import './globals.css';
import { Manrope, JetBrains_Mono } from 'next/font/google';
import Preloader from '@/components/Preloader';
import CursorTrail from '@/components/CursorTrail';

const grotesk = Manrope({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '800'],
  variable: '--font-grotesk',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata = {
  title: 'Xc — Web OS',
  description: 'Xc — независимый разработчик и дизайнер интерфейсов. Интерфейсы на стыке стекла и кода.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru" className={`${grotesk.variable} ${mono.variable}`}>
      <body className="bg-base font-sans text-ink">
        <Preloader />
        <CursorTrail />
        {children}
      </body>
    </html>
  );
}
