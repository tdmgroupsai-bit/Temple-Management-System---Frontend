import { ExternalLink, MapPin } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { fileUrl } from '@/lib/api';

/** The banner above the temple profile form: cover, name, place and where it stands. */
export function TempleSummary({ temple: t }: { temple: any }) {
  const cover = fileUrl(t.coverImage?.url);
  const place = [t.city, t.state].filter(Boolean).join(', ');
  return (
    <div className="card relative overflow-hidden">
      <div className="absolute inset-0 bg-linear-to-br from-amber-600 via-orange-700 to-rose-900" />
      {cover && <img src={cover} alt="" className="absolute inset-0 size-full object-cover opacity-45" />}
      <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent" />
      <div className="relative flex flex-wrap items-end justify-between gap-4 p-6 pt-16 text-white">
        <div>
          <h2 className="text-2xl font-semibold sm:text-3xl">{t.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-white/80">
            <MapPin className="size-4" /> {place || 'No address yet'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {t.sect && <StatusBadge value={t.sect} className="bg-white/15 text-white backdrop-blur" />}
          <Badge className="bg-white/15 text-white backdrop-blur">{t.isPublished ? 'On the website' : 'Not on the website'}</Badge>
          <Badge className="bg-white/15 text-white backdrop-blur">{t.isActive ? 'Active' : 'Inactive'}</Badge>
          {t.isPublished && t.slug && (
            <Link to={`/site/${t.slug}`} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-900 hover:bg-white/90">
              View public page <ExternalLink className="size-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
