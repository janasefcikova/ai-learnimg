import Link from 'next/link'
import { FileSearch, MessageSquareText, ShieldAlert, FileText } from 'lucide-react'

const FEATURES = [
  {
    icon: FileSearch,
    title: 'Key terms with page references',
    text: 'Upload an NDA or MSA and get the clauses that matter, each with its page and the sentence it came from.',
  },
  {
    icon: ShieldAlert,
    title: 'Confidence you can check',
    text: 'Every term shows a confidence score. Low-confidence terms are flagged so you know what to verify.',
  },
  {
    icon: MessageSquareText,
    title: 'Ask your contract',
    text: 'Chat in plain English. Answers come only from your document and cite the page.',
  },
]

export default function Home() {
  return (
    <div className="min-h-screen bg-surface-page">
      <header className="border-b border-line bg-surface-card">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <span className="flex items-center gap-2 text-content-primary">
            <span className="flex h-8 w-8 items-center justify-center rounded-button bg-brand text-content-inverse">
              <FileText aria-hidden="true" className="h-4 w-4" />
            </span>
            <span className="text-body-lg font-semibold">ContractIQ</span>
          </span>
          <nav aria-label="Account" className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-button px-4 py-2 text-body-lg text-content-primary transition-colors duration-fast hover:bg-surface-subtle"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-button bg-brand px-4 py-2 text-body-lg text-content-inverse transition-colors duration-fast hover:bg-brand-hover"
            >
              Get Started Free
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-16 sm:px-6">
        <section className="flex max-w-3xl flex-col gap-4">
          <h1 className="text-h2 text-content-primary">Understand any NDA or MSA in minutes, not hours.</h1>
          <p className="text-body-lg font-normal text-content-secondary">
            ContractIQ extracts the key terms from your contract, shows you exactly where each one lives and how sure the AI is, and lets
            you ask follow-up questions in plain English.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="rounded-button bg-brand px-6 py-3 text-body-lg text-content-inverse transition-colors duration-fast hover:bg-brand-hover"
            >
              Get Started Free
            </Link>
            <Link
              href="/login"
              className="rounded-button border border-line bg-surface-card px-6 py-3 text-body-lg text-content-primary transition-colors duration-fast hover:bg-surface-subtle"
            >
              Sign In
            </Link>
          </div>
        </section>

        <section aria-label="Features" className="grid gap-6 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex flex-col gap-2 border-t border-line pt-4">
              <Icon aria-hidden="true" className="h-6 w-6 text-brand" />
              <h2 className="text-body-lg font-semibold text-content-primary">{title}</h2>
              <p className="text-body-lg font-normal text-content-secondary">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-line bg-surface-card">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-4 text-body-sm font-normal text-content-secondary sm:px-6">
          <p>This is an AI-assisted review tool, not legal advice. Always verify critical terms with a qualified lawyer.</p>
          <p>Powered by OpenAI GPT-4o</p>
        </div>
      </footer>
    </div>
  )
}
