import { COPY } from '../../copy';
import { useOwner } from '../../owner/OwnerProvider';
import { Card, ErrorText } from '../Shell';

/** Demo only. The emails the app would have sent, newest first, from the frame's shared poller. */
export function Outbox() {
  const { outbox } = useOwner();
  const { messages, error } = outbox;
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
