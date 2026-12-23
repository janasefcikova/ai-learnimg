import type { SupabaseClient } from '@supabase/supabase-js'
import type { ContractStats, ContractSummary } from '@/types/api'
import type { SORT_COLUMNS } from '@/lib/utils/validation'

export const PAGE_SIZE = 50

export type ListParams = {
  sort: (typeof SORT_COLUMNS)[number]
  order: 'asc' | 'desc'
  page: number
}

export type ContractList = {
  contracts: ContractSummary[]
  stats: ContractStats
  page: number
  pageSize: number
  totalPages: number
}

export async function listContracts(supabase: SupabaseClient, params: ListParams): Promise<ContractList> {
  const from = (params.page - 1) * PAGE_SIZE

  const [listResult, ndaResult, msaResult] = await Promise.all([
    supabase
      .from('contracts')
      .select('id, name, contract_type, status, page_count, created_at, updated_at', { count: 'exact' })
      .order(params.sort, { ascending: params.order === 'asc' })
      .range(from, from + PAGE_SIZE - 1),
    supabase.from('contracts').select('id', { count: 'exact', head: true }).eq('contract_type', 'NDA'),
    supabase.from('contracts').select('id', { count: 'exact', head: true }).eq('contract_type', 'MSA'),
  ])

  if (listResult.error) throw new Error('Could not load contracts')

  const total = listResult.count ?? 0
  return {
    contracts: (listResult.data ?? []) as ContractSummary[],
    stats: { total, nda: ndaResult.count ?? 0, msa: msaResult.count ?? 0 },
    page: params.page,
    pageSize: PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  }
}
