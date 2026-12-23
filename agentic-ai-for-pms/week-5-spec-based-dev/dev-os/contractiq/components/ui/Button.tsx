import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils/cn'
import { Spinner } from '@/components/ui/Spinner'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md'

const VARIANTS: Record<Variant, string> = {
  primary:
    'border border-transparent bg-brand text-content-inverse hover:bg-brand-hover active:bg-brand-active',
  secondary: 'border border-line bg-surface-card text-content-primary hover:bg-surface-subtle',
  ghost: 'border border-transparent bg-transparent text-content-primary hover:bg-surface-subtle',
  danger: 'border border-transparent bg-danger text-content-inverse hover:bg-danger-hover',
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 gap-1 px-3 text-body-sm font-medium',
  md: 'h-10 gap-2 px-4 text-body-lg',
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, disabled, className, children, type = 'button', ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-button transition-colors duration-fast',
        'disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-subtle disabled:text-content-disabled',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...rest}
    >
      {loading ? <Spinner className="h-4 w-4" /> : null}
      {children}
    </button>
  )
})
