'use client'

import { Ellipsis, Eye, Pencil, Scan, Trash2 } from 'lucide-react'
import { Menu } from '@base-ui/react/menu'

type ActionLabel = 'View' | 'Edit' | 'Assign emblem' | 'Delete'
type RecordAction = { label: ActionLabel; onSelect: () => void }

const icons = { View: Eye, Edit: Pencil, 'Assign emblem': Scan, Delete: Trash2 }

export function RecordActions({ label, actions }: { label: string; actions: RecordAction[] }) {
  return <div className="customer-row-actions">
    <Menu.Root>
      <Menu.Trigger type="button" className="customer-action-trigger" aria-label={label}>
        <Ellipsis size={21} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="customer-action-positioner" align="end" sideOffset={7} collisionPadding={12}>
          <Menu.Popup className="customer-action-popup">
            {actions.filter(action => action.label !== 'Delete').map(action => {
              const Icon = icons[action.label]
              return <Menu.Item key={action.label} onClick={action.onSelect}><Icon size={16} aria-hidden="true" /> {action.label}</Menu.Item>
            })}
            {actions.some(action => action.label === 'Delete') && <>
              <Menu.Separator className="customer-action-divider" />
              {actions.filter(action => action.label === 'Delete').map(action =>
                <Menu.Item key={action.label} className="customer-action-delete" onClick={action.onSelect}><Trash2 size={16} aria-hidden="true" /> Delete</Menu.Item>
              )}
            </>}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </div>
}
