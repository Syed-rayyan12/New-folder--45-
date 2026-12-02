'use client'

import { useState, type FormEvent } from 'react'
import { isLocalApiHost } from '@/lib/local-api'

export function DashboardLogin({ destination }: { destination: string }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!isLocalApiHost()) {
      setError('Dashboard sign-in is available on localhost.')
      return
    }

    const fields = new FormData(event.currentTarget)
    setError('')
    setPending(true)
    try {
      const response = await fetch('/api/dashboard/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: fields.get('username'), password: fields.get('password') }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(data?.error || 'Sign-in failed. Try again.')
      }
      window.location.replace(destination)
    } catch (failure) {
      setError(failure instanceof Error && failure.message !== 'Failed to fetch' ? failure.message : 'Unable to reach the dashboard. Try again.')
      setPending(false)
    }
  }

  return <main className="grid min-h-dvh place-items-center bg-[#050706] px-5 py-10 text-[#edf5e9]">
    <section aria-labelledby="dashboard-login-title" className="w-full max-w-sm border border-[#29382c] bg-[#0a100c] p-7 sm:p-9">
      <a href="/" className="text-sm tracking-[.35em] text-[#67f163]">PRVLG</a>
      <h1 id="dashboard-login-title" className="mt-4 text-2xl">Dashboard sign-in</h1>
      <form method="post" onSubmit={signIn} aria-busy={pending} className="mt-7 grid gap-4">
        <label className="grid gap-2 text-sm">
          Username
          <input name="username" autoComplete="username" required maxLength={256} className="min-h-11 rounded-sm border border-[#405044] bg-[#050706] px-3 text-base focus:outline-[#67f163]" />
        </label>
        <label className="grid gap-2 text-sm">
          Password
          <input type="password" name="password" autoComplete="current-password" required maxLength={1024} className="min-h-11 rounded-sm border border-[#405044] bg-[#050706] px-3 text-base focus:outline-[#67f163]" />
        </label>
        {error && <p role="alert" className="text-sm text-[#ffb2b2]">{error}</p>}
        <button type="submit" disabled={pending} className="mt-2 min-h-11 rounded-sm bg-[#67f163] px-4 text-sm font-medium text-[#050706] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#67f163] disabled:opacity-60">
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </section>
  </main>
}
