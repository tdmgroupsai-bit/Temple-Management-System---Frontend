import { cn } from '@/lib/cn';

/** The temple mark: a shikhara on a saffron-to-maroon tile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-amber-500 via-orange-600 to-rose-800 text-white shadow-lg shadow-orange-900/30', className)}>
      <svg viewBox="0 0 48 48" className="size-[62%]" aria-hidden>
        <path d="M24 5l3.6 8h-7.2L24 5zm-6.4 10h12.8l2.8 7.2H14.8l2.8-7.2zm-5.6 9.2h24v3.6H12v-3.6zm2 5.6h20V42H14V29.8zm7.2 2.8V42h5.6v-9.4h-5.6z" fill="currentColor" />
      </svg>
    </span>
  );
}

/** A quiet mandala drawn with hairlines; used as a background ornament. */
export function Mandala({ className }: { className?: string }) {
  const petals = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <svg viewBox="0 0 400 400" className={className} fill="none" stroke="currentColor" strokeWidth="0.8" aria-hidden>
      {[60, 100, 140, 190].map((r) => (
        <circle key={r} cx="200" cy="200" r={r} />
      ))}
      {petals.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 200 200)`}>
          <path d="M200 10 C 222 60, 222 100, 200 140 C 178 100, 178 60, 200 10 Z" />
          <path d="M200 100 C 212 125, 212 145, 200 165 C 188 145, 188 125, 200 100 Z" />
        </g>
      ))}
      {Array.from({ length: 12 }, (_, i) => i * 30).map((angle) => (
        <path key={`s${angle}`} transform={`rotate(${angle} 200 200)`} d="M200 140 C 206 165, 206 180, 200 200 C 194 180, 194 165, 200 140 Z" />
      ))}
    </svg>
  );
}
