import type { KeyTerm } from '@/types/api'

const HEADER = ['term_name', 'value', 'page_number', 'confidence_score', 'source_sentence', 'edited']

/** Prefixes cells that a spreadsheet would interpret as a formula (CSV injection). */
function neutralise(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

function escapeCell(value: string): string {
  const safe = neutralise(value)
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function termsToCsv(terms: KeyTerm[]): string {
  const rows = terms.map((term) =>
    [
      term.term_name,
      term.value,
      term.page_number === null ? '' : String(term.page_number),
      String(term.confidence_score),
      term.source_sentence ?? '',
      term.is_edited ? 'yes' : 'no',
    ]
      .map(escapeCell)
      .join(',')
  )
  return [HEADER.join(','), ...rows].join('\r\n')
}
