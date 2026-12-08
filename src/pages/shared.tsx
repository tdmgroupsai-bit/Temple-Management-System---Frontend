// Pieces used by several pages: table cells with their own look, and the photo gallery.
import { FileText, ImageOff, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { confirmDialog, toastError } from '@/engine/overlays';
import type { Row } from '@/engine/types';
import { api, download, fileUrl } from '@/lib/api';
import { safeUrl } from '@/lib/safe';

/** "12 kg" with a LOW flag when the item is at or under its reorder level. */
export function StockCell({ row }: { row: Row }) {
  const low = row.reorderLevel !== null && row.reorderLevel !== undefined && Number(row.currentQuantity) <= Number(row.reorderLevel);
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={low ? 'tabular font-semibold text-danger' : 'tabular'}>
        {row.currentQuantity} {String(row.unit).toLowerCase()}
      </span>
      {low && <Badge tone="bad">Low</Badge>}
    </span>
  );
}

/** Bills are private files: fetched with the access token, then opened. */
export function BillCell({ row }: { row: Row }) {
  if (!row.billFile) return <span className="text-fg-faint">—</span>;
  return (
    <button type="button" className="inline-flex items-center gap-1.5 text-primary hover:underline" onClick={() => download(`/files/${row.billFile.id}/download`).catch(toastError)}>
      <FileText className="size-4" /> Open bill
    </button>
  );
}

export interface GalleryImage {
  id?: string;
  url: string;
  caption?: string | null;
}

/** A grid of photos. With `removePath`, each photo can be removed (DELETE removePath(id)). */
export function Gallery({ images, removePath, onChanged, empty = 'No photos yet.' }: { images: GalleryImage[]; removePath?: (id: string) => string; onChanged?: () => void | Promise<void>; empty?: string }) {
  if (!images.length)
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-sm text-fg-muted">
        <ImageOff className="size-6 text-fg-faint" />
        {empty}
      </div>
    );
  const remove = async (id: string) => {
    if (!(await confirmDialog({ title: 'Remove photo', text: 'Remove this photo? This cannot be undone.', okLabel: 'Remove', danger: true }))) return;
    try {
      await api('DELETE', removePath!(id));
      toast.success('Photo removed');
      await onChanged?.();
    } catch (error) {
      toastError(error);
    }
  };
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {images.map((img, i) => (
        <figure key={img.id ?? i} className="group relative overflow-hidden rounded-xl border border-line bg-surface-2">
          <a href={safeUrl(fileUrl(img.url))} target="_blank" rel="noopener noreferrer">
            <img src={fileUrl(img.url)} alt={img.caption || ''} loading="lazy" className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" />
          </a>
          {img.caption && <figcaption className="truncate px-3 py-2 text-xs text-fg-muted">{img.caption}</figcaption>}
          {removePath && img.id && (
            <button
              type="button"
              onClick={() => remove(img.id!)}
              className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg bg-black/55 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 focus-visible:opacity-100"
              aria-label="Remove photo"
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </figure>
      ))}
    </div>
  );
}
