import { NextResponse } from 'next/server'
import { apiError, handleUnexpected } from '@/lib/utils/api'
import { requireAuth } from '@/lib/security/authGuard'
import { contractTypeSchema, listQuerySchema, validateFileUpload } from '@/lib/security/inputValidator'
import { logServerError } from '@/lib/security/logger'
import { enforceRateLimit } from '@/lib/security/rateLimiter'
import { MAX_CONTRACT_TOKENS, MIN_WORDS, validatePageCount } from '@/lib/security/tokenLimiter'
import { parsePdf } from '@/lib/pdf/parse'
import { estimateTokens } from '@/lib/pdf/tokens'
import { sanitiseFilename } from '@/lib/contracts/filename'
import { listContracts } from '@/lib/contracts/list'
import type { UploadResponse } from '@/types/api'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function GET(request: Request) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response

    const query = listQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!query.success) {
      return apiError('VALIDATION_ERROR', query.error.issues[0]?.message ?? 'Invalid query.', 422)
    }
    return NextResponse.json(await listContracts(auth.supabase, query.data))
  } catch (error) {
    return handleUnexpected(error)
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const { supabase, user } = auth

    const limited = await enforceRateLimit(user.id, 'upload')
    if (limited) return limited

    let form: FormData
    try {
      form = await request.formData()
    } catch {
      return apiError('VALIDATION_ERROR', 'Upload a PDF file.', 422)
    }

    const type = contractTypeSchema.safeParse(form.get('contract_type'))
    if (!type.success) return apiError('VALIDATION_ERROR', 'Choose NDA or MSA.', 422)

    const file = form.get('file')
    if (!(file instanceof File)) return apiError('VALIDATION_ERROR', 'Upload a PDF file.', 422)

    // Extension block list and allow list, then MIME type, then size.
    const fileCheck = validateFileUpload({ name: file.name, type: file.type, size: file.size })
    if (!fileCheck.ok) return apiError(fileCheck.code, fileCheck.message, fileCheck.status)

    const buffer = Buffer.from(await file.arrayBuffer())
    if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return apiError('INVALID_FILE', 'That file is not a PDF.', 422)
    }

    let parsed: Awaited<ReturnType<typeof parsePdf>>
    try {
      parsed = await parsePdf(buffer)
    } catch {
      return apiError('INVALID_FILE', "We couldn't read this PDF. It may be corrupted or password-protected.", 422)
    }

    const pages = validatePageCount(parsed.pageCount)
    if (!pages.ok) return apiError(pages.code, pages.message, pages.status)
    if (parsed.wordCount < MIN_WORDS) return apiError('SCANNED_PDF', 'Scanned PDFs are not supported yet.', 422)
    const tokens = estimateTokens(parsed.text)
    if (tokens > MAX_CONTRACT_TOKENS) {
      return apiError('CONTRACT_TOO_LONG', 'This contract is too long for now. Contracts up to about 15,000 tokens are supported.', 422)
    }

    const name = sanitiseFilename(file.name)
    const { data: contract, error: insertError } = await supabase
      .from('contracts')
      .insert({
        user_id: user.id,
        name,
        contract_type: type.data,
        file_size_bytes: file.size,
        page_count: parsed.pageCount,
        contract_text: parsed.text,
        token_estimate: tokens,
        status: 'uploaded',
      })
      .select('id, name, contract_type, page_count, status')
      .single()

    if (insertError || !contract) throw new Error('Could not save contract')

    // Storage is non-blocking: if it fails only the PDF viewer is hidden; the text fallback still works.
    // The bucket is private; the file is only ever served through 1-hour signed URLs.
    let hasFile = false
    try {
      const path = `${user.id}/${contract.id}/${name}`
      const { error: storageError } = await supabase.storage
        .from('contracts')
        .upload(path, buffer, { contentType: 'application/pdf', upsert: false })
      if (storageError) throw storageError
      const { error: updateError } = await supabase.from('contracts').update({ file_path: path }).eq('id', contract.id)
      if (updateError) throw updateError
      hasFile = true
    } catch (storageFailure) {
      logServerError('upload', storageFailure, 'storage failed')
    }

    const response: UploadResponse = { ...contract, has_file: hasFile }
    return NextResponse.json(response, { status: 201 })
  } catch (error) {
    return handleUnexpected(error)
  }
}
