import Link from 'next/link'
import { FileText } from 'lucide-react'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-surface-page px-4 py-12">
      <Link href="/" className="flex items-center gap-2 text-content-primary">
        <span className="flex h-10 w-10 items-center justify-center rounded-button bg-brand text-content-inverse">
          <FileText aria-hidden="true" className="h-5 w-5" />
        </span>
        <span className="text-h5">ContractIQ</span>
      </Link>
      <div className="w-full max-w-md rounded-card border border-line bg-surface-card p-8">{children}</div>
    </div>
  )
}
