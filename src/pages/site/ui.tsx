// Building blocks of the public website's look: reveal-on-scroll motion, gold ornaments, the hero
// backdrop and a temple silhouette for temples without a cover photo.
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import { animate, motion, useInView, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Mandala } from '@/components/Brand';
import { cn } from '@/lib/cn';

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Page-width wrapper used by every public page. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-5 sm:px-8', className)}>{children}</div>;
}

/** Fades and lifts its content in the first time it scrolls into view (instantly with reduced motion). */
export function Reveal({ delay = 0, y = 24, className, children, ...rest }: { delay?: number; y?: number; className?: string; children: ReactNode } & Omit<HTMLMotionProps<'div'>, 'children'>) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.8, delay, ease: EASE }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Children appear one after another as the group scrolls into view. */
export function Stagger({ className, children, step = 0.08 }: { className?: string; children: ReactNode; step?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : 'hidden'}
      whileInView="shown"
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      variants={{ hidden: {}, shown: { transition: { staggerChildren: step } } }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <motion.div
      className={className}
      variants={{ hidden: { opacity: 0, y: 28 }, shown: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE } } }}
    >
      {children}
    </motion.div>
  );
}

/** A gold hairline with a small diamond in the middle. */
export function Ornament({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn('flex items-center gap-3', className)} aria-hidden>
      <span className={cn('h-px w-12 bg-linear-to-r from-transparent', light ? 'to-amber-300/70' : 'to-gold/70')} />
      <svg viewBox="0 0 12 12" className={cn('size-2.5', light ? 'text-amber-300' : 'text-gold')}>
        <path d="M6 0l6 6-6 6-6-6z" fill="currentColor" />
      </svg>
      <span className={cn('h-px w-12 bg-linear-to-l from-transparent', light ? 'to-amber-300/70' : 'to-gold/70')} />
    </span>
  );
}

/** Small gold caps above a heading. */
export function Eyebrow({ children, light, className }: { children: ReactNode; light?: boolean; className?: string }) {
  return <p className={cn('text-[11px] font-semibold tracking-[0.32em] uppercase sm:text-xs', light ? 'text-amber-300/90' : 'text-gold', className)}>{children}</p>;
}

/** Centered (or left) section heading: eyebrow, display title, ornament, optional action. */
export function SectionHeading({ eyebrow, title, action, align = 'left', className }: { eyebrow?: string; title: string; action?: ReactNode; align?: 'left' | 'center'; className?: string }) {
  return (
    <Reveal className={cn('mb-8 flex flex-wrap items-end justify-between gap-4', align === 'center' && 'flex-col items-center text-center', className)}>
      <div className={cn(align === 'center' && 'flex flex-col items-center')}>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 className="mt-2 text-3xl leading-tight font-semibold text-fg sm:text-4xl">{title}</h2>
        <Ornament className={cn('mt-4', align === 'left' && '[&>span:first-child]:hidden')} />
      </div>
      {action}
    </Reveal>
  );
}

/** The deep saffron-to-maroon backdrop with a slowly turning mandala and a soft glow. */
export function HeroBackdrop({ className, mandala = true }: { className?: string; mandala?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden>
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_80%_0%,#9a3412_0%,#5a1a10_38%,#2a120c_70%,#160a07_100%)]" />
      <div className="absolute -top-1/3 left-1/2 h-[80%] w-[70%] -translate-x-1/2 rounded-full bg-amber-500/20 blur-[120px]" />
      {mandala && (
        <>
          <motion.div
            className="absolute top-1/2 -right-[18rem] size-[46rem] -translate-y-1/2 sm:-right-[12rem] sm:size-[56rem]"
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 240, repeat: Infinity, ease: 'linear' }}
          >
            <Mandala className="size-full text-amber-300/[0.16]" />
          </motion.div>
          <motion.div
            className="absolute -bottom-64 -left-56 size-[32rem]"
            animate={reduce ? undefined : { rotate: -360 }}
            transition={{ duration: 300, repeat: Infinity, ease: 'linear' }}
          >
            <Mandala className="size-full text-amber-200/[0.08]" />
          </motion.div>
        </>
      )}
      <Sparks />
      {/* fine grain for depth */}
      <div className="absolute inset-0 opacity-[0.07] mix-blend-overlay [background-image:url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22120%22 height=%22120%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%222%22/></filter><rect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23n)%22/></svg>')]" />
    </div>
  );
}

const SPARKS = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  top: (i * 53 + 7) % 100,
  size: 2 + (i % 3),
  delay: (i % 6) * 0.9,
  duration: 6 + (i % 5),
}));

