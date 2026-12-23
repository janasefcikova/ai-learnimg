'use client'

import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useTargetPage, type PageTarget } from '@/lib/hooks/useTargetPage'
import { cn } from '@/lib/utils/cn'

const MIN_SCALE = 0.5
const MAX_SCALE = 2
const SCALE_STEP = 0.25
// US Letter in PDF points; used only to reserve space before a page has rendered.
const PLACEHOLDER = { width: 612, height: 792 }

function PdfPage({
  doc,
  pageNumber,
  scale,
  highlighted,
}: {
  doc: PDFDocumentProxy
  pageNumber: number
  scale: number
  highlighted: boolean
}) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = wrapperRef.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true)
      },
      { rootMargin: '400px' }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    let cancelled = false
    let task: RenderTask | null = null

    async function render() {
      const page = await doc.getPage(pageNumber)
      const canvas = canvasRef.current
      if (cancelled || !canvas) return
      const viewport = page.getViewport({ scale })
      const ratio = window.devicePixelRatio || 1
      canvas.width = Math.floor(viewport.width * ratio)
      canvas.height = Math.floor(viewport.height * ratio)
      canvas.style.width = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`
      const context = canvas.getContext('2d')
      if (!context) return
      task = page.render({
        canvasContext: context,
        viewport,
        transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
      })
      try {
        await task.promise
      } catch {
        // A cancelled render (zoom change or unmount) rejects; nothing to do.
      }
    }

    void render()
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [visible, doc, pageNumber, scale])

  return (
    <div
      ref={wrapperRef}
      data-page={pageNumber}
      aria-label={`Page ${pageNumber}`}
      style={{ minWidth: PLACEHOLDER.width * scale, minHeight: PLACEHOLDER.height * scale }}
      className={cn(
        'mx-auto w-fit border border-line bg-surface-card shadow-sm transition-shadow duration-fast',
        highlighted ? 'ring-2 ring-brand' : null
      )}
    >
      <canvas ref={canvasRef} />
    </div>
  )
}

export function PdfViewer({ url, target, onError }: { url: string; target: PageTarget | null; onError: () => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [scale, setScale] = useState(1)
  const containerRef = useRef<HTMLDivElement>(null)
  const highlighted = useTargetPage(containerRef, target)

  useEffect(() => {
    let cancelled = false
    let loaded: PDFDocumentProxy | null = null

    async function load() {
      try {
        const pdfjs = await import('pdfjs-dist')
        // Served from public/ (copied on install by scripts/copy-pdf-worker.mjs).
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
        const opened = await pdfjs.getDocument(url).promise
        if (cancelled) {
          void opened.destroy()
          return
        }
        loaded = opened
        setDoc(opened)
      } catch {
        if (!cancelled) onError()
      }
    }

    void load()
    return () => {
      cancelled = true
      void loaded?.destroy()
    }
  }, [url, onError])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="toolbar" aria-label="PDF zoom" className="flex items-center gap-1 border-b border-line bg-surface-card px-3 py-2">
        <Button
          variant="ghost"
          size="sm"
          aria-label="Zoom out"
          onClick={() => setScale((value) => Math.max(MIN_SCALE, value - SCALE_STEP))}
          disabled={scale <= MIN_SCALE}
        >
          <Minus aria-hidden="true" className="h-4 w-4" />
        </Button>
        <span className="w-12 text-center text-body-sm font-medium tabular-nums text-content-secondary">{Math.round(scale * 100)}%</span>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Zoom in"
          onClick={() => setScale((value) => Math.min(MAX_SCALE, value + SCALE_STEP))}
          disabled={scale >= MAX_SCALE}
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
      <div ref={containerRef} className="min-h-0 flex-1 overflow-auto bg-surface-subtle p-4">
        {doc ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: doc.numPages }, (_, index) => (
              <PdfPage key={index + 1} doc={doc} pageNumber={index + 1} scale={scale} highlighted={highlighted === index + 1} />
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 py-12 text-content-secondary">
            <Spinner label="Loading PDF" className="h-5 w-5" />
            <span className="text-body-sm">Loading PDF…</span>
          </div>
        )}
      </div>
      <p className="sr-only" role="status">
        {highlighted ? `Showing page ${highlighted}` : ''}
      </p>
    </div>
  )
}
