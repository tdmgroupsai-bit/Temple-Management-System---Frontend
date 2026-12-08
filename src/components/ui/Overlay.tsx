// Sheet (slides in from the right, for forms and details) and Modal (centred, for confirmations
// and wide content). Both are Radix dialogs: focus is trapped, Escape closes, the page behind is inert.
import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface OverlayProps {
  open?: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Keep the dialog open when the backdrop is clicked (forms with typed data). */
  sticky?: boolean;
}

const BACKDROP = 'fixed inset-0 z-50 bg-black/45 backdrop-blur-[3px] animate-fade-in';

function Head({ title, description }: Pick<OverlayProps, 'title' | 'description'>) {
  return (
    <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
      <div className="min-w-0">
        <Dialog.Title className="font-display text-xl leading-tight font-semibold text-fg">{title}</Dialog.Title>
        {description && <Dialog.Description className="mt-1 text-sm text-fg-muted">{description}</Dialog.Description>}
      </div>
      <Dialog.Close className="-mr-2 grid size-9 shrink-0 place-items-center rounded-lg text-fg-muted transition hover:bg-surface-2 hover:text-fg" aria-label="Close">
        <X className="size-4.5" />
      </Dialog.Close>
    </header>
  );
}

export function Sheet({ open = true, onClose, title, description, children, footer, sticky, size = 'md' }: OverlayProps & { size?: 'md' | 'lg' | 'xl' }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={BACKDROP} />
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={sticky ? (e) => e.preventDefault() : undefined}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full flex-col border-line bg-surface shadow-pop outline-none animate-sheet-in sm:inset-y-3 sm:right-3 sm:rounded-2xl sm:border',
            size === 'md' && 'sm:max-w-xl',
            size === 'lg' && 'sm:max-w-3xl',
            size === 'xl' && 'sm:max-w-5xl',
          )}
        >
          <Head title={title} description={description} />
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2/50 px-6 py-3.5 sm:rounded-b-2xl">{footer}</footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Modal({ open = true, onClose, title, description, children, footer, sticky, size = 'sm' }: OverlayProps & { size?: 'sm' | 'lg' | 'xl' }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={BACKDROP} />
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-3 sm:p-6">
          <Dialog.Content
            aria-describedby={undefined}
            onInteractOutside={sticky ? (e) => e.preventDefault() : undefined}
            className={cn(
              'pointer-events-auto flex max-h-full w-full flex-col rounded-2xl border border-line bg-surface shadow-pop outline-none animate-pop-in',
              size === 'sm' && 'max-w-md',
              size === 'lg' && 'max-w-3xl',
              size === 'xl' && 'max-w-6xl',
            )}
          >
            <Head title={title} description={description} />
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && <footer className="flex flex-wrap items-center justify-end gap-2 rounded-b-2xl border-t border-line bg-surface-2/50 px-6 py-3.5">{footer}</footer>}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
