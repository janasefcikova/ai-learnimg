import { notFound, redirect } from 'next/navigation'
import { UploadFlow } from '@/components/shared/UploadFlow'
import { createClient } from '@/lib/supabase/server'
import { uuidSchema } from '@/lib/utils/validation'
import type { UploadResponse } from '@/types/api'

export const metadata = { title: 'Review a contract · ContractIQ' }

export default async function UploadPage({ searchParams }: { searchParams: { contract?: string } }) {
  let initial: UploadResponse | null = null

  if (searchParams.contract) {
    const id = uuidSchema.safeParse(searchParams.contract)
    if (!id.success) notFound()

    const supabase = createClient()
    const { data } = await supabase
      .from('contracts')
      .select('id, name, contract_type, page_count, status, file_path')
      .eq('id', id.data)
      .maybeSingle()
    if (!data) notFound()
    if (data.status !== 'uploaded') redirect(`/dashboard/contracts/${data.id}`)

    initial = {
      id: data.id,
      name: data.name,
      contract_type: data.contract_type,
      page_count: data.page_count,
      status: data.status,
      has_file: Boolean(data.file_path),
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-h4 text-content-primary">Review a contract</h1>
      <p className="mt-1 mb-6 text-body-lg font-normal text-content-secondary">
        Upload an NDA or MSA and ContractIQ will pull out the key terms.
      </p>
      <UploadFlow initialContract={initial} />
    </div>
  )
}
