import catalog from './catalog.mjs';

const maxBytes = 8192;
const maxEntries = 25;
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' });
const dayMs = 86_400_000;

const uuid = value => typeof value === 'string' && uuidV4.test(value);
function exact(value, ...keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function dimensionFor(stream, event) {
  switch (event?.name) {
    case 'app_active':
      if (stream === 'usage' && exact(event, 'name')) return '';
      break;
    case 'screen_view':
      if (stream === 'usage' && exact(event, 'name', 'screen') && catalog.screens.includes(event.screen)) return event.screen;
      break;
    case 'feature_used':
      if (stream === 'usage' && exact(event, 'name', 'feature') && catalog.features.includes(event.feature)) return event.feature;
      break;
    case 'app_error':
      if (stream === 'diagnostics' && exact(event, 'name', 'code') && catalog.errorCodes.includes(event.code)) return event.code;
      break;
    case 'surah_opened':
      if (stream === 'content' && exact(event, 'name', 'surah') && Number.isInteger(event.surah)
        && event.surah >= 1 && event.surah <= 114) return String(event.surah);
      break;
    case 'course_viewed':
      if (stream === 'content' && exact(event, 'name', 'courseId') && typeof event.courseId === 'string'
        && Object.hasOwn(catalog.courses, event.courseId)) return event.courseId;
      break;
    case 'lesson_viewed':
    case 'lesson_started':
    case 'lesson_completed':
      if (stream !== 'content' || typeof event.lessonId !== 'string') break;
      if (event.module === 'course') {
        if (exact(event, 'name', 'module', 'courseId', 'lessonId') && typeof event.courseId === 'string'
          && Object.hasOwn(catalog.courses, event.courseId) && catalog.courses[event.courseId].includes(event.lessonId)) {
          return `course:${event.courseId}:${event.lessonId}`;
        }
      } else if (exact(event, 'name', 'module', 'lessonId') && typeof event.module === 'string'
        && Object.hasOwn(catalog.lessons, event.module) && catalog.lessons[event.module].includes(event.lessonId)) {
        return `${event.module}:${event.lessonId}`;
      }
  }
}

function validateBatch(batch, now) {
  const stream = batch?.stream;
  if (stream === 'usage') {
    if (!exact(batch, 'version', 'stream', 'installationId', 'entries') || !uuid(batch.installationId)) return;
  } else if ((stream !== 'content' && stream !== 'diagnostics') || !exact(batch, 'version', 'stream', 'entries')) {
    return;
  }
  if (batch.version !== 1 || !Array.isArray(batch.entries)
    || batch.entries.length < 1 || batch.entries.length > maxEntries) return;
  const today = Date.parse(dayFormat.format(now) + 'T00:00:00Z');
  const ids = new Set();
  const rows = [];
  for (const entry of batch.entries) {
    if (!exact(entry, 'id', 'day', 'event') || !uuid(entry.id)
      || ids.has(entry.id) || entry.id === batch.installationId
      || typeof entry.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.day)) return;
    const day = Date.parse(entry.day + 'T00:00:00Z');
    if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== entry.day
      || day > today || day < today - 8 * dayMs) return;
    const dimension = dimensionFor(stream, entry.event);
    if (dimension === undefined) return;
    ids.add(entry.id);
    rows.push({ event_id: entry.id, event_day: entry.day, event_name: entry.event.name, dimension });
  }
  return { p_stream: stream, p_installation: batch.installationId ?? null, p_entries: rows };
}

async function readBody(request) {
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null && Number(declaredLength) > maxBytes) return { status: 413 };
  if (!request.body) return { status: 400 };

  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let length = 0;
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 5000);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (timedOut) return { status: 408 };
      if (done) break;
      if (value.length > maxBytes - length) {
        void reader.cancel().catch(() => {});
        return { status: 413 };
      }
      buffer.set(value, length);
      length += value.length;
    }
    return { payload: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length))) };
  } catch {
    return { status: timedOut ? 408 : 400 };
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
  }
}

function response(status, headers) {
  return new Response(null, { status, headers: { 'cache-control': 'no-store', ...headers } });
}

export function createHandler({ pilotToken, writeBatch, now = () => new Date() }) {
  return async request => {
    if (request.method !== 'POST') return response(405, { allow: 'POST' });
    if (!pilotToken || !/^[a-f0-9]{64}$/.test(pilotToken) || !writeBatch) return response(503);
    const supplied = request.headers.get('x-analytics-pilot-token');
    if (supplied?.length !== pilotToken.length) return response(401);
    let mismatch = 0;
    for (let index = 0; index < pilotToken.length; index++) {
      mismatch |= supplied.charCodeAt(index) ^ pilotToken.charCodeAt(index);
    }
    if (mismatch !== 0) return response(401);
    // The development runner has no cookie or browser session.
    if (request.headers.has('cookie')) return response(400);
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return response(415);
    const body = await readBody(request);
    if (body.status) return response(body.status);
    const batch = validateBatch(body.payload, now());
    if (!batch) return response(400);
    try {
      const result = await writeBatch(batch);
      if (result === 'accepted') return response(204);
      if (Number.isSafeInteger(result) && result > 0) return response(429, { 'retry-after': String(result) });
      if (result === 'invalid') return response(400);
    } catch {
      // Never expose or log the request, credentials, or upstream error body.
    }
    return response(503);
  };
}
