'use client'

import { useEffect, useState, type RefObject } from 'react'

export type PageTarget = { page: number; nonce: number }

/**
 * Scrolls the element marked data-page="N" into view whenever the target changes
 * and returns the page that should currently show the highlight ring.
 */
export function useTargetPage(containerRef: RefObject<HTMLElement>, target: PageTarget | null) {
  const [highlighted, setHighlighted] = useState<number | null>(null)

  useEffect(() => {
    if (!target) return
    const element = containerRef.current?.querySelector(`[data-page="${target.page}"]`)
    element?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setHighlighted(target.page)
    const timer = setTimeout(() => setHighlighted(null), 2000)
    return () => clearTimeout(timer)
  }, [target, containerRef])

  return highlighted
}
