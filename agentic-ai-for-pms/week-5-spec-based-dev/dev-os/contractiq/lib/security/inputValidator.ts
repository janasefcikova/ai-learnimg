import { validateFileSize, type LimitCheck } from '@/lib/security/tokenLimiter'

// Every Zod schema used by the API lives in lib/utils/validation.ts and is re-exported here.
export * from '@/lib/utils/validation'

export const BLOCKED_EXTENSIONS = ['exe', 'js', 'mjs', 'cjs', 'php', 'zip', 'sh', 'bat', 'cmd', 'py', 'rb', 'ps1'] as const

// .docx is allowed by the security baseline, but the app can only extract text from PDFs.
export const ALLOWED_EXTENSIONS = ['pdf'] as const

const MIME_BY_EXTENSION: Record<(typeof ALLOWED_EXTENSIONS)[number], string> = {
  pdf: 'application/pdf',
}

export type FileInfo = { name: string; type: string; size: number }
export type FileValidation = ({ ok: true; extension: string } | Extract<LimitCheck, { ok: false }>)

const fail = (code: string, message: string, status = 422): FileValidation => ({ ok: false, code, message, status })

/** Validates in order: extension block list, extension allow list, MIME type, size. */
export function validateFileUpload(file: FileInfo): FileValidation {
  const segments = file.name.toLowerCase().split('.').slice(1)
  const extension = segments[segments.length - 1] ?? ''

  // Any blocked segment rejects the file, which also catches double extensions like "report.exe.pdf".
  if (segments.some((segment) => (BLOCKED_EXTENSIONS as readonly string[]).includes(segment))) {
    return fail('INVALID_FILE', 'That file type is not allowed.')
  }
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) {
    return fail('INVALID_FILE', 'Upload a PDF file.')
  }
  if (file.type !== MIME_BY_EXTENSION[extension as (typeof ALLOWED_EXTENSIONS)[number]]) {
    return fail('INVALID_FILE', 'That file is not a PDF.')
  }

  const size = validateFileSize(file.size)
  if (!size.ok) return size
  return { ok: true, extension }
}
