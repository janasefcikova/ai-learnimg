import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils/cn'

const FIELD =
  'w-full rounded-input border border-line bg-surface-card px-3 text-body-lg text-content-primary placeholder:text-content-disabled hover:border-line-strong disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-content-disabled aria-[invalid=true]:border-danger transition-colors duration-fast'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref
) {
  return <input ref={ref} className={cn(FIELD, 'h-10', className)} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref
) {
  return <textarea ref={ref} className={cn(FIELD, 'min-h-[5rem] resize-y py-2', className)} {...rest} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref
) {
  return (
    <select ref={ref} className={cn(FIELD, 'h-10', className)} {...rest}>
      {children}
    </select>
  )
})

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  error?: string | null
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-body-lg text-content-primary">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-body-sm text-content-secondary">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-body-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  )
}
