import { Icon } from '@/components/ui/Icon'
import type { MobilePanel } from '@/types/remote'

interface MobileBottomNavProps {
  activePanel: MobilePanel
  drawerOpen: boolean
  onSelectPanel: (panel: MobilePanel) => void
  onOpenOutput: () => void
}

export function MobileBottomNav({
  activePanel,
  drawerOpen,
  onSelectPanel,
  onOpenOutput,
}: MobileBottomNavProps) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Remote sections">
      <button
        className={activePanel === 'program' && !drawerOpen ? 'active' : ''}
        onClick={() => onSelectPanel('program')}
      >
        <Icon name="monitor" />
        <span>Program</span>
      </button>
      <button
        className={activePanel === 'order' && !drawerOpen ? 'active' : ''}
        onClick={() => onSelectPanel('order')}
      >
        <Icon name="layers" />
        <span>Service</span>
      </button>
      <button className={drawerOpen ? 'active output' : 'output'} onClick={onOpenOutput}>
        <Icon name="shield" />
        <span>Output</span>
      </button>
    </nav>
  )
}
