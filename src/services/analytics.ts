import {
  isContentEvent,
  isDiagnosticEvent,
  isUsageEvent,
  type AnalyticsBatch,
  type AnalyticsEntry,
  type ContentEvent,
  type DiagnosticEvent,
  type UsageEvent,
} from '../types/analytics';
import {
  analyticsStorageKey, isAnalyticsId, maxAgeMs, maxPending, readAnalyticsState,
  type AnalyticsState, type PendingEntry,
} from './analytics-storage';
import type { StoragePort } from './local-store';
import { istanbulDay } from './prayer-times';

type AnalyticsOptions = {
  storage: StoragePort & { removeItem(key: string): Promise<void> };
  consent: { read(): Promise<string | null>; write(value: string): Promise<void> };
  shared?: {
    lock<Result>(scope: 'storage' | 'send', operation: () => Promise<Result>): Promise<Result>;
    watch(onChange: () => void): void;
  };
  newId: () => string;
  send?: (batch: AnalyticsBatch, signal: AbortSignal) => Promise<'accepted' | 'retry' | 'discard'>;
  now?: () => Date;
};

type ConsentSnapshot = {
  ready: boolean;
  enabled: boolean;
  error: 'read' | 'enable' | 'clear' | 'revoke' | null;
};

const initial: ConsentSnapshot = { ready: false, enabled: false, error: null };
const maxBatch = 25;

