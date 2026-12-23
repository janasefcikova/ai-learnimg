import { notFound } from 'next/navigation'
import { ResultsLayout } from '@/components/shared/ResultsLayout'
import { getContractWithTerms } from '@/lib/contracts/queries'
import { createClient } from '@/lib/supabase/server'
import { uuidSchema } from '@/lib/utils/validation'

export const metadata = { title: 'Contract review · ContractIQ' }

export default async function ContractPage({ params }: { params: { id: string } }) {
  const id = uuidSchema.safeParse(params.id)
  if (!id.success) notFound()

  const detail = await getContractWithTerms(createClient(), id.data)
  if (!detail) notFound()

  return <ResultsLayout detail={detail} />
}
