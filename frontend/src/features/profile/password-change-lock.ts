import { create } from 'zustand'

type PasswordChangeLockStore = {
  locked: boolean
  start: () => void
  finish: () => void
}

export const usePasswordChangeLock = create<PasswordChangeLockStore>((set) => ({
  locked: false,
  start: () => set({ locked: true }),
  finish: () => set({ locked: false }),
}))