/** Tiny gold motes drifting upward, like diya light. */
function Sparks() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <>
      {SPARKS.map((s, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-amber-200 shadow-[0_0_8px_2px_rgba(252,211,77,0.55)]"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size }}
          animate={{ y: [0, -40, 0], opacity: [0, 0.85, 0] }}
          transition={{ duration: s.duration, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </>
  );
}

/** A Jain temple in outline: central shikhara with flag, two smaller spires, steps. */
export function TempleSilhouette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 220" className={className} fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden>
      {/* flag */}
      <path d="M160 6v30" />
      <path d="M160 8l22 6-22 7" fill="currentColor" fillOpacity="0.35" />
      {/* main shikhara */}
      <path d="M160 36c-6 10-10 18-12 26h24c-2-8-6-16-12-26z" />
      <path d="M140 92c2-12 4-22 8-30h24c4 8 6 18 8 30z" />
      <path d="M130 128c2-14 5-26 10-36h40c5 10 8 22 10 36z" />
      <circle cx="160" cy="31" r="4" />
      {/* side spires */}
      {[92, 228].map((x) => (
        <g key={x}>
          <path d={`M${x} 70c-5 8-8 16-10 24h20c-2-8-5-16-10-24z`} />
          <path d={`M${x - 16} 128c2-12 4-24 6-34h20c2 10 4 22 6 34z`} />
          <circle cx={x} cy="66" r="3" />
        </g>
      ))}
      {/* mandapa */}
      <path d="M58 128h204v10H58z" />
      <path d="M66 138h188v52H66z" />
      {[84, 112, 140, 180, 208, 236].map((x) => (
        <path key={x} d={`M${x} 142v44`} />
      ))}
      <path d="M150 190v-30c0-8 4-12 10-12s10 4 10 12v30" />
      {/* steps */}
      <path d="M50 190h220v8H50zM40 198h240v8H40zM30 206h260v8H30z" />
    </svg>
  );
}

/** Counts up to a number the first time it is seen. `format` turns the running value into text. */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IN') }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (!inView || reduce) {
      setShown(value);
      return;
    }
    const controls = animate(0, value, { duration: 1.4, ease: EASE, onUpdate: setShown });
    return () => controls.stop();
  }, [inView, value, reduce]);
  return <span ref={ref}>{format(shown)}</span>;
}

/** A gold progress bar that fills when scrolled into view. */
export function GoldProgress({ value, className }: { value: number | null | undefined; className?: string }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const reduce = useReducedMotion();
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-gold/15', className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        className="relative h-full rounded-full bg-linear-to-r from-amber-400 via-amber-500 to-primary"
        initial={reduce ? false : { width: 0 }}
        whileInView={{ width: `${pct}%` }}
        viewport={{ once: true }}
        transition={{ duration: 1.4, ease: EASE, delay: 0.15 }}
        style={reduce ? { width: `${pct}%` } : undefined}
      >
        <span className="absolute inset-y-0 right-0 w-6 rounded-full bg-white/50 blur-[3px]" />
      </motion.div>
    </div>
  );
}

/** Buttons of the public site: solid gold-saffron, glass (on dark), or quiet outline. */
export function siteButton(kind: 'solid' | 'glass' | 'outline' = 'solid', className?: string) {
  return cn(
    'group/btn relative inline-flex h-11 items-center justify-center gap-2 overflow-hidden rounded-full px-5 text-sm font-semibold whitespace-nowrap transition duration-300 disabled:pointer-events-none disabled:opacity-60',
    kind === 'solid' && 'bg-linear-to-r from-amber-500 via-orange-600 to-primary text-white shadow-[0_10px_30px_-10px_rgba(194,80,10,0.7)] hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-12px_rgba(194,80,10,0.8)]',
    kind === 'glass' && 'border border-white/25 bg-white/10 text-white backdrop-blur-md hover:border-amber-300/60 hover:bg-white/15',
    kind === 'outline' && 'border border-gold/40 bg-surface text-fg hover:-translate-y-0.5 hover:border-gold hover:text-primary',
    className,
  );
}

/** The shine that sweeps across a solid button on hover. */
export const ButtonShine = () => (
  <span className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover/btn:translate-x-[300%]" aria-hidden />
);

export function SiteButton({
  kind = 'solid', icon: Icon, loading, className, children, type, disabled, ...rest
}: { kind?: 'solid' | 'glass' | 'outline'; icon?: LucideIcon; loading?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type ?? 'button'} disabled={disabled || loading} className={siteButton(kind, className)} {...rest}>
      {kind === 'solid' && <ButtonShine />}
      {loading ? <LoaderCircle className="size-4 animate-spin" /> : Icon ? <Icon className="size-4" /> : null}
      {children}
    </button>
  );
}
