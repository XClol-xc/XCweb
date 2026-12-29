'use client';

import { useEffect, useRef } from 'react';

// В тон акцентным цветам сайта: голубой → фиолетовый (те же, что в hero-блоках)
const CORE_COLOR = '125, 211, 252'; // accent
const TRAIL_COLORS = ['125, 211, 252', '167, 139, 250']; // accent / accent-soft
const TRAIL_LENGTH = 26;

export default function CursorTrail() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    // Уважаем настройку "уменьшить движение" — эффект просто не запускается
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const ctx = canvas.getContext('2d');
    let animationId;
    let trail = [];
    const raw = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const lagged = { ...raw };
    let hasMoved = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const handleMove = (x, y) => {
      raw.x = x;
      raw.y = y;
      hasMoved = true;
      trail.push({ x, y, life: 1 });
      if (trail.length > TRAIL_LENGTH) trail.shift();
    };

    const handleMouseMove = (e) => handleMove(e.clientX, e.clientY);
    const handleTouchMove = (e) => {
      const touch = e.touches[0];
      if (touch) handleMove(touch.clientX, touch.clientY);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('resize', resize);

    const render = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (hasMoved) {
        // Мягкое "стеклянное" пятно отстаёт от курсора — ощущение следа и веса
        lagged.x += (raw.x - lagged.x) * 0.14;
        lagged.y += (raw.y - lagged.y) * 0.14;

        ctx.globalCompositeOperation = 'lighter';

        // Затухающий хвост из последних точек курсора — тонкая нить, а не "взрыв" частиц
        trail.forEach((p, i) => {
          p.life -= 0.05;
          if (p.life <= 0) return;
          const t = i / trail.length;
          const color = TRAIL_COLORS[i % TRAIL_COLORS.length];
          const radius = 1.5 + t * 3.5;
          const alpha = p.life * 0.4 * t;
          ctx.beginPath();
          ctx.fillStyle = `rgba(${color}, ${alpha})`;
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.fill();
        });
        trail = trail.filter((p) => p.life > 0);

        // Мягкое свечение позади курсора — фирменный accent-glow, как в hero-блоках
        const glow = ctx.createRadialGradient(lagged.x, lagged.y, 0, lagged.x, lagged.y, 60);
        glow.addColorStop(0, `rgba(${CORE_COLOR}, 0.16)`);
        glow.addColorStop(1, `rgba(${CORE_COLOR}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lagged.x, lagged.y, 60, 0, Math.PI * 2);
        ctx.fill();

        // Чёткая точка ровно под курсором — придаёт следу "прицельность"
        ctx.beginPath();
        ctx.fillStyle = `rgba(${CORE_COLOR}, 0.85)`;
        ctx.arc(raw.x, raw.y, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Тонкое кольцо вокруг точки — привет стеклянным чипам интерфейса
        ctx.globalCompositeOperation = 'source-over';
        ctx.beginPath();
        ctx.strokeStyle = `rgba(${CORE_COLOR}, 0.35)`;
        ctx.lineWidth = 1;
        ctx.arc(raw.x, raw.y, 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      animationId = requestAnimationFrame(render);
    };
    render();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    // pointer-events-none — след рисуется поверх всего интерфейса, но клики
    // и наведения проходят "сквозь" него к настоящим кнопкам и ссылкам
    <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60]" />
  );
}
