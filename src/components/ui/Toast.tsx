import { Icon } from './Icon'

interface ToastProps {
  message: string
  revision: number
}

export function Toast({ message, revision }: ToastProps) {
  if (!message) return null

  return (
    <div className="toast" role="status" aria-live="polite">
      <span>
        <Icon name="check" size={15} />
      </span>
      {message}
      <small>REV {revision}</small>
    </div>
  )
}
