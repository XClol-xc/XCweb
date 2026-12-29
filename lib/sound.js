// Генерация звука в духе iOS: короткий "стеклянный" щелчок, полностью
// синтезированный через Web Audio API — без внешних mp3/wav файлов.
// Идея звука: два синусоидальных тона в неармоничном соотношении (как
// удар по стеклу) + короткий отфильтрованный "шумовой" тик для тактильности,
// всё с очень быстрой атакой и экспоненциальным затуханием.

let audioContext;

// AudioContext можно создавать только после жеста пользователя в некоторых
// браузерах — получаем/резюмируем его лениво, при первом реальном клике.
function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {});
  }
  return audioContext;
}

// Короткий отфильтрованный шумовой "тик" — добавляет ощущение физического
// касания стекла поверх чистого тона.
function playNoiseTick(ctx, { time, volume, cutoff = 5200, length = 0.018 }) {
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * length));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = cutoff;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length);

  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(time);
  source.stop(time + length + 0.01);
}

// Один синус-тон с быстрой атакой и экспоненциальным затуханием —
// строительный блок для всех звуков ниже.
function playTone(ctx, { time, freq, endFreq, duration, volume, type = 'sine' }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + duration);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(volume, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  osc.connect(gain).connect(ctx.destination);
  osc.start(time);
  osc.stop(time + duration + 0.02);
}

/**
 * Базовый мягкий стеклянный клик — для карточек, кнопок, ссылок.
 */
export function playClick({ pitch = 1 } = {}) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const baseFreq = 1500 * pitch;

  playTone(ctx, { time: now, freq: baseFreq, endFreq: baseFreq * 0.7, duration: 0.09, volume: 0.16 });
  // Неармоничный обертон — то, что делает тон похожим на стекло, а не на пианино
  playTone(ctx, { time: now, freq: baseFreq * 2.41, duration: 0.06, volume: 0.05 });
  playNoiseTick(ctx, { time: now, volume: 0.07 });
}

/**
 * Чуть более "весомый" клик для переключателей (play/pause, вкл/выкл статуса).
 */
export function playToggle() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  playTone(ctx, { time: now, freq: 1100, endFreq: 720, duration: 0.1, volume: 0.17 });
  playTone(ctx, { time: now, freq: 1100 * 2.0, duration: 0.05, volume: 0.045 });
  playNoiseTick(ctx, { time: now, volume: 0.06, cutoff: 4000 });
}

/**
 * Восходящий двухнотный звук — подтверждение (сохранение в админке, верный пароль).
 */
export function playSuccess() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  playTone(ctx, { time: now, freq: 1200, duration: 0.09, volume: 0.15 });
  playTone(ctx, { time: now + 0.08, freq: 1800, duration: 0.14, volume: 0.16 });
  playNoiseTick(ctx, { time: now, volume: 0.05 });
}

/**
 * Приглушённый нисходящий тон — ошибка (например, неверный пароль в админке).
 */
export function playError() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  playTone(ctx, { time: now, freq: 320, endFreq: 200, duration: 0.16, volume: 0.13, type: 'triangle' });
  playTone(ctx, { time: now + 0.12, freq: 300, endFreq: 190, duration: 0.16, volume: 0.11, type: 'triangle' });
}
