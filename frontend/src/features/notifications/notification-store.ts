import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type NotificationStore = {
  muted: boolean
  toggleMuted: () => void
  panelOpen: boolean
  setPanelOpen: (open: boolean) => void
  popupOpen: boolean
  setPopupOpen: (open: boolean) => void
  popupShown: boolean
  markPopupShown: () => void
  announcedKeys: string[]
  setAnnouncedKeys: (keys: string[]) => void
  initialized: boolean
  markInitialized: () => void
  resetSession: () => void
}

export const useNotificationStore = create<NotificationStore>()(
  persist(
    (set) => ({
      muted: false,
      toggleMuted: () => set((state) => ({ muted: !state.muted })),
      panelOpen: false,
      setPanelOpen: (panelOpen) => set({ panelOpen }),
      popupOpen: false,
      setPopupOpen: (popupOpen) => set({ popupOpen }),
      popupShown: false,
      markPopupShown: () => set({ popupShown: true }),
      announcedKeys: [],
      setAnnouncedKeys: (announcedKeys) => set({ announcedKeys }),
      initialized: false,
      markInitialized: () => set({ initialized: true }),
      resetSession: () =>
        set({
          panelOpen: false,
          popupOpen: false,
          popupShown: false,
          announcedKeys: [],
          initialized: false,
        }),
    }),
    {
      name: 'cuotia-notifications',
      partialize: (state) => ({ muted: state.muted }),
    },
  ),
)
