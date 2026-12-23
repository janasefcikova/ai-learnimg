import { Scale } from 'lucide-react'

export function Disclaimer() {
  return (
    <p className="flex items-start gap-2 border-t border-line bg-surface-subtle px-4 py-2 text-body-sm font-normal text-content-secondary">
      <Scale aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      This is an AI-assisted review tool, not legal advice. Always verify critical terms with a qualified lawyer.
    </p>
  )
}
