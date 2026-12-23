export type PageText = { page: number; text: string }

/** Splits stored contract text on its [PAGE N] markers. */
export function splitPages(text: string): PageText[] {
  const parts = text.split(/^\[PAGE (\d+)\]\s*$/m)
  const pages: PageText[] = []
  for (let i = 1; i < parts.length; i += 2) {
    pages.push({ page: Number(parts[i]), text: (parts[i + 1] ?? '').trim() })
  }
  return pages
}

export function getPageCount(text: string): number {
  return splitPages(text).length
}
