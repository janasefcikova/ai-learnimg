import Link from 'next/link'
import { redirect } from 'next/navigation'
import { FilePlus2, FileText } from 'lucide-react'
import { ContractTable } from '@/components/shared/ContractTable'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { StatCards } from '@/components/shared/StatCards'
import { listContracts, type ContractList } from '@/lib/contracts/list'
import { createClient } from '@/lib/supabase/server'
import { listQuerySchema } from '@/lib/utils/validation'

export const metadata = { title: 'Dashboard · ContractIQ' }

const linkButton =
  'inline-flex h-10 items-center gap-2 rounded-button bg-brand px-4 text-body-lg text-content-inverse transition-colors duration-fast hover:bg-brand-hover'

export default async function DashboardPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const parsed = listQuerySchema.safeParse(searchParams)
  const params = parsed.success ? parsed.data : listQuerySchema.parse({})

  let list: ContractList
  try {
    list = await listContracts(createClient(), params)
  } catch {
    return (
      <ErrorState
        message="We couldn't load your contracts. Please try again."
        action={
          <Link href="/dashboard" className={linkButton}>
            Try again
          </Link>
        }
      />
    )
  }

  if (params.page > list.totalPages) {
    redirect(`/dashboard?sort=${params.sort}&order=${params.order}&page=${list.totalPages}`)
  }

  const pageHref = (page: number) => `/dashboard?sort=${params.sort}&order=${params.order}&page=${page}`

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h4 text-content-primary">Your contracts</h1>
          <p className="mt-1 text-body-lg font-normal text-content-secondary">Every NDA and MSA you have reviewed, in one place.</p>
        </div>
        <Link href="/dashboard/upload" className={linkButton}>
          <FilePlus2 aria-hidden="true" className="h-4 w-4" />
          Review a Contract
        </Link>
      </div>

      {list.stats.total === 0 ? (
        <div className="rounded-card border border-line bg-surface-card">
          <EmptyState
            icon={FileText}
            title="No contracts reviewed yet"
            description="Upload your first contract to begin."
            action={
              <Link href="/dashboard/upload" className={linkButton}>
                Review a Contract
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <StatCards stats={list.stats} />
          <ContractTable contracts={list.contracts} sort={params.sort} order={params.order} />
          {list.totalPages > 1 ? (
            <nav aria-label="Pagination" className="flex items-center justify-between text-body-sm font-medium">
              {list.page > 1 ? (
                <Link href={pageHref(list.page - 1)} className="text-brand hover:text-brand-hover">
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="font-normal text-content-secondary">
                Page {list.page} of {list.totalPages}
              </span>
              {list.page < list.totalPages ? (
                <Link href={pageHref(list.page + 1)} className="text-brand hover:text-brand-hover">
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </>
      )}
    </div>
  )
}
