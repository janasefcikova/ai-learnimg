import 'server-only'
import pdf from 'pdf-parse/lib/pdf-parse.js'
import { countWords } from '@/lib/pdf/tokens'

type TextItem = { str: string; transform: number[] }
type PageData = {
  pageNumber: number
  getTextContent: (options: { normalizeWhitespace: boolean; disableCombineTextItems: boolean }) => Promise<{
    items: TextItem[]
  }>
}

async function renderPage(pageData: PageData): Promise<string> {
  const content = await pageData.getTextContent({ normalizeWhitespace: true, disableCombineTextItems: false })
  let lastY: number | undefined
  let text = ''
  for (const item of content.items) {
    const y = item.transform[5]
    text += lastY === undefined || lastY === y ? item.str : `\n${item.str}`
    lastY = y
  }
  return `[PAGE ${pageData.pageNumber}]\n${text}`
}

export type ParsedPdf = { text: string; pageCount: number; wordCount: number }

/** Extracts text once at upload, with [PAGE N] markers; throws when the PDF cannot be read. */
export async function parsePdf(buffer: Buffer): Promise<ParsedPdf> {
  const result = await pdf(buffer, {
    pagerender: renderPage as unknown as (pageData: unknown) => Promise<string>,
  })
  const text = result.text
    .replace(/\u0000/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return { text, pageCount: result.numpages, wordCount: countWords(text) }
}
