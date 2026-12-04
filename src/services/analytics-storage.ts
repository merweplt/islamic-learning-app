import {
  isContentEvent, isDiagnosticEvent, isUsageEvent,
  type AnalyticsEntry, type ContentEvent, type DiagnosticEvent, type UsageEvent,
} from '../types/analytics';
import { istanbulDay } from './prayer-times';

export const analyticsStorageKey = '@ayetiz/analytics/v1';
export const maxPending = 200;
export const maxAgeMs = 7 * 24 * 60 * 60 * 1000;

export type PendingEntry =
  | { queuedAt: number; stream: 'usage'; entry: AnalyticsEntry<UsageEvent> }
  | { queuedAt: number; stream: 'content'; entry: AnalyticsEntry<ContentEvent> }
  | { queuedAt: number; stream: 'diagnostics'; entry: AnalyticsEntry<DiagnosticEvent> };

export type AnalyticsState = {
  version: 1;
  consent: true;
  grantId: string;
  installationId: string | null;
  pending: PendingEntry[];
};

export function isAnalyticsId(value: unknown): value is string {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}

function hasKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function readEntry(value: unknown, time: number): PendingEntry | undefined {
  if (!hasKeys(value, ['queuedAt', 'stream', 'entry'])) return;
  const { queuedAt, stream, entry } = value;
  if (typeof queuedAt !== 'number' || !Number.isSafeInteger(queuedAt)
    || queuedAt < time - maxAgeMs || queuedAt > time) return;
  if (!hasKeys(entry, ['id', 'day', 'event']) || !isAnalyticsId(entry.id)
    || entry.day !== istanbulDay(new Date(queuedAt))) return;

  const { id, day, event } = entry;
  if (stream === 'usage' && isUsageEvent(event)) return { queuedAt, stream, entry: { id, day, event } };
  if (stream === 'content' && isContentEvent(event)) return { queuedAt, stream, entry: { id, day, event } };
  if (stream === 'diagnostics' && isDiagnosticEvent(event)) return { queuedAt, stream, entry: { id, day, event } };
}

export function readAnalyticsState(raw: string, grantId: string, time: number): AnalyticsState | null {
  if (raw.length > 128_000) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!hasKeys(value, ['version', 'consent', 'grantId', 'installationId', 'pending'])
    || value.version !== 1 || value.consent !== true || value.grantId !== grantId || !Array.isArray(value.pending)
    || (value.installationId !== null && !isAnalyticsId(value.installationId))) return null;

  const pending: PendingEntry[] = [];
  const seen = new Set<string | null>([value.installationId]);
  for (const candidate of value.pending) {
    const item = readEntry(candidate, time);
    if (!item || seen.has(item.entry.id) || (item.stream === 'usage' && !value.installationId)) continue;
    seen.add(item.entry.id);
    pending.push(item);
    if (pending.length === maxPending) break;
  }
  return { version: 1, consent: true, grantId, installationId: value.installationId, pending };
}
