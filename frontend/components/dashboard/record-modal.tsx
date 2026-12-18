'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import styles from '@/styles/dashboard/records.module.css'

export function RecordModal({ title, onClose, children, wide = false }: {
  wide?: boolean; title: string; onClose: () => void; children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    return () => { if (element?.open) element.close() }
  }, [])
  return <dialog ref={dialog} className={styles.dialog} data-wide={wide || undefined} data-admin-record aria-labelledby={heading}
    onCancel={event => { event.preventDefault(); onClose() }}>
    <header><h2 id={heading}>{title}</h2>
      <button type="button" aria-label="Close dialog" onClick={onClose}><X size={17} /></button>
    </header>
    {children}
  </dialog>
}
