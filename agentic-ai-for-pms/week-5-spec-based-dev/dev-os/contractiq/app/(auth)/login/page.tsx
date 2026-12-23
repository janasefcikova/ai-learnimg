import { AuthForm } from '@/components/shared/AuthForm'

const CALLBACK_ERROR = 'That link is invalid or expired. Please sign in or request a new email.'

export default function LoginPage({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  return (
    <AuthForm
      mode="login"
      next={searchParams.next}
      initialError={searchParams.error === 'callback' ? CALLBACK_ERROR : null}
    />
  )
}
