// Серверное хранилище данных сайта. Раньше данные лежали в localStorage
// каждого браузера — из-за этого у каждого посетителя был свой текст.
// Теперь единственный источник правды — JSON-файл на сервере (data/site-data.json).
// Админка пишет сюда через PUT, все посетители читают отсюда через GET —
// поэтому изменения из админ-панели видят все.

import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'site-data.json');

// Не даём кешировать этот роут ни Next.js, ни браузеру/CDN — иначе
// посетители будут какое-то время видеть старые данные.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function readStoredData() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    // Файла ещё нет (свежая установка) или он повреждён — значит, данных
    // на сервере пока нет, и клиент сам подставит дефолты.
    return null;
  }
}

export async function GET() {
  const data = await readStoredData();
  return NextResponse.json(
    { data },
    { headers: { 'Cache-Control': 'no-store, must-revalidate' } }
  );
}

export async function PUT(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  }
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(body, null, 2), 'utf-8');
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await fs.unlink(DATA_FILE);
  } catch {
    // файла и так не было — не ошибка
  }
  return NextResponse.json({ ok: true });
}
