import { z } from 'zod'
import { MAX_MESSAGE_CHARS } from '@/lib/security/tokenLimiter'

export const uuidSchema = z.string().uuid()

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
})

export const contractTypeSchema = z.enum(['NDA', 'MSA'], {
  errorMap: () => ({ message: 'Choose NDA or MSA.' }),
})

export const processBodySchema = z.object({
  custom_terms: z.array(z.string().max(200)).max(5, 'You can add up to 5 custom terms.').default([]),
})

export const termPatchSchema = z.object({
  value: z.string().trim().min(1, 'Value cannot be empty.').max(2000, 'Value must be 2000 characters or fewer.'),
})

export const chatBodySchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Enter a question.')
    .max(MAX_MESSAGE_CHARS, `Questions are limited to ${MAX_MESSAGE_CHARS} characters.`),
})

export const feedbackSchema = z.object({
  contract_id: uuidSchema,
  rating: z.enum(['up', 'down']),
  comment: z.string().trim().max(1000, 'Comments are limited to 1000 characters.').optional(),
})

export const SORT_COLUMNS = ['created_at', 'name', 'contract_type', 'status'] as const

export const listQuerySchema = z.object({
  sort: z.enum(SORT_COLUMNS).default('created_at'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
})

export const exportQuerySchema = z.object({
  format: z.enum(['csv', 'pdf'], { errorMap: () => ({ message: 'Format must be csv or pdf.' }) }),
})

export const includeQuerySchema = z.object({
  include: z.enum(['text']).optional(),
})
