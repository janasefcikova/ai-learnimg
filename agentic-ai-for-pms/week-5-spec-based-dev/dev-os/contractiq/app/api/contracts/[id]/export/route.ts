import { NextResponse } from 'next/server'
import { apiError, handleUnexpected, parseId } from '@/lib/utils/api'
import { requireAuth } from '@/lib/security/authGuard'
import { verifyContractOwnership } from '@/lib/security/chatSecurity'
import { exportQuerySchema } from '@/lib/utils/validation'
import { KEY_TERM_COLUMNS } from '@/lib/contracts/queries'
import { sanitiseFilename } from '@/lib/contracts/filename'
import { termsToCsv } from '@/lib/export/csv'
import { termsToPdf } from '@/lib/export/pdf'
import type { KeyTerm } from '@/types/api'

export const runtime = 'nodejs'

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const id = parseId(params.id)
    if (!id.ok) return id.response

    const query = exportQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!query.success) return apiError('VALIDATION_ERROR', query.error.issues[0]?.message ?? 'Invalid format.', 422)

    const contract = await verifyContractOwnership<{ id: string; name: string; contract_type: string }>(
      auth.supabase,
      id.id,
      auth.user.id,
      'id, name, contract_type'
    )
    if (!contract) return apiError('NOT_FOUND', 'Contract not found.', 404)

    const { data, error } = await auth.supabase
      .from('key_terms')
      .select(KEY_TERM_COLUMNS)
      .eq('contract_id', id.id)
      .order('is_custom', { ascending: true })
      .order('term_name', { ascending: true })
    if (error) throw new Error('Could not load key terms')
    const terms = (data ?? []) as KeyTerm[]
    if (terms.length === 0) return apiError('CONFLICT', 'There are no key terms to export yet.', 409)

    const stem = sanitiseFilename(contract.name as string).replace(/\.pdf$/i, '')
    const headers = { 'Cache-Control': 'no-store' }

    if (query.data.format === 'csv') {
      return new NextResponse(termsToCsv(terms), {
        headers: {
          ...headers,
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${stem}-key-terms.csv"`,
        },
      })
    }

    const bytes = await termsToPdf({
      contractName: contract.name as string,
      contractType: contract.contract_type as string,
      terms,
    })
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        ...headers,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${stem}-key-terms.pdf"`,
      },
    })
  } catch (error) {
    return handleUnexpected(error)
  }
}
