import { cn } from '@/lib/utils/cn'
import type { ChatMessage } from '@/types/api'

function renderContent(content: string, onCitationClick: (page: number) => void) {
  return content.split(/(\[Page \d+\])/gi).map((part, index) => {
    const match = part.match(/^\[Page (\d+)\]$/i)
    if (!match) return <span key={index}>{part}</span>
    const page = Number(match[1])
    return (
      <button
        key={index}
        type="button"
        onClick={() => onCitationClick(page)}
        className="mx-0.5 rounded-badge border border-primary-200 bg-brand-subtle px-1.5 text-body-sm font-medium text-primary-700 transition-colors duration-fast hover:bg-primary-100"
      >
        Page {page}
      </button>
    )
  })
}

export function MessageBubble({
  message,
  onCitationClick,
}: {
  message: ChatMessage
  onCitationClick: (page: number) => void
}) {
  const isUser = message.role === 'user'
  return (
    <div className={cn('flex', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] whitespace-pre-wrap break-words rounded-card px-4 py-3 text-body-lg font-normal',
          isUser ? 'bg-brand text-content-inverse' : 'bg-surface-subtle text-content-primary'
        )}
      >
        <span className="sr-only">{isUser ? 'You: ' : 'ContractIQ: '}</span>
        {isUser ? message.content : renderContent(message.content, onCitationClick)}
      </div>
    </div>
  )
}

export function TypingIndicator() {
  return (
    <div className="flex justify-start" role="status">
      <div className="flex items-center gap-1 rounded-card bg-surface-subtle px-4 py-3">
        <span className="sr-only">ContractIQ is reading the contract…</span>
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            aria-hidden="true"
            style={{ animationDelay: `${dot * 150}ms` }}
            className="h-2 w-2 animate-pulse rounded-full bg-grey-300 motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  )
}
