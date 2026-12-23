import type { ChatRole, ContractRow, ContractStatus, ContractType, KeyTermRow, Rating } from '@/types/database'

export type { ApiError } from '@/types/index'

export type KeyTerm = Omit<KeyTermRow, 'user_id'>

export type ContractMeta = Pick<
  ContractRow,
  | 'id'
  | 'name'
  | 'contract_type'
  | 'file_size_bytes'
  | 'page_count'
  | 'status'
  | 'error_message'
  | 'processed_at'
  | 'created_at'
  | 'updated_at'
>

export type ContractSummary = {
  id: string
  name: string
  contract_type: ContractType
  status: ContractStatus
  page_count: number
  created_at: string
  updated_at: string
}

export type ContractStats = { total: number; nda: number; msa: number }

export type ChatMessage = {
  id: string
  role: ChatRole
  content: string
  page_citation: number | null
  created_at: string
}

export type FeedbackState = { rating: Rating; comment: string | null }

export type ContractDetail = {
  contract: ContractMeta
  terms: KeyTerm[]
  customTerms: string[]
  signedUrl: string | null
  contractText: string | null
  feedback: FeedbackState | null
  messages: ChatMessage[]
}

export type UploadResponse = {
  id: string
  name: string
  contract_type: ContractType
  page_count: number
  status: ContractStatus
  has_file: boolean
}
