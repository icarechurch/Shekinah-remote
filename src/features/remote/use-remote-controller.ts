import { useCallback, useEffect, useState } from 'react'
import { INITIAL_REMOTE_STATE, MOCK_CUES, MOCK_SERVICE_ITEMS } from '@/data/mock-service'
import { triggerHaptic, type HapticKind } from '@/lib/capacitor'
import type { MobilePanel, OutputMode, RemoteSessionState } from '@/types/remote'

export function useRemoteController() {
  const [state, setState] = useState<RemoteSessionState>(INITIAL_REMOTE_STATE)

  useEffect(() => {
    if (!state.toast) return
    const id = window.setTimeout(() => {
      setState((prev) => ({ ...prev, toast: '' }))
    }, 2800)
    return () => window.clearTimeout(id)
  }, [state.toast])

  const dispatchCommand = useCallback(
    (message: string, updater: (prev: RemoteSessionState) => Partial<RemoteSessionState>, haptic: HapticKind = 'light') => {
      void triggerHaptic(haptic)
      setState((prev) => ({
        ...prev,
        ...updater(prev),
        revision: prev.revision + 1,
        toast: message,
      }))
    },
    [],
  )

  const selectItem = useCallback(
    (id: string) => {
      dispatchCommand('Service item selected', () => ({ selectedItem: id }))
    },
    [dispatchCommand],
  )

  const selectCue = useCallback((index: number) => {
    void triggerHaptic('light')
    setState((prev) => ({ ...prev, selectedCue: index }))
  }, [])

  const navigateCue = useCallback(
    (direction: -1 | 1) => {
      const nextIndex = Math.max(0, Math.min(MOCK_CUES.length - 1, state.liveCue + direction))
      dispatchCommand(`${direction > 0 ? 'Next' : 'Previous'} cue taken live`, () => ({
        liveCue: nextIndex,
        selectedCue: nextIndex,
        mode: 'Cue',
      }))
    },
    [dispatchCommand, state.liveCue],
  )

  const takeLive = useCallback(() => {
    const cue = MOCK_CUES[state.selectedCue]
    dispatchCommand(
      `${cue.label} taken live`,
      (prev) => ({
        liveCue: prev.selectedCue,
        liveItem: prev.selectedItem,
        mode: 'Cue',
      }),
      'medium',
    )
  }, [dispatchCommand, state.selectedCue])

  const setOutputMode = useCallback(
    (mode: OutputMode, closeDrawer = false) => {
      const message = mode === 'Cue' ? 'Output restored' : `${mode} command accepted`
      const haptic: HapticKind = mode === 'Black' ? 'warning' : 'light'
      dispatchCommand(
        message,
        (prev) => ({
          mode,
          drawerOpen: closeDrawer ? false : prev.drawerOpen,
        }),
        haptic,
      )
    },
    [dispatchCommand],
  )

  const toggleLock = useCallback(() => {
    void triggerHaptic('light')
    setState((prev) => ({ ...prev, locked: !prev.locked }))
  }, [])

  const setDrawerOpen = useCallback((drawerOpen: boolean) => {
    setState((prev) => ({ ...prev, drawerOpen }))
  }, [])

  const setMobilePanel = useCallback((mobilePanel: MobilePanel) => {
    setState((prev) => ({ ...prev, mobilePanel, drawerOpen: false }))
  }, [])

  const selectedServiceItem = MOCK_SERVICE_ITEMS.find((item) => item.id === state.selectedItem)
  const liveCue = MOCK_CUES[state.liveCue]
  const nextCue = MOCK_CUES[Math.min(state.liveCue + 1, MOCK_CUES.length - 1)]
  const previousCue = MOCK_CUES[Math.max(0, state.liveCue - 1)]
  const selectedCueData = MOCK_CUES[state.selectedCue]

  return {
    state,
    serviceItems: MOCK_SERVICE_ITEMS,
    cues: MOCK_CUES,
    selectedServiceItem,
    liveCue,
    nextCue,
    previousCue,
    selectedCueData,
    selectItem,
    selectCue,
    navigateCue,
    takeLive,
    setOutputMode,
    toggleLock,
    setDrawerOpen,
    setMobilePanel,
  }
}
