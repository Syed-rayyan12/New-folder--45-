'use client'

import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export function PasswordField({ name, label, autoComplete }: { name: string; label: string; autoComplete: 'current-password' | 'new-password' }) {
  const [visible, setVisible] = useState(false)
  return <label>{label}<span className="customer-password-field">
    <input name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete} required minLength={12} maxLength={128} />
    <button type="button" aria-label={visible ? 'Hide ' + label.toLowerCase() : 'Show ' + label.toLowerCase()} aria-pressed={visible} onClick={() => setVisible(value => !value)}>
      {visible ? <EyeOff size={19} /> : <Eye size={19} />}
    </button>
  </span></label>
}
