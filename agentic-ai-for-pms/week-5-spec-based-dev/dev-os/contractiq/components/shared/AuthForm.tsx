'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { CheckEmailNotice } from '@/components/shared/CheckEmailNotice'
import { createClient } from '@/lib/supabase/client'
import { errorMessage, fetchJson, jsonInit } from '@/lib/utils/fetch-json'
import { safeNext } from '@/lib/utils/format'

type Mode = 'login' | 'signup'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function AuthForm({ mode, next, initialError }: { mode: Mode; next?: string; initialError?: string | null }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(initialError ?? null)
  const [confirmEmail, setConfirmEmail] = useState(false)

  const isSignup = mode === 'signup'

  function validate(): string | null {
    if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address.'
    if (password.length < 8) return 'Password must be at least 8 characters.'
    if (isSignup && password !== confirm) return 'Passwords do not match.'
    return null
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    setSubmitting(true)

    try {
      if (isSignup) {
        const supabase = createClient()
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        })
        if (signUpError) {
          setError(
            signUpError.code === 'weak_password'
              ? signUpError.message
              : "We couldn't create your account. Check your details and try again."
          )
          return
        }
        if (data.session) {
          router.replace('/dashboard')
          router.refresh()
        } else {
          setConfirmEmail(true)
        }
        return
      }

      await fetchJson('/api/auth/login', jsonInit('POST', { email: email.trim(), password }), { redirectOn401: false })
      router.replace(safeNext(next))
      router.refresh()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  if (confirmEmail) return <CheckEmailNotice email={email.trim()} />

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-h5 text-content-primary">{isSignup ? 'Create your account' : 'Log in'}</h1>
        <p className="text-body-sm text-content-secondary">
          {isSignup ? 'Review NDAs and MSAs in minutes.' : 'Welcome back to ContractIQ.'}
        </p>
      </div>

      {error ? (
        <p role="alert" className="rounded-button border border-red-200 bg-danger-subtle px-3 py-2 text-body-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={submitting}
          required
        />
      </Field>
      <Field label="Password" htmlFor="password" hint={isSignup ? 'At least 8 characters.' : undefined}>
        <Input
          id="password"
          type="password"
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={submitting}
          required
        />
      </Field>
      {isSignup ? (
        <Field label="Confirm password" htmlFor="confirm">
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            disabled={submitting}
            required
          />
        </Field>
      ) : null}

      <Button type="submit" loading={submitting}>
        {isSignup ? 'Create account' : 'Log in'}
      </Button>

      <p className="text-center text-body-sm text-content-secondary">
        {isSignup ? 'Already have an account? ' : 'New to ContractIQ? '}
        <Link href={isSignup ? '/login' : '/signup'} className="font-medium text-brand hover:text-brand-hover">
          {isSignup ? 'Log in' : 'Create an account'}
        </Link>
      </p>
    </form>
  )
}
