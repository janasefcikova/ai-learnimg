/** Strips path separators and unsafe characters; always returns a name ending in .pdf. */
export function sanitiseFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'contract.pdf'
  const cleaned = base
    .replace(/[^A-Za-z0-9._ -]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const withoutExt = cleaned.replace(/\.pdf$/i, '').replace(/^\.+/, '')
  const stem = (withoutExt || 'contract').slice(0, 96)
  return `${stem}.pdf`
}
