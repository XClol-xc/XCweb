'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { playClick, playError, playSuccess, playToggle } from '@/lib/sound';
import { DEFAULT_SITE_DATA, loadSiteData, resetSiteData, saveSiteData } from '@/lib/siteData';

// Пароль — простая клиентская проверка для скрытой панели, а не полноценная
// авторизация. ВАЖНО: теперь сохранённые данные видят ВСЕ посетители сайта
// (хранятся на сервере, см. /api/site-data), поэтому пароль — единственная
// преграда перед публикацией изменений. Для реальной защиты стоит вынести
// проверку на сервер (API-роут) и/или сменить пароль по умолчанию.
const ADMIN_PASSWORD = 'XcloveXc';
const AUTH_SESSION_KEY = 'xc-admin-auth';

// Загруженные файлы хранятся как base64 прямо в JSON на сервере, поэтому
// по-прежнему ограничиваем размер — большие base64-строки раздувают файл
// данных и запрос сохранения.
const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // 4 МБ
const MAX_COVER_BYTES = 1.5 * 1024 * 1024; // 1.5 МБ
const MAX_ICON_BYTES = 1 * 1024 * 1024; // 1 МБ

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

// Обёртка "подпись + поле" — вынесена на уровень модуля, а не внутрь
// AdminModal, чтобы не пересоздаваться на каждый ре-рендер (иначе поля
// ввода теряли бы фокус при каждом нажатии клавиши).
function Field({ label, children }) {
  return (
    <div>
      <span className="mb-2 block font-mono text-[11px] text-muted">{label}</span>
      {children}
    </div>
  );
}

function Input(props) {
  return (
    <input
      {...props}
      className={`glass-chip w-full rounded-full px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-muted ${
        props.className || ''
      }`}
    />
  );
}

function Textarea(props) {
  return (
    <textarea
      {...props}
      className={`glass-chip w-full resize-none rounded-2xl px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-muted ${
        props.className || ''
      }`}
    />
  );
}

// Заголовок раздела внутри длинной формы — визуально делит панель на блоки
// кастомизации, чтобы было понятно, за что отвечает каждая группа полей.
function SectionTitle({ children }) {
  return (
    <h3 className="border-t border-white/[0.06] pt-5 font-mono text-xs uppercase tracking-wide text-accent">
      {children}
    </h3>
  );
}

