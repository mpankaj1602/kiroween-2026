import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { COPY } from '../copy';
import { isToOwner, type OutboxMessage } from '../lib/outboxRows';

function readSeen(key: string): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

function writeSeen(key: string, seen: Set<string>): void {
  try {
    sessionStorage.setItem(key, JSON.stringify([...seen]));
  } catch {
    // Storage can be blocked; "New" tags then reset on reload.
  }
}

/**
 * Demo only: the emails the app would have sent, newest first, polled every 2 seconds. One poller for the whole
 * frame (nav count, latest line, Home preview, Outbox view). Messages that arrive after the first load are
 * reported to `onArrivals`, batched within 1 second, for the outbox live region.
 */
export function useOutbox(enabled: boolean, ownerId: string, ownerEmail: string | null, onArrivals: (text: string) => void) {
  const [messages, setMessages] = useState<OutboxMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seenKey = `outbox-seen:${ownerId}`;
  const [seen, setSeen] = useState<Set<string>>(() => readSeen(seenKey));
  const known = useRef<Set<string> | null>(null);
  const batch = useRef<OutboxMessage[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const arrivals = useRef(onArrivals);
  arrivals.current = onArrivals;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api<{ messages: OutboxMessage[] }>('/api/demo/outbox');
        if (cancelled) return;
        setMessages(res.messages);
        setError(null);
        if (known.current === null) {
          known.current = new Set(res.messages.map((m) => m.id));
          return;
        }
        const fresh = res.messages.filter((m) => !known.current!.has(m.id));
        fresh.forEach((m) => known.current!.add(m.id));
        if (fresh.length === 0) return;
        batch.current.push(...fresh);
        if (timer.current) return;
        timer.current = setTimeout(() => {
          const items = batch.current.map((m) => ({
            subject: m.subject,
            to: isToOwner(m.recipient, ownerEmail) ? COPY.outbox.toYouShort : m.recipient,
          }));
          batch.current = [];
          timer.current = null;
          arrivals.current(COPY.outbox.arrivals(items));
        }, 1000);
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
      }
    };
    void load();
    const id = setInterval(() => void load(), 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [enabled, ownerEmail]);

  const markSeen = useCallback(
    (ids?: string[]) => {
      setSeen((prev) => {
        const next = new Set(prev);
        (ids ?? messages?.map((m) => m.id) ?? []).forEach((id) => next.add(id));
        writeSeen(seenKey, next);
        return next;
      });
    },
    [messages, seenKey],
  );

  const isNew = useCallback((id: string) => !seen.has(id), [seen]);
  const newCount = messages?.filter((m) => !seen.has(m.id)).length ?? 0;
  return { messages, error, newCount, isNew, markSeen };
}

export type OutboxApi = ReturnType<typeof useOutbox>;
