// Row types mirror docs/specs/supabase-schema.sql exactly.

export type ContractType = 'NDA' | 'MSA'
export type ContractStatus = 'uploaded' | 'processing' | 'completed' | 'error'
export type ChatRole = 'user' | 'assistant'
export type Rating = 'up' | 'down'
export type RateLimitAction = 'upload' | 'process' | 'chat'

export type ContractRow = {
  id: string
  user_id: string
  name: string
  contract_type: ContractType
  file_path: string | null
  file_size_bytes: number
  page_count: number
  contract_text: string
  token_estimate: number
  status: ContractStatus
  error_message: string | null
  processed_at: string | null
  last_accessed_at: string
  created_at: string
  updated_at: string
}

export type KeyTermRow = {
  id: string
  contract_id: string
  user_id: string
  term_name: string
  value: string
  page_number: number | null
  confidence_score: number
  source_sentence: string | null
  is_custom: boolean
  is_edited: boolean
  original_value: string | null
  created_at: string
  updated_at: string
}

export type CustomKeyTermRow = {
  id: string
  contract_id: string
  user_id: string
  term_name: string
  is_manual: boolean
  created_at: string
}

export type ChatSessionRow = {
  id: string
  contract_id: string
  user_id: string
  created_at: string
}

export type ChatMessageRow = {
  id: string
  session_id: string
  contract_id: string
  user_id: string
  role: ChatRole
  content: string
  page_citation: number | null
  created_at: string
}

export type UserFeedbackRow = {
  id: string
  user_id: string
  contract_id: string
  rating: Rating
  comment: string | null
  created_at: string
  updated_at: string
}