export default function AdminModal({ open, onClose }) {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [form, setForm] = useState(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const passwordInputRef = useRef(null);

  // При открытии — подтягиваем актуальные данные и проверяем, не была ли
  // панель уже разблокирована в этой вкладке (в пределах сессии).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    loadSiteData().then((d) => {
      if (!cancelled) setForm(d);
    });
    if (typeof window !== 'undefined' && window.sessionStorage.getItem(AUTH_SESSION_KEY) === '1') {
      setAuthed(true);
    }
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (open) return;
    setPassword('');
    setError(false);
    setSavedFlash(false);
  }, [open]);

  // Закрытие по Esc
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleUnlock = (e) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      playSuccess();
      setAuthed(true);
      setError(false);
      window.sessionStorage.setItem(AUTH_SESSION_KEY, '1');
    } else {
      playError();
      setError(true);
      setPassword('');
      passwordInputRef.current?.focus();
    }
  };

  const handleSave = async () => {
    if (!form) return;
    const result = await saveSiteData(form);
    if (result?.ok === false) {
      playError();
      window.alert(
        'Не удалось сохранить на сервере. Проверьте соединение и попробуйте ещё раз (если файлы в плеере/иконке большие — попробуйте уменьшить их размер).'
      );
      return;
    }
    playSuccess();
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleReset = async () => {
    if (typeof window !== 'undefined' && !window.confirm('Сбросить все данные сайта к значениям по умолчанию?')) {
      return;
    }
    await resetSiteData();
    setForm(DEFAULT_SITE_DATA);
    playToggle();
  };

  // ---- Вложенные объекты (hero, scene, секции) --------------------------
  const patchField = (key, patch) => setForm((f) => ({ ...f, [key]: { ...f[key], ...patch } }));

  // Иконка логотипа рядом с "Xc" в шапке
  const handleBrandIconUpload = async (file) => {
    if (!file) return;
    if (file.size > MAX_ICON_BYTES) {
      playError();
      window.alert('Иконка слишком большая (максимум 1 МБ). Возьмите файл поменьше.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      patchField('brandIcon', { src: dataUrl });
      playSuccess();
    } catch {
      playError();
      window.alert('Не удалось прочитать изображение.');
    }
  };

  // ---- Треки --------------------------------------------------------------
  const updateTrack = (i, patch) => {
    setForm((f) => ({ ...f, tracks: f.tracks.map((t, idx) => (idx === i ? { ...t, ...patch } : t)) }));
  };
  const addTrack = () => {
    playClick();
    setForm((f) => ({
      ...f,
      tracks: [...f.tracks, { id: uid(), title: 'Новый трек', artist: 'Автор', duration: 180 }],
    }));
  };
  const removeTrack = (i) => {
    playClick();
    setForm((f) => ({ ...f, tracks: f.tracks.filter((_, idx) => idx !== i) }));
  };

  // Загрузка своего аудиофайла — превращаем в base64 и кладём как t.src,
  // после чего трек в плеере начинает играть по-настоящему.
  const handleTrackAudioUpload = async (i, file) => {
    if (!file) return;
    if (file.size > MAX_AUDIO_BYTES) {
      playError();
      window.alert('Аудиофайл слишком большой (максимум 4 МБ). Возьмите файл покороче или сожмите его.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      updateTrack(i, { src: dataUrl });
      playSuccess();
    } catch {
      playError();
      window.alert('Не удалось прочитать файл. Попробуйте другой формат (mp3, wav, m4a, ogg).');
    }
  };

  const handleTrackCoverUpload = async (i, file) => {
    if (!file) return;
    if (file.size > MAX_COVER_BYTES) {
      playError();
      window.alert('Обложка слишком большая (максимум 1.5 МБ). Возьмите картинку поменьше.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      updateTrack(i, { cover: dataUrl });
      playSuccess();
    } catch {
      playError();
      window.alert('Не удалось прочитать изображение.');
    }
  };

  // Имя файла → черновое название трека ("moby_-_porcelain.mp3" → "moby porcelain")
  const titleFromFilename = (name) =>
    name
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim() || 'Новый трек';

  // Главный сценарий раздела: выбрал один или сразу несколько аудиофайлов со
  // своего устройства — каждый сразу становится треком, который реально
  // играет в плеере (название берётся из имени файла, его потом можно
  // поправить вручную).
  const handleTracksFromDevice = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const accepted = [];
    const rejected = [];
    for (const file of files) {
      if (file.size > MAX_AUDIO_BYTES) {
        rejected.push(file.name);
        continue;
      }
      try {
        const dataUrl = await fileToDataUrl(file);
        accepted.push({
          id: uid(),
          title: titleFromFilename(file.name),
          artist: 'Неизвестный исполнитель',
          duration: 180,
          src: dataUrl,
        });
      } catch {
        rejected.push(file.name);
      }
    }
    if (accepted.length) {
      setForm((f) => ({ ...f, tracks: [...f.tracks, ...accepted] }));
      playSuccess();
    }
    if (rejected.length) {
      playError();
      window.alert(`Не удалось добавить: ${rejected.join(', ')}. Проверьте формат и что файл не больше 4 МБ.`);
    }
  };

  // ---- Ссылки ---------------------------------------------------------------
  const updateLink = (i, patch) => {
    setForm((f) => ({ ...f, links: f.links.map((l, idx) => (idx === i ? { ...l, ...patch } : l)) }));
  };
  const addLink = () => {
    playClick();
    setForm((f) => ({ ...f, links: [...f.links, { id: uid(), label: 'Ссылка', url: 'https://', icon: 'link' }] }));
  };
  const removeLink = (i) => {
    playClick();
    setForm((f) => ({ ...f, links: f.links.filter((_, idx) => idx !== i) }));
  };

  // ---- Проекты --------------------------------------------------------------
  const updateProject = (i, patch) => {
    setForm((f) => ({ ...f, projects: f.projects.map((p, idx) => (idx === i ? { ...p, ...patch } : p)) }));
  };
  const addProject = () => {
    playClick();
    setForm((f) => ({
      ...f,
      projects: [...f.projects, { id: uid(), title: 'Новый проект', tag: 'Tag', description: 'Описание', url: '#' }],
    }));
  };
  const removeProject = (i) => {
    playClick();
    setForm((f) => ({ ...f, projects: f.projects.filter((_, idx) => idx !== i) }));
  };

  // ---- Статус-чипы под хиро-блоком -------------------------------------------
  const updateChip = (i, patch) => {
    setForm((f) => ({ ...f, statusChips: f.statusChips.map((c, idx) => (idx === i ? { ...c, ...patch } : c)) }));
  };
  const addChip = () => {
    playClick();
    setForm((f) => ({ ...f, statusChips: [...f.statusChips, { id: uid(), label: 'метка', value: 'значение' }] }));
  };
  const removeChip = (i) => {
    playClick();
    setForm((f) => ({ ...f, statusChips: f.statusChips.filter((_, idx) => idx !== i) }));
  };

  // ---- Принципы ---------------------------------------------------------------
  const updatePrinciple = (i, patch) => {
    setForm((f) => ({ ...f, principles: f.principles.map((p, idx) => (idx === i ? { ...p, ...patch } : p)) }));
  };
  const addPrinciple = () => {
    playClick();
    setForm((f) => ({
      ...f,
      principles: [...f.principles, { id: uid(), glyph: '◆', title: 'Новый принцип', text: 'Описание принципа' }],
    }));
  };
  const removePrinciple = (i) => {
    playClick();
    setForm((f) => ({ ...f, principles: f.principles.filter((_, idx) => idx !== i) }));
  };

  // ---- Стек-теги ------------------------------------------------------------
  const updateStackTag = (i, value) => {
    setForm((f) => ({ ...f, stack: f.stack.map((s, idx) => (idx === i ? value : s)) }));
  };
  const addStackTag = () => {
    playClick();
    setForm((f) => ({ ...f, stack: [...f.stack, 'Новая технология'] }));
  };
  const removeStackTag = (i) => {
    playClick();
    setForm((f) => ({ ...f, stack: f.stack.filter((_, idx) => idx !== i) }));
  };

  // ---- Любимые исполнители (простые теги через запятую) ----------------------
  const artistsText = form ? form.favoriteArtists.join(', ') : '';
  const setArtistsText = (text) => {
    setForm((f) => ({
      ...f,
      favoriteArtists: text
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    }));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 px-4 py-8 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-4xl p-6 shadow-glass-lg sm:p-8"
          >
            <button
              type="button"
              aria-label="Закрыть"
              onClick={onClose}
              className="glass-chip sticky top-0 float-right z-10 flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
            >
              ✕
            </button>

            {!authed || !form ? (
              <form onSubmit={handleUnlock} className="flex flex-col items-center py-6 text-center">
                <span className="glass-chip mb-4 flex h-12 w-12 items-center justify-center rounded-2xl font-mono text-accent">
                  ◆
                </span>
                <h2 className="text-lg font-medium text-ink">Панель администратора</h2>
                <p className="mt-1.5 max-w-xs text-xs text-muted">
                  Доступ только для владельца. Введите пароль, чтобы продолжить.
                </p>
                <motion.input
                  ref={passwordInputRef}
                  animate={error ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }}
                  transition={{ duration: 0.4 }}
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(false);
                  }}
                  placeholder="Пароль"
                  autoFocus
                  className="glass-chip mt-6 w-full max-w-xs rounded-full px-4 py-2.5 text-center font-mono text-sm text-ink outline-none placeholder:text-muted"
                />
                {error && <p className="mt-2 font-mono text-[11px] text-[#ff5f57]">неверный пароль</p>}
                <button
                  type="submit"
                  className="mt-5 rounded-full bg-accent/10 px-6 py-2.5 text-sm font-medium text-ink shadow-glass transition-transform hover:-translate-y-0.5"
                >
                  Войти
                </button>
              </form>
            ) : (
              <div className="flex flex-col gap-6 pt-2">
                <div>
                  <h2 className="text-lg font-medium text-ink">Панель администратора</h2>
                  <p className="mt-1 font-mono text-[11px] text-muted">
                    изменения сохраняются локально, в этом браузере
                  </p>
                </div>

                {/* Бренд */}
                <Field label="Название / логотип">
                  <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
                </Field>

                <Field label="Иконка рядом с логотипом">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden bg-white/[0.08] rounded-[var(--icon-radius-preview)]"
                      style={{ '--icon-radius-preview': `${form.brandIcon.radius}px` }}
                    >
                      {form.brandIcon.src ? (
                        <img src={form.brandIcon.src} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-mono text-xs text-accent">◆</span>
                      )}
                    </span>
                    <label className="glass-chip cursor-pointer rounded-full px-3 py-1.5 font-mono text-[11px] text-muted transition-colors hover:text-ink">
                      {form.brandIcon.src ? 'заменить' : '+ загрузить'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleBrandIconUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {form.brandIcon.src && (
                      <button
                        type="button"
                        onClick={() => patchField('brandIcon', { src: null })}
                        className="font-mono text-[11px] text-muted transition-colors hover:text-[#ff5f57]"
                      >
                        убрать
                      </button>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="shrink-0 font-mono text-[10px] text-muted">скругление углов</span>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      value={form.brandIcon.radius}
                      onChange={(e) => patchField('brandIcon', { radius: Number(e.target.value) })}
                      className="h-1 flex-1 accent-accent"
                    />
                    <span className="w-10 shrink-0 text-right font-mono text-[10px] text-muted">
                      {form.brandIcon.radius}px
                    </span>
                  </div>
                </Field>

                {/* Хиро-блок */}
                <SectionTitle>Главный экран</SectionTitle>
                <Field label="Бейдж над заголовком">
                  <Input value={form.hero.badge} onChange={(e) => patchField('hero', { badge: e.target.value })} />
                </Field>
                <Field label="Заголовок">
                  <Textarea
                    rows={2}
                    value={form.hero.title}
                    onChange={(e) => patchField('hero', { title: e.target.value })}
                  />
                </Field>
                <Field label="Подзаголовок">
                  <Textarea
                    rows={3}
                    value={form.hero.subtitle}
                    onChange={(e) => patchField('hero', { subtitle: e.target.value })}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Кнопка (основная)">
                    <Input
                      value={form.hero.ctaPrimary}
                      onChange={(e) => patchField('hero', { ctaPrimary: e.target.value })}
                    />
                  </Field>
                  <Field label="Кнопка (вторая)">
                    <Input
                      value={form.hero.ctaSecondary}
                      onChange={(e) => patchField('hero', { ctaSecondary: e.target.value })}
                    />
                  </Field>
                </div>

                <Field label="Чипы статистики">
                  <div className="flex flex-col gap-2">
                    {form.statusChips.map((c, i) => (
                      <div key={c.id} className="glass-chip flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2.5">
                        <input
                          value={c.label}
                          placeholder="метка"
                          onChange={(e) => updateChip(i, { label: e.target.value })}
                          className="min-w-[80px] flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                        />
                        <input
                          value={c.value}
                          placeholder="значение"
                          onChange={(e) => updateChip(i, { value: e.target.value })}
                          className="min-w-[80px] flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                        />
                        <button
                          type="button"
                          aria-label="Удалить чип"
                          onClick={() => removeChip(i)}
                          className="shrink-0 text-muted transition-colors hover:text-[#ff5f57]"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addChip}
                      className="glass-chip mt-1 w-fit rounded-full px-4 py-2 text-xs text-muted transition-colors hover:text-ink"
                    >
                      + добавить чип
                    </button>
                  </div>
                </Field>

                {/* 3D-сцена */}
                <SectionTitle>Сцена с чёрной дырой</SectionTitle>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Подпись слева">
                    <Input value={form.scene.label} onChange={(e) => patchField('scene', { label: e.target.value })} />
                  </Field>
                  <Field label="Подсказка справа">
                    <Input value={form.scene.hint} onChange={(e) => patchField('scene', { hint: e.target.value })} />
                  </Field>
                </div>

                {/* Профиль */}
                <SectionTitle>Секция «Профиль»</SectionTitle>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Заголовок">
                    <Input
                      value={form.profileSection.title}
                      onChange={(e) => patchField('profileSection', { title: e.target.value })}
                    />
                  </Field>
                  <Field label="Подзаголовок">
                    <Input
                      value={form.profileSection.subtitle}
                      onChange={(e) => patchField('profileSection', { subtitle: e.target.value })}
                    />
                  </Field>
                </div>

                <Field label="Обо мне">
                  <Textarea rows={3} value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} />
                </Field>

                <Field label="Текущий статус">
                  <div className="flex items-center gap-2">
                    <Input
                      value={form.status.text}
                      onChange={(e) => setForm({ ...form, status: { ...form.status, text: e.target.value } })}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        playToggle();
                        setForm({ ...form, status: { ...form.status, online: !form.status.online } });
                      }}
                      className={`glass-chip flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 font-mono text-[11px] transition-colors ${
                        form.status.online ? 'text-[#28c840]' : 'text-muted'
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${form.status.online ? 'bg-[#28c840]' : 'bg-muted'}`} />
                      {form.status.online ? 'онлайн' : 'офлайн'}
                    </button>
                  </div>
                </Field>

                <Field label="Плейлист">
                  <p className="-mt-1 mb-2 font-mono text-[10px] leading-relaxed text-muted">
                    загрузите свои mp3/wav со своего устройства — каждый файл сразу станет треком и будет реально
                    играть в плеере; без файла трек просто листается по таймеру
                  </p>
                  <label className="glass-chip mb-3 flex w-fit cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs text-ink transition-colors hover:text-accent">
                    ⇪ загрузить треки с устройства
                    <input
                      type="file"
                      accept="audio/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        handleTracksFromDevice(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <div className="flex flex-col gap-2">
                    {form.tracks.map((t, i) => (
                      <div key={t.id} className="glass-chip flex flex-col gap-2 rounded-2xl px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            value={t.title}
                            placeholder="Название"
                            onChange={(e) => updateTrack(i, { title: e.target.value })}
                            className="min-w-[100px] flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                          />
                          <input
                            value={t.artist}
                            placeholder="Автор"
                            onChange={(e) => updateTrack(i, { artist: e.target.value })}
                            className="min-w-[90px] flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                          />
                          <input
                            type="number"
                            min="1"
                            value={t.duration}
                            placeholder="сек"
                            onChange={(e) => updateTrack(i, { duration: Number(e.target.value) || 0 })}
                            className="w-16 shrink-0 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                          />
                          <button
                            type="button"
                            aria-label="Удалить трек"
                            onClick={() => removeTrack(i)}
                            className="shrink-0 text-muted transition-colors hover:text-[#ff5f57]"
                          >
                            ✕
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.05] font-mono text-[10px] text-muted">
                            {t.cover ? (
                              <img src={t.cover} alt="" className="h-full w-full object-cover" />
                            ) : (
                              '♪'
                            )}
                          </div>

                          <label className="glass-chip cursor-pointer rounded-full px-3 py-1.5 font-mono text-[10px] text-muted transition-colors hover:text-ink">
                            {t.src ? 'заменить аудио' : '+ аудиофайл'}
                            <input
                              type="file"
                              accept="audio/*"
                              className="hidden"
                              onChange={(e) => {
                                handleTrackAudioUpload(i, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {t.src && (
                            <button
                              type="button"
                              onClick={() => updateTrack(i, { src: undefined })}
                              className="font-mono text-[10px] text-muted transition-colors hover:text-[#ff5f57]"
                            >
                              убрать аудио
                            </button>
                          )}

                          <label className="glass-chip cursor-pointer rounded-full px-3 py-1.5 font-mono text-[10px] text-muted transition-colors hover:text-ink">
                            {t.cover ? 'заменить обложку' : '+ обложка'}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                handleTrackCoverUpload(i, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {t.cover && (
                            <button
                              type="button"
                              onClick={() => updateTrack(i, { cover: undefined })}
                              className="font-mono text-[10px] text-muted transition-colors hover:text-[#ff5f57]"
                            >
                              убрать обложку
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addTrack}
                      className="glass-chip mt-1 w-fit rounded-full px-4 py-2 text-xs text-muted transition-colors hover:text-ink"
                    >
                      + добавить вручную (без файла)
                    </button>
                  </div>
                </Field>

                <Field label="Любимые исполнители (через запятую)">
                  <Textarea rows={2} value={artistsText} onChange={(e) => setArtistsText(e.target.value)} />
                </Field>

                <Field label="Проекты">
                  <div className="flex flex-col gap-2">
                    {form.projects.map((p, i) => (
                      <div key={p.id} className="glass-chip flex flex-col gap-2 rounded-2xl px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <input
                            value={p.title}
                            placeholder="Название"
                            onChange={(e) => updateProject(i, { title: e.target.value })}
                            className="min-w-[90px] flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                          />
                          <input
                            value={p.tag}
                            placeholder="Тег"
                            onChange={(e) => updateProject(i, { tag: e.target.value })}
                            className="w-20 shrink-0 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                          />
                          <button
                            type="button"
                            aria-label="Удалить проект"
                            onClick={() => removeProject(i)}
                            className="shrink-0 text-muted transition-colors hover:text-[#ff5f57]"
                          >
                            ✕
                          </button>
                        </div>
                        <input
                          value={p.description}
                          placeholder="Описание"
                          onChange={(e) => updateProject(i, { description: e.target.value })}
                          className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                        />
                        <input
                          value={p.url}
                          placeholder="URL"
                          onChange={(e) => updateProject(i, { url: e.target.value })}
                          className="w-full bg-transparent font-mono text-[11px] text-muted outline-none placeholder:text-muted"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addProject}
                      className="glass-chip mt-1 w-fit rounded-full px-4 py-2 text-xs text-muted transition-colors hover:text-ink"
                    >
                      + добавить проект
                    </button>
                  </div>
                </Field>

                <Field label="Ссылки">
                  <div className="flex flex-col gap-2">
                    {form.links.map((l, i) => (
                      <div key={l.id} className="glass-chip flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2.5">
                        <input
                          value={l.label}
                          placeholder="Название"
                          onChange={(e) => updateLink(i, { label: e.target.value })}
                          className="min-w-[90px] flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                        />
                        <input
                          value={l.url}
                          placeholder="URL"
                          onChange={(e) => updateLink(i, { url: e.target.value })}
                          className="min-w-[140px] flex-[2] bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                        />
                        <button
                          type="button"
                          aria-label="Удалить ссылку"
                          onClick={() => removeLink(i)}
                          className="shrink-0 text-muted transition-colors hover:text-[#ff5f57]"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addLink}
                      className="glass-chip mt-1 w-fit rounded-full px-4 py-2 text-xs text-muted transition-colors hover:text-ink"
                    >
                      + добавить ссылку
                    </button>
                  </div>
                </Field>

                {/* Принципы */}
                <SectionTitle>Секция «Принципы»</SectionTitle>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Заголовок">
                    <Input
                      value={form.principlesSection.title}
                      onChange={(e) => patchField('principlesSection', { title: e.target.value })}
                    />
                  </Field>
                  <Field label="Подзаголовок">
                    <Input
                      value={form.principlesSection.subtitle}
                      onChange={(e) => patchField('principlesSection', { subtitle: e.target.value })}
                    />
                  </Field>
                </div>
                <Field label="Карточки принципов">
                  <div className="flex flex-col gap-2">
                    {form.principles.map((p, i) => (
                      <div key={p.id} className="glass-chip flex flex-col gap-2 rounded-2xl px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <input
                            value={p.glyph}
                            placeholder="Символ"
                            onChange={(e) => updatePrinciple(i, { glyph: e.target.value })}
                            className="w-14 shrink-0 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                          />
                          <input
                            value={p.title}
                            placeholder="Заголовок"
                            onChange={(e) => updatePrinciple(i, { title: e.target.value })}
                            className="min-w-[100px] flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                          />
                          <button
                            type="button"
                            aria-label="Удалить принцип"
                            onClick={() => removePrinciple(i)}
                            className="shrink-0 text-muted transition-colors hover:text-[#ff5f57]"
                          >
                            ✕
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={p.text}
                          placeholder="Описание"
                          onChange={(e) => updatePrinciple(i, { text: e.target.value })}
                          className="w-full resize-none bg-transparent text-xs text-ink outline-none placeholder:text-muted"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addPrinciple}
                      className="glass-chip mt-1 w-fit rounded-full px-4 py-2 text-xs text-muted transition-colors hover:text-ink"
                    >
                      + добавить принцип
                    </button>
                  </div>
                </Field>

                {/* Стек */}
                <SectionTitle>Секция «Стек»</SectionTitle>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Строка над заголовком">
                    <Input
                      value={form.stackSection.eyebrow}
                      onChange={(e) => patchField('stackSection', { eyebrow: e.target.value })}
                    />
                  </Field>
                  <Field label="Заголовок">
                    <Input
                      value={form.stackSection.title}
                      onChange={(e) => patchField('stackSection', { title: e.target.value })}
                    />
                  </Field>
                </div>
                <Field label="Технологии">
                  <div className="flex flex-wrap gap-2">
                    {form.stack.map((tech, i) => (
                      <div key={i} className="glass-chip flex items-center gap-1.5 rounded-full px-3 py-1.5">
                        <input
                          value={tech}
                          onChange={(e) => updateStackTag(i, e.target.value)}
                          className="w-24 bg-transparent text-xs text-ink outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Удалить тег"
                          onClick={() => removeStackTag(i)}
                          className="shrink-0 text-muted transition-colors hover:text-[#ff5f57]"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addStackTag}
                      className="glass-chip w-fit rounded-full px-3 py-1.5 text-xs text-muted transition-colors hover:text-ink"
                    >
                      + тег
                    </button>
                  </div>
                </Field>

                {/* Контакты */}
                <SectionTitle>Секция «Контакты»</SectionTitle>
                <Field label="Заголовок">
                  <Input
                    value={form.contactSection.title}
                    onChange={(e) => patchField('contactSection', { title: e.target.value })}
                  />
                </Field>
                <Field label="Подзаголовок">
                  <Textarea
                    rows={2}
                    value={form.contactSection.subtitle}
                    onChange={(e) => patchField('contactSection', { subtitle: e.target.value })}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Текст кнопки">
                    <Input
                      value={form.contactSection.buttonLabel}
                      onChange={(e) => patchField('contactSection', { buttonLabel: e.target.value })}
                    />
                  </Field>
                  <Field label="Ссылка на Telegram">
                    <Input
                      value={form.contactSection.telegram}
                      placeholder="https://t.me/username"
                      onChange={(e) => patchField('contactSection', { telegram: e.target.value })}
                    />
                  </Field>
                </div>
                <Field label="Строка терминала">
                  <Input
                    value={form.contactSection.terminalLine}
                    onChange={(e) => patchField('contactSection', { terminalLine: e.target.value })}
                  />
                </Field>

                {/* Футер */}
                <SectionTitle>Футер</SectionTitle>
                <Field label="Текст в футере">
                  <Input
                    value={form.footer.text}
                    onChange={(e) => patchField('footer', { text: e.target.value })}
                  />
                </Field>

                <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="font-mono text-[11px] text-muted transition-colors hover:text-[#ff5f57]"
                  >
                    сбросить всё
                  </button>
                  <div className="flex items-center gap-3">
                    {savedFlash && <span className="font-mono text-[11px] text-[#28c840]">сохранено ✓</span>}
                    <button
                      type="button"
                      onClick={handleSave}
                      className="rounded-full bg-accent/10 px-6 py-2.5 text-sm font-medium text-ink shadow-glass transition-transform hover:-translate-y-0.5"
                    >
                      Сохранить
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
