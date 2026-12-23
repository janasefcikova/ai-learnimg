import 'server-only'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { KeyTerm } from '@/types/api'

const PAGE = { width: 595, height: 842 }
const MARGIN = 48
const DISCLAIMER = 'This is an AI-assisted review tool, not legal advice. Always verify critical terms with a qualified lawyer.'

/** Standard PDF fonts only encode Latin-1; replace anything else. */
function toLatin1(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?')
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toLatin1(text).split(' ')
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
}

export async function termsToPdf(input: { contractName: string; contractType: string; terms: KeyTerm[] }): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(0.03, 0.04, 0.05)
  const muted = rgb(0.29, 0.3, 0.31)

  let page: PDFPage = doc.addPage([PAGE.width, PAGE.height])
  let y = PAGE.height - MARGIN

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN) {
      page = doc.addPage([PAGE.width, PAGE.height])
      y = PAGE.height - MARGIN
    }
  }

  const write = (text: string, font: PDFFont, size: number, color = ink, indent = 0) => {
    for (const line of wrap(text, font, size, PAGE.width - MARGIN * 2 - indent)) {
      ensureSpace(size + 4)
      page.drawText(line, { x: MARGIN + indent, y: y - size, size, font, color })
      y -= size + 4
    }
  }

  write('ContractIQ key terms', bold, 18)
  write(`${input.contractName} (${input.contractType})`, regular, 11, muted)
  write(`Exported ${new Date().toISOString().slice(0, 10)}`, regular, 9, muted)
  y -= 8
  write(DISCLAIMER, regular, 9, muted)
  y -= 12

  for (const term of input.terms) {
    ensureSpace(48)
    write(term.term_name, bold, 11)
    write(term.value, regular, 10, ink, 8)
    const meta = [
      term.page_number === null ? 'Page n/a' : `Page ${term.page_number}`,
      `Confidence ${term.confidence_score}%`,
      term.is_edited ? 'Edited' : null,
    ]
      .filter(Boolean)
      .join(' · ')
    write(meta, regular, 9, muted, 8)
    y -= 8
  }

  return doc.save()
}
