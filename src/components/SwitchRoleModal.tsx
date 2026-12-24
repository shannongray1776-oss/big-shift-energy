import { useState } from 'react'
import Modal from './Modal'
import { FLOORS, ROLES } from '../lib/staffing'
import type { Assignment, Floor, Role, Zone } from '../lib/types'

export default function SwitchRoleModal({
  person,
  onClose,
  onSave,
}: {
  person: Assignment
  onClose: () => void
  onSave: (id: string, role: Role, zone: Zone) => void
}) {
  const [role, setRole] = useState<Role>(person.role)
  const [floor, setFloor] = useState<Floor>(person.zone === '2nd Floor' ? '2nd Floor' : '1st Floor')

  return (
    <Modal title={`Switch Role · ${person.name}`} onClose={onClose}>
      <p className="muted" style={{ margin: '12px 0' }}>
        Move this in-house staff member to another working role on the spot. PA § 211.12 ratios, building minimums, and
        live PPD recalculate immediately.
      </p>
      <div className="picker-block">
        <span className="picker-label">Role</span>
        <div className="picker-row" role="group" aria-label="Working role" data-testid="switch-role-picker">
          {ROLES.map((item) => (
            <button
              key={item}
              className={`picker-btn${role === item ? ' is-selected' : ''}`}
              type="button"
              onClick={() => setRole(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      {role === 'RN' ? (
        <p className="muted">House RN covers the whole building.</p>
      ) : (
        <div className="picker-block">
          <span className="picker-label">Unit / Floor</span>
          <div className="picker-row" role="group" aria-label="Unit or floor">
            {FLOORS.map((item) => (
              <button
                key={item}
                className={`picker-btn${floor === item ? ' is-selected' : ''}`}
                type="button"
                onClick={() => setFloor(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="form-actions">
        <button
          className="btn btn-primary"
          type="button"
          data-testid="confirm-switch-role"
          onClick={() => onSave(person.id, role, role === 'RN' ? 'House' : floor)}
        >
          Switch to {role}
        </button>
      </div>
    </Modal>
  )
}
