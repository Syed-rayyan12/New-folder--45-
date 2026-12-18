'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, CheckCircle2, UserRound, X } from 'lucide-react'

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
  const [prompt, setPrompt] = useState('')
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
    const signup = () => setPrompt('Create an account to continue. You can sign in after admin approval.')
    const error = () => setPrompt('Could not verify your session. Please try again.')
    void refresh()
    window.addEventListener('prvlg-auth', refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('prvlg-signup', signup)
    window.addEventListener('prvlg-session-error', error)
    return () => {
      window.removeEventListener('prvlg-auth', refresh)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('prvlg-signup', signup)
      window.removeEventListener('prvlg-session-error', error)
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
    {prompt && <div className="collection-cart-backdrop" style={{position:'fixed', inset:0, zIndex:200, display:'grid', placeItems:'center', background:'#000a'}}>
      <section role="dialog" aria-modal="true" aria-label="Customer account" style={{padding:24, background:'#151515', maxWidth:360}}>
        <p>{prompt}</p>
        {prompt.startsWith('Create') && <a className="collection-primary" href="/account?mode=signup">Sign up</a>}
        <button type="button" autoFocus onClick={() => setPrompt('')}>Close</button>
      </section>
    </div>}
  </>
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
