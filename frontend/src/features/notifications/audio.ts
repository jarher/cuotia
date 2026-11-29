import { useNotificationStore } from './notification-store'

const SOUND_URL = '/sounds/alert.mp3'

let audio: HTMLAudioElement | null = null
let retryPending = false

function sound(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio(SOUND_URL)
    audio.preload = 'auto'
    audio.volume = 0.7
  }

  return audio
}

function clearRetry() {
  retryPending = false
  window.removeEventListener('pointerdown', retry)
  window.removeEventListener('keydown', retry)
}

function retry() {
  clearRetry()

  if (useNotificationStore.getState().muted) {
    return
  }

  void sound().play().catch(() => {})
}

export function primeAudio(): void {
  const element = sound()
  const volume = element.volume
  element.volume = 0

  void element.play().then(
    () => {
      element.pause()
      element.currentTime = 0
      element.volume = volume
    },
    () => {
      element.volume = volume
    },
  )
}

export function playAlert(): void {
  if (useNotificationStore.getState().muted) {
    return
  }

  primeAudio()
  const element = sound()
  element.currentTime = 0

  void element.play().catch(() => {
    if (retryPending) {
      return
    }

    retryPending = true
    window.addEventListener('pointerdown', retry, { once: true })
    window.addEventListener('keydown', retry, { once: true })
  })
}
