import { useEffect, useState } from 'react';
import { api, ApiError } from '../../api';
import { COPY } from '../../copy';
import { Card, ErrorText } from '../Shell';

interface Message {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  createdAt: number;
}

/** Demo only. Shows the emails the app would have sent, newest first, refreshed every 2 seconds. */
export function Outbox() {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api<{ messages: Message[] }>('/api/demo/outbox');
        if (!cancelled) {
          setMessages(res.messages);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
      }
    };
    void load();
    const id = setInterval(() => void load(), 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">{COPY.demo.outboxHeading}</h2>
      {error && <ErrorText>{error}</ErrorText>}
      {messages?.length === 0 && <p className="text-sm text-slate-400">{COPY.demo.outboxEmpty}</p>}
      {messages?.map((m) => (
        <article key={m.id} data-testid="outbox-message" className="space-y-1 rounded border border-slate-700 p-3 text-sm">
          <p>
            <span className="text-slate-400">{COPY.demo.outboxTo}:</span> {m.recipient}
          </p>
          <p>
            <span className="text-slate-400">{COPY.demo.outboxSubject}:</span> {m.subject}
          </p>
          <pre className="whitespace-pre-wrap break-words text-slate-300">{m.body}</pre>
        </article>
      ))}
    </Card>
  );
}
