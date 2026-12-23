'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

type Tone = 'success' | 'error' | 'info'
type ToastItem = { id: number; message: string; tone: Tone }

const ToastContext = createContext<{ push: (message: string, tone?: Tone) => void }>({ push: () => undefined })

const TONES: Record<Tone, string> = {
  success: 'border-green-200 bg-success-subtle text-green-700',
  error: 'border-red-200 bg-danger-subtle text-red-700',
  info: 'border-primary-200 bg-brand-subtle text-primary-700',
}

const ICONS = { success: CheckCircle2, error: AlertTriangle, info: Info }

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const push = useCallback((message: string, tone: Tone = 'info') => {
    const id = Date.now() + Math.random()
    setItems((current) => [...current, { id, message, tone }])
    setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4000)
  }, [])

  const value = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
        {items.map((item) => {
          const Icon = ICONS[item.tone]
          return (
            <div
              key={item.id}
              role={item.tone === 'error' ? 'alert' : 'status'}
              className={cn(
                'pointer-events-auto flex items-center gap-2 rounded-card border px-4 py-3 text-body-sm font-medium shadow-md',
                TONES[item.tone]
              )}
            >
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {item.message}
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