export function createAnalytics({ storage, consent, shared, newId, send, now = () => new Date() }: AnalyticsOptions) {
  let snapshot = initial;
  let state: AnalyticsState | null = null;
  let operations = Promise.resolve();
  let consentWrites = Promise.resolve();
  let generation = 0;
  let request: AbortController | undefined;
  let failures = 0;
  let retryAt = 0;
  let watching = false;
  let observedConsent: string | null = null;
  // Keep a failed opt-out authoritative in this process even if both stores are unavailable.
  let revoking = false;
  const listeners = new Set<() => void>();

  function publish(next: ConsentSnapshot) {
    if (next.ready === snapshot.ready && next.enabled === snapshot.enabled && next.error === snapshot.error) return;
    snapshot = next;
    listeners.forEach(listener => listener());
  }

  function stop() {
    generation += 1;
    state = null;
    failures = 0;
    retryAt = 0;
    const active = request;
    request = undefined;
    active?.abort();
  }

  function serialize<Result>(operation: () => Promise<Result>) {
    const result = operations.then(() => shared ? shared.lock('storage', operation) : operation());
    operations = result.then(() => {}, () => {});
    return result;
  }

  function makeId() {
    const id = newId();
    if (!isAnalyticsId(id)) throw new Error('Invalid analytics identifier');
    return id;
  }

  function persist(next: AnalyticsState) {
    return storage.setItem(analyticsStorageKey, JSON.stringify(next));
  }

  function writeConsent(value: string) {
    const result = consentWrites.then(() => consent.write(value));
    consentWrites = result.catch(() => {});
    return result;
  }

  async function refresh(clean = false) {
    if (revoking) return;
    const epoch = generation;
    const [grant, raw] = await Promise.all([consent.read(), storage.getItem(analyticsStorageKey)]).catch(() => {
      if (epoch === generation) readFailed();
      throw new Error('Analytics storage unavailable');
    });
    if (epoch !== generation) return;
    observedConsent = grant;
    const restored = raw !== null && isAnalyticsId(grant) ? readAnalyticsState(raw, grant, now().getTime()) : null;
    if (state && state.grantId !== restored?.grantId) stop();
    state = restored;
    publish({ ready: true, enabled: restored !== null, error: null });
    if (clean && raw !== null && !restored) {
      try {
        await storage.removeItem(analyticsStorageKey);
      } catch {
        if (!revoking) publish({ ready: true, enabled: false, error: 'clear' });
      }
    } else if (clean && restored && raw !== JSON.stringify(restored)) {
      await persist(restored);
    }
  }

  function readFailed() {
    if (revoking) return;
    stop();
    publish({ ...initial, error: 'read' });
  }

  function initialize() {
    if (shared && !watching) {
      shared.watch(() => {
        if (revoking) return;
        stop();
        publish(initial);
        void initialize();
      });
      watching = true;
    }
    return serialize(async () => {
      if (!snapshot.ready) await refresh(true);
    }).catch(readFailed);
  }

  function setConsent(granted: boolean) {
    if (granted !== true) {
      revoking = true;
      stop();
      const epoch = generation;
      // Native consent can be invalidated without waiting for an in-flight queue write.
      const nativeDenial = shared ? undefined : writeConsent('off').then(() => true, () => false);
      const cleared = serialize(async () => {
        const revoked = await (nativeDenial ?? writeConsent('off').then(() => true, () => false));
        if (revoked && epoch === generation) observedConsent = 'off';
        try {
          await storage.removeItem(analyticsStorageKey);
        } catch {
          if (!revoked) {
            // Invalidate the queue even when the independent consent write and deletion fail.
            await storage.setItem(analyticsStorageKey, JSON.stringify({ consent: false }));
          }
          return 'clear' as const;
        }
        return null;
      }).catch(() => 'revoke' as const).then(error => {
        if (epoch === generation) {
          revoking = error !== null;
          publish({ ready: true, enabled: false, error });
        }
        return error === null;
      });
      publish({ ready: true, enabled: false, error: null });
      return cleared;
    }

    const epoch = generation;
    const observed = observedConsent;
    return serialize(async () => {
      if (epoch !== generation || revoking || !snapshot.ready || snapshot.error === 'clear') return false;
      if (shared) await refresh();
      if (epoch !== generation || revoking || (shared && observed !== observedConsent)) return false;
      if (state) return true;
      const next: AnalyticsState = { version: 1, consent: true, grantId: makeId(), installationId: null, pending: [] };
      await persist(next);
      if (epoch !== generation) return false;
      await writeConsent(next.grantId);
      if (epoch !== generation) return false;
      observedConsent = next.grantId;
      state = next;
      publish({ ready: true, enabled: true, error: null });
      return true;
    }).catch(() => {
      if (epoch === generation) publish({ ready: true, enabled: false, error: 'enable' });
      return false;
    });
  }

  function append<Event extends UsageEvent | ContentEvent | DiagnosticEvent>(
    event: Event,
    toPending: (entry: AnalyticsEntry<Event>, queuedAt: number) => PendingEntry,
  ) {
    const epoch = generation;
    const grant = state?.grantId;
    const date = now();
    const queuedAt = date.getTime();
    const savedEvent = { ...event };
    return serialize(async () => {
      if (epoch !== generation) return false;
      if (shared) await refresh();
      if (!state || !grant || grant !== state.grantId || epoch !== generation) return false;
      const time = now().getTime();
      if (!Number.isSafeInteger(queuedAt) || queuedAt < time - maxAgeMs || queuedAt > time) return false;
      const pending = state.pending.filter(item => item.queuedAt >= time - maxAgeMs && item.queuedAt <= time);
      if (pending.length >= maxPending) return false;
      const id = makeId();
      const item = toPending({ id, day: istanbulDay(date), event: savedEvent }, queuedAt);
      const installationId = state.installationId ?? (item.stream === 'usage' ? makeId() : null);
      if (id === installationId || pending.some(row => row.entry.id === id || row.entry.id === installationId)) return false;
      const next = { ...state, installationId, pending: [...pending, item] };
      await persist(next);
      if (epoch !== generation) return false;
      state = next;
      return true;
    }).catch(() => false);
  }

  async function flushPending() {
    if (!send || !state || request) return;
    const epoch = generation;
    const grant = state.grantId;
    const controller = new AbortController();
    request = controller;
    try {
      const delivery = await serialize(async () => {
        if (request !== controller) return;
        if (shared) await refresh();
        if (!state || state.grantId !== grant || request !== controller || now().getTime() < retryAt) return;
        const batch = makeBatch(state, now().getTime());
        if (!batch) return;
        const ids = new Set(batch.entries.map(entry => entry.id));
        // Start under the storage lock, but release it while the network is in flight.
        return { ids, outcome: send(batch, controller.signal) };
      });
      if (!delivery) return;
      const outcome = await delivery.outcome;
      if (outcome === 'accepted' || outcome === 'discard') {
        await serialize(async () => {
          if (request !== controller) return;
          if (shared) await refresh();
          if (!state || state.grantId !== grant || request !== controller) return;
          const next = { ...state, pending: state.pending.filter(item => !delivery.ids.has(item.entry.id)) };
          await persist(next);
          if (request !== controller) return;
          state = next;
          failures = 0;
          retryAt = 0;
        });
        return;
      }
    } catch {
      // Retain the original IDs when transport or acknowledgement persistence fails.
    } finally {
      if (request === controller) request = undefined;
    }
    if (epoch !== generation) return;
    failures = Math.min(failures + 1, 7);
    retryAt = now().getTime() + Math.min(60_000, 1_000 * 2 ** (failures - 1));
  }

  return {
    initialize,
    setConsent,
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    recordUsage(event: UsageEvent) {
      if (!state || !isUsageEvent(event)) return Promise.resolve(false);
      return append(event, (entry, queuedAt) => ({ queuedAt, stream: 'usage', entry }));
    },
    recordContent(event: ContentEvent) {
      if (!state || !isContentEvent(event)) return Promise.resolve(false);
      return append(event, (entry, queuedAt) => ({ queuedAt, stream: 'content', entry }));
    },
    recordDiagnostic(event: DiagnosticEvent) {
      if (!state || !isDiagnosticEvent(event)) return Promise.resolve(false);
      return append(event, (entry, queuedAt) => ({ queuedAt, stream: 'diagnostics', entry }));
    },
    async flush() {
      if (!send || !state) return;
      const epoch = generation;
      if (!shared) return flushPending();
      await shared.lock('send', async () => {
        if (epoch === generation) await flushPending();
      }).catch(() => {});
    },
  };
}

function makeBatch(state: AnalyticsState, time: number): AnalyticsBatch | undefined {
  const pending = state.pending.filter(item => item.queuedAt >= time - maxAgeMs && item.queuedAt <= time);
  const stream = pending[0]?.stream;
  const copy = <Event>(entry: AnalyticsEntry<Event>) => ({ ...entry, event: { ...entry.event } });
  if (stream === 'usage' && state.installationId) {
    const entries = pending.filter(item => item.stream === 'usage').slice(0, maxBatch).map(item => copy(item.entry));
    return { version: 1, stream, installationId: state.installationId, entries };
  }
  if (stream === 'content') {
    const entries = pending.filter(item => item.stream === 'content').slice(0, maxBatch).map(item => copy(item.entry));
    return { version: 1, stream, entries };
  }
  if (stream === 'diagnostics') {
    const entries = pending.filter(item => item.stream === 'diagnostics').slice(0, maxBatch).map(item => copy(item.entry));
    return { version: 1, stream, entries };
  }
}
