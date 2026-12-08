// A stack of open sheets and dialogs. Anything can open one from plain code (an action, a click
// handler) without threading state through components; they nest, so a form can open over a list.
import { TriangleAlert } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { toast } from 'sonner';
import { create } from 'zustand';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Overlay';
import { ApiError } from '@/lib/api';

interface Item {
  id: number;
  render: (close: () => void) => ReactNode;
}

const useOverlayStore = create<{ items: Item[] }>(() => ({ items: [] }));
let seq = 0;

const closeOverlay = (id: number) => useOverlayStore.setState((s) => ({ items: s.items.filter((i) => i.id !== id) }));

/** Opens an overlay; `render` receives a function that closes it. */
export function openOverlay(render: (close: () => void) => ReactNode) {
  const id = ++seq;
  useOverlayStore.setState((s) => ({ items: [...s.items, { id, render }] }));
  return () => closeOverlay(id);
}

export const closeAllOverlays = () => useOverlayStore.setState({ items: [] });

export function OverlayHost() {
  const items = useOverlayStore((s) => s.items);
  return (
    <>
      {items.map((item) => (
        <Fragment key={item.id}>{item.render(() => closeOverlay(item.id))}</Fragment>
      ))}
    </>
  );
}

/** Asks "are you sure?" and resolves to the answer. */
export function confirmDialog(opts: { title?: string; text: ReactNode; okLabel?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    openOverlay((close) => {
      const answer = (ok: boolean) => {
        resolve(ok);
        close();
      };
      return (
        <Modal
          title={opts.title || 'Please confirm'}
          onClose={() => answer(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => answer(false)}>
                Cancel
              </Button>
              <Button variant={opts.danger ? 'dangerSolid' : 'primary'} onClick={() => answer(true)} autoFocus>
                {opts.okLabel || 'Yes, continue'}
              </Button>
            </>
          }
        >
          <div className="flex gap-3.5">
            {opts.danger && (
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger">
                <TriangleAlert className="size-5" />
              </span>
            )}
            <p className="pt-1.5 text-sm leading-relaxed text-fg-muted">{opts.text}</p>
          </div>
        </Modal>
      );
    });
  });
}

/** Shows a failed call: the backend's message first, its status and code underneath. */
export function toastError(error: unknown) {
  if (error instanceof ApiError) {
    const many = error.messages.length > 1;
    toast.error(many ? 'Please check what you entered' : error.message, {
      description: many ? error.messages.slice(0, 5).join(' · ') : error.status ? `${error.status} · ${error.code ?? 'ERROR'}` : undefined,
      duration: 7000,
    });
  } else {
    toast.error(error instanceof Error ? error.message : String(error));
  }
}
