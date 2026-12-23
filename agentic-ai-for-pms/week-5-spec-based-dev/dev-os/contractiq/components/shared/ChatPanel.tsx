'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowDown, MessageSquareText } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ChatInput } from '@/components/shared/ChatInput'
import { MessageBubble, TypingIndicator } from '@/components/shared/MessageBubble'
import { useChat } from '@/lib/hooks/useChat'
import type { ChatMessage } from '@/types/api'
import type { ContractStatus } from '@/types/database'

const SUGGESTIONS = [
  'Is there an auto-renewal clause?',
  'What happens if I breach this agreement?',
  'Who owns the IP?',
]

export function ChatPanel({
  contractId,
  status,
  initialMessages,
  onCitationClick,
}: {
  contractId: string
  status: ContractStatus
  initialMessages: ChatMessage[]
  onCitationClick: (page: number) => void
}) {
  const chat = useChat(contractId, initialMessages)
  const [draft, setDraft] = useState('')
  const [stickToBottom, setStickToBottom] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)
  const disabled = status !== 'completed'

  useEffect(() => {
    const list = listRef.current
    if (list && stickToBottom) list.scrollTop = list.scrollHeight
  }, [chat.messages, chat.pending, stickToBottom])

  async function submit(text: string) {
    setDraft('')
    setStickToBottom(true)
    const ok = await chat.send(text)
    if (!ok) setDraft(text)
  }

  const empty = chat.messages.length === 0 && !chat.pending

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1">
        <div
          ref={listRef}
          role="log"
          aria-live="polite"
          aria-label="Conversation"
          onScroll={(event) => {
            const element = event.currentTarget
            setStickToBottom(element.scrollHeight - element.scrollTop - element.clientHeight < 80)
          }}
          className="flex h-full flex-col gap-3 overflow-y-auto p-4"
        >
          {empty ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-card bg-brand-subtle text-brand">
                <MessageSquareText aria-hidden="true" className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-h5 text-content-primary">Ask your contract</h3>
                <p className="mt-1 text-body-sm font-normal text-content-secondary">
                  Answers come only from this document and cite the page.
                </p>
              </div>
              {!disabled ? (
                <div className="flex flex-col items-stretch gap-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <Button key={suggestion} variant="secondary" size="sm" onClick={() => void submit(suggestion)} disabled={chat.pending}>
                      {suggestion}
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="text-body-sm font-normal text-content-secondary">
                  Chat is available once your contract has been processed.
                </p>
              )}
            </div>
          ) : (
            chat.messages.map((message) => <MessageBubble key={message.id} message={message} onCitationClick={onCitationClick} />)
          )}
          {chat.pending ? <TypingIndicator /> : null}
          {chat.error ? (
            <div role="alert" className="flex flex-col gap-2 rounded-card border border-red-200 bg-danger-subtle p-3 text-red-700">
              <p className="flex items-start gap-2 text-body-sm font-medium">
                <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                {chat.error}
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="self-start"
                onClick={async () => {
                  setDraft('')
                  await chat.retry()
                }}
              >
                Retry
              </Button>
            </div>
          ) : null}
        </div>
        {!stickToBottom ? (
          <Button
            variant="secondary"
            size="sm"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-md"
            onClick={() => setStickToBottom(true)}
          >
            <ArrowDown aria-hidden="true" className="h-4 w-4" />
            Jump to latest
          </Button>
        ) : null}
      </div>
      <div className="border-t border-line bg-surface-card p-4">
        <ChatInput value={draft} onChange={setDraft} onSubmit={() => void submit(draft)} disabled={disabled} pending={chat.pending} />
      </div>
    </div>
  )
}
