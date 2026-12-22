'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowUpRight, CheckCircle2, ShoppingBag, UserRound, X } from 'lucide-react'
import { CustomerLogin } from './customer-login'

export async function requireCustomer() {
  try {
    const result = await fetch('/api/customer/session', { cache: 'no-store' })
    if (result.ok && (await result.json()).email) return true
    if (result.ok || result.status === 401) window.dispatchEvent(new Event('prvlg-signup'))
    else window.dispatchEvent(new Event('prvlg-session-error'))
  } catch {
    window.dispatchEvent(new Event('prvlg-session-error'))
  }
  return false
}

export function CustomerMenu({ inline = false, onHome = false }: { inline?: boolean; onHome?: boolean } = {}) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!menu.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  const [signedIn, setSignedIn] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    setVisible(onHome || (location.pathname !== '/' && !/^\/(main-dashboard|admin)(\/|$)/.test(location.pathname)))
    const refresh = async () => {
      try {
        const result = await fetch('/api/customer/session', { cache: 'no-store' })
        const authenticated = result.ok && Boolean((await result.json()).email)
        setSignedIn(authenticated)
        if (authenticated) void fetch('/api/customer/refresh', { method: 'POST' }).catch(() => {})
      } catch { setSignedIn(false) }
    }
    void refresh()
    window.addEventListener('prvlg-auth', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('prvlg-auth', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [onHome])
  if (!visible) return null
  return <>
    <div ref={menu} className={inline ? "heritage-account-menu heritage-account-menu-inline" : "heritage-account-menu"} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <button ref={trigger} type="button" className="heritage-account-trigger" onClick={() => setOpen(value => !value)} aria-label="Account" aria-expanded={open} aria-controls={open ? 'heritage-account-links' : undefined}>
        <UserRound size={20} />
      </button>
      <AnimatePresence>
        {open && <motion.nav id="heritage-account-links" className="heritage-account-links" aria-label="Customer account"
          initial={{ opacity: 0, y: reduced ? 0 : -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -5 }} transition={{ duration: reduced ? 0 : .2 }}>
          {(signedIn ? [['My profile', '/account?view=profile'], ['My orders', '/account?view=orders']] :
            [['Sign up', '/account?mode=signup'], ['Login', '/account']]).map(([label, href]) =>
              <a key={href} href={href}>{label}<ArrowUpRight size={14} aria-hidden="true" /></a>)}
        </motion.nav>}
      </AnimatePresence>
    </div>
  </>
}

export function CustomerAuthPrompt() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<'choose' | 'login' | 'signup' | 'error' | 'success' | null>(null)
  useEffect(() => {
    const signup = () => setMode('choose')
    const error = () => setMode('error')
    window.addEventListener('prvlg-signup', signup)
    window.addEventListener('prvlg-session-error', error)
    return () => {
      window.removeEventListener('prvlg-signup', signup)
      window.removeEventListener('prvlg-session-error', error)
    }
  }, [])

  const open = mode !== null
  useEffect(() => {
    const element = dialog.current
    if (open && element && !element.open) element.showModal()
    return () => { if (element?.open) element.close() }
  }, [open])

  return <dialog ref={dialog} className="customer-auth-prompt" aria-label="Customer account" data-mode={mode ?? undefined}
    onCancel={event => { event.preventDefault(); setMode(null) }}
    onClick={event => { if (event.target === event.currentTarget) setMode(null) }}>
    {mode && <div className="customer-auth-prompt-content">
      <button type="button" className="customer-auth-prompt-close" aria-label="Close account dialog" onClick={() => setMode(null)}><X size={20} /></button>
      {mode === 'choose' ? <>
        <span className="customer-auth-prompt-icon"><ShoppingBag size={27} aria-hidden="true" /></span>
        <h2>Make it yours.</h2>
        <p>Sign in or create your PRVLG account to continue shopping and save your selections.</p>
        <div className="customer-auth-prompt-actions">
          <button type="button" className="collection-primary" onClick={() => setMode('signup')}>Create account <ArrowUpRight size={17} /></button>
          <button type="button" onClick={() => setMode('login')}>Sign in <ArrowUpRight size={17} /></button>
        </div>
        <button type="button" className="customer-auth-prompt-back" onClick={() => setMode(null)}>Continue browsing</button>
      </> : mode === 'success' ? <>
        <span className="customer-auth-prompt-icon"><CheckCircle2 size={27} aria-hidden="true" /></span>
        <h2>You're signed in.</h2>
        <p>Your account is ready. You can now continue shopping.</p>
        <button type="button" className="collection-primary" onClick={() => setMode(null)}>Continue shopping</button>
      </> : mode === 'error' ? <>
        <span className="customer-auth-prompt-icon"><UserRound size={27} aria-hidden="true" /></span>
        <h2>Could not verify your session</h2>
        <p>Please try again.</p>
        <button type="button" className="collection-primary" onClick={() => setMode(null)}>Close</button>
      </> : <>
        <button type="button" className="customer-auth-prompt-back" onClick={() => setMode('choose')}><ArrowLeft size={15} /> Back</button>
        <CustomerLogin key={mode} initialSignup={mode === 'signup'} onSignIn={async () => setMode('success')} />
      </>}
    </div>}
  </dialog>
}

export function CustomerLoginToast() {
  const [visible, setVisible] = useState(false)
  const pending = useRef(false)
  const reduced = useReducedMotion()

  useEffect(() => {
    if (sessionStorage.getItem('prvlg-login-toast') === '1') {
      sessionStorage.removeItem('prvlg-login-toast')
      pending.current = true
    }
    if (!pending.current) return
    setVisible(true)
    const timer = window.setTimeout(() => {
      pending.current = false
      setVisible(false)
    }, 3500)
    return () => window.clearTimeout(timer)
  }, [])

  return <AnimatePresence>
    {visible && <motion.div className="customer-login-toast"
      initial={{ opacity: 0, x: reduced ? 0 : 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: reduced ? 0 : 20 }}
      transition={{ duration: reduced ? 0 : .25, ease: 'easeOut' }}>
      <div role="status" className="customer-login-toast-message"><CheckCircle2 size={20} aria-hidden="true" /><span>Login successful</span></div>
      <button type="button" aria-label="Dismiss notification" onClick={() => { pending.current = false; setVisible(false) }}><X size={16} aria-hidden="true" /></button>
    </motion.div>}
  </AnimatePresence>
}
