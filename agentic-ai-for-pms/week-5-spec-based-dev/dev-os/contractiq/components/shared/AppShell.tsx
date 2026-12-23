import Link from 'next/link'
import { FileText } from 'lucide-react'
import { UserMenu } from '@/components/shared/UserMenu'

export function AppShell({ email, children }: { email: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface-page">
      <header className="sticky top-0 z-30 border-b border-line bg-surface-card">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2 rounded-button text-content-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-button bg-brand text-content-inverse">
                <FileText aria-hidden="true" className="h-4 w-4" />
              </span>
              <span className="text-body-lg font-semibold">ContractIQ</span>
            </Link>
            <nav aria-label="Main" className="flex items-center gap-1">
              <Link
                href="/dashboard"
                className="rounded-button px-3 py-2 text-body-sm font-medium text-content-secondary transition-colors duration-fast hover:bg-surface-subtle hover:text-content-primary"
              >
                Dashboard
              </Link>
              <Link
                href="/dashboard/upload"
                className="rounded-button px-3 py-2 text-body-sm font-medium text-content-secondary transition-colors duration-fast hover:bg-surface-subtle hover:text-content-primary"
              >
                Review a contract
              </Link>
            </nav>
          </div>
          <UserMenu email={email} />
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line bg-surface-card">
        <div className="mx-auto flex h-10 w-full max-w-[1600px] items-center justify-between gap-4 px-4 text-body-sm font-normal text-content-secondary sm:px-6">
          <span>Powered by OpenAI GPT-4o</span>
          <span className="hidden sm:inline">AI-assisted review, not legal advice.</span>
        </div>
      </footer>
    </div>
  )
}
