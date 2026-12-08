import { LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

const VARIANTS = {
  primary: 'bg-primary text-primary-fg shadow-sm hover:bg-primary-hover active:translate-y-px',
  secondary: 'border border-line bg-surface text-fg hover:border-line-strong hover:bg-surface-2',
  ghost: 'text-fg-muted hover:bg-surface-2 hover:text-fg',
  success: 'border border-success/25 bg-success-soft text-success hover:border-success/50',
  danger: 'border border-danger/25 bg-danger-soft text-danger hover:border-danger/50',
  dangerSolid: 'bg-danger text-surface shadow-sm hover:opacity-90',
  link: 'h-auto! p-0! text-primary underline-offset-4 hover:underline',
} as const;

const SIZES = {
  xs: 'h-7 gap-1 rounded-lg px-2.5 text-xs',
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-[13px]',
  md: 'h-10 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-5 text-[15px]',
  icon: 'h-9 w-9 rounded-lg',
  iconSm: 'h-8 w-8 rounded-lg',
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  icon?: LucideIcon;
  loading?: boolean;
  children?: ReactNode;
}

export function Button({ variant = 'secondary', size = 'md', icon: Icon, loading, className, children, disabled, type, ...rest }: ButtonProps) {
  const small = size === 'xs' || size === 'sm' || size === 'iconSm';
  return (
    <button
      type={type ?? 'button'}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-all select-none disabled:pointer-events-none disabled:opacity-55',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <LoaderCircle className={cn('animate-spin', small ? 'size-3.5' : 'size-4')} /> : Icon ? <Icon className={cn(small ? 'size-3.5' : 'size-4')} /> : null}
      {children}
    </button>
  );
}
