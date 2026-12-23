'use client'

import { useCallback, useRef, useState } from 'react'
import { errorMessage, fetchJson, jsonInit } from '@/lib/utils/fetch-json'
import type { ChatMessage } from '@/types/api'

type ChatResponse = { user_message: ChatMessage; assistant_message: ChatMessage }

export function useChat(contractId: string, initialMessages: ChatMessage[]) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lastText = useRef('')

  const send = useCallback(
    async (text: string): Promise<boolean> => {
      const trimmed = text.trim()
      if (!trimmed || pending) return false
      lastText.current = trimmed
      setError(null)
      setPending(true)

      const tempId = `pending-${Date.now()}`
      setMessages((current) => [
        ...current,
        { id: tempId, role: 'user', content: trimmed, page_citation: null, created_at: new Date().toISOString() },
      ])

      try {
        const response = await fetchJson<ChatResponse>(`/api/contracts/${contractId}/chat`, jsonInit('POST', { message: trimmed }))
        setMessages((current) => [...current.filter((message) => message.id !== tempId), response.user_message, response.assistant_message])
        return true
      } catch (caught) {
        setMessages((current) => current.filter((message) => message.id !== tempId))
        setError(errorMessage(caught))
        return false
      } finally {
        setPending(false)
      }
    },
    [contractId, pending]
  )

  const retry = useCallback(() => send(lastText.current), [send])

  return { messages, pending, error, send, retry }
}
