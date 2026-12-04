const byId = id => document.getElementById(id);
const digits = new Intl.NumberFormat('tr-TR');
const percent = new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const screenNames = {
  home: 'Günüm', library: 'Kütüphane', journey: 'Yolculuğum', quran: 'Kur’an',
  quran_read: 'Mushaf okuyucu', quran_listen: 'Sure dinleme', learning: 'Öğrenme',
  elifba: 'Elif Bâ', tajwid: 'Tecvid', ethics: 'Ahlak', siyer: 'Siyer',
  stories: 'Kıssalar', devotions: 'Dualar', names: 'İsimler', tools: 'Araçlar',
  prayer_times: 'Namaz vakitleri', qibla: 'Kıble',
};
let report;
let request;

function ranking(id, rows, empty = 'Bu dönemde kayıt yok.') {
  const container = byId(id);
  container.replaceChildren();
  if (!rows.length) {
    container.textContent = empty;
    return;
  }
  const max = Math.max(...rows.map(row => row.value), 1);
  for (const { label, value, formatted } of rows) {
    const item = document.createElement('div');
    item.className = 'rank-row';
    const title = document.createElement('span');
    title.textContent = label;
    const total = document.createElement('strong');
    total.textContent = formatted ?? digits.format(value);
    const bar = document.createElement('meter');
    bar.max = max;
    bar.value = value;
    bar.setAttribute('aria-hidden', 'true');
    item.append(title, total, bar);
    container.append(item);
  }
}

function plot(rows) {
  const canvas = byId('trend');
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height || !rows.length) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const max = Math.max(...rows.map(row => row.total), 1);
  const ticks = Math.min(max, 4);
  const left = 44;
  const base = height - 27;
  const step = (width - left - 10) / rows.length;
  const gap = Math.max(2, step * 0.24);
  ctx.font = '13px system-ui';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= ticks; i++) {
    const total = Math.round(i * max / ticks);
    const y = base - total / max * (base - 12);
    ctx.strokeStyle = '#d8e4dd';
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(width - 10, y);
    ctx.stroke();
    ctx.fillStyle = '#52675f';
    ctx.fillText(digits.format(total), 4, y);
  }
  rows.forEach(({ day, total }, index) => {
    const x = left + step * index;
    const bar = total / max * (base - 12);
    ctx.fillStyle = '#176854';
    if (bar) ctx.fillRect(x + gap / 2, base - bar, Math.max(1, step - gap), bar);
    if (index === 0 || (index === rows.length - 1 && rows.length > 1)
      || (index % Math.ceil(60 / step) === 0 && index * step < (rows.length - 1) * step - 55)) {
      ctx.fillStyle = '#52675f';
      ctx.textAlign = index === rows.length - 1 ? 'right' : 'left';
      ctx.fillText(date.format(new Date(day)), index === rows.length - 1 ? width - 10 : x, height - 10);
      ctx.textAlign = 'left';
    }
  });
  canvas.setAttribute('aria-label', rows.map(row => date.format(new Date(row.day)) + ': ' + row.total).join(', '));
}

function render(data) {
  ['dau', 'wau', 'mau'].forEach((id, index) => { byId(id).textContent = digits.format(data.active[index]); });
  ['started', 'completed'].forEach((id, index) => { byId(id).textContent = digits.format(data.lessons[index]); });
  ranking('screens', data.screens.map(row => ({ label: screenNames[row.name] ?? row.name, value: row.total })));
  for (const [id, event] of [['surahs', 'surah_opened'], ['courses', 'course_viewed'], ['lessons', 'lesson_viewed']]) {
    ranking(id, data.content.filter(row => row.event_name === event).map(row => ({
      label: data.labels?.[row.name] ?? (id === 'surahs' ? row.name + '. sure' : row.name.split(':').at(-1).replaceAll('-', ' ')),
      value: row.total,
    })));
  }
  ranking('retention', data.retention.map(row => ({
    label: row.n + '. gün',
    value: row.returned / row.eligible,
    formatted: percent.format(row.returned / row.eligible),
  })), 'Henüz ölçüm için yeterli geçmiş yok.');
  plot(data.trend);
}

async function refresh() {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  byId('refresh').disabled = true;
  byId('status').textContent = 'Veriler yükleniyor…';
  try {
    const response = await fetch('/api/report?days=' + byId('period').value, { signal: controller.signal });
    if (!response.ok) throw new Error('report_unavailable');
    const data = await response.json();
    report = data;
    byId('source').textContent = data.source ?? 'Analytics';
    render(data);
    byId('status').textContent = date.format(new Date(data.today)) + ' · İstanbul saati';
  } catch {
    if (request === controller) byId('status').textContent = 'Yerel rapor alınamadı. Tekrar yenileyebilirsin.';
  } finally {
    if (request === controller) byId('refresh').disabled = false;
  }
}

byId('refresh').addEventListener('click', refresh);
byId('period').addEventListener('change', refresh);
new ResizeObserver(() => { if (report) plot(report.trend); }).observe(byId('trend'));
void refresh();
