// For testers: every call this tab sent to the backend, newest first, with what went and what came back.
import { useState, useSyncExternalStore } from 'react';
import { EmptyState } from '@/components/ui/Bits';
import { Sheet } from '@/components/ui/Overlay';
import { openOverlay } from '@/engine/overlays';
import { getApiBase, getLog, subscribeLog, type LogEntry } from '@/lib/api';
import { cn } from '@/lib/cn';
import { timeOnly } from '@/lib/format';

const statusTone = (status: number) => (status === 0 || status >= 500 ? 'bg-danger-soft text-danger' : status >= 400 ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success');

function Entry({ entry }: { entry: LogEntry }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-b border-line last:border-0">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2.5 px-1 py-2.5 text-left text-[13px] hover:bg-surface-2/60">
        <span className={cn('tabular w-11 shrink-0 rounded-md py-0.5 text-center text-xs font-semibold', statusTone(entry.status))}>{entry.status || 'ERR'}</span>
        <span className="w-12 shrink-0 font-mono text-xs font-semibold text-fg-muted">{entry.method}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg">{entry.path}</span>
        {entry.code && <span className="shrink-0 font-mono text-[11px] text-danger">{entry.code}</span>}
        <span className="tabular shrink-0 text-xs text-fg-faint">{entry.ms} ms</span>
      </button>
      {open && (
        <div className="space-y-2 pb-3 text-xs">
          <p className="text-fg-faint">{timeOnly(entry.at)}</p>
          {entry.request !== undefined && (
            <pre className="max-h-48 overflow-auto rounded-lg bg-surface-2 p-3 font-mono text-[11px] leading-relaxed text-fg-muted">{JSON.stringify(entry.request, null, 2)}</pre>
          )}
          <pre className="max-h-72 overflow-auto rounded-lg bg-surface-2 p-3 font-mono text-[11px] leading-relaxed text-fg-muted">{typeof entry.response === 'string' ? entry.response : JSON.stringify(entry.response, null, 2)}</pre>
        </div>
      )}
    </li>
  );
}

function ApiLogSheet({ onClose }: { onClose: () => void }) {
  const log = useSyncExternalStore(subscribeLog, getLog);
  return (
    <Sheet title="Server calls" description={`Requests from this tab to ${getApiBase()} (cross-origin, allowed by the backend’s CORS rule).`} size="lg" onClose={onClose}>
      {log.length ? (
        <ul>
          {log.map((entry) => (
            <Entry key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <EmptyState title="No calls yet" />
      )}
    </Sheet>
  );
}

export const openApiLog = () => openOverlay((close) => <ApiLogSheet onClose={close} />);
