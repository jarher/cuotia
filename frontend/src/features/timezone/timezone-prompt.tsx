import { Globe, Loader2, MapPin } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { queryClient } from '@/lib/queryClient'
import { detectTimeZone, shouldPromptForTimeZone } from '@/lib/timezone'

export function TimeZonePrompt() {
  const [open, setOpen] = useState(() => shouldPromptForTimeZone())
  const [busy, setBusy] = useState(false)

  const choose = async (useGeolocation: boolean) => {
    setBusy(true)

    try {
      await detectTimeZone(useGeolocation)
      queryClient.invalidateQueries()
      setOpen(false)
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return null
  }

  return (
    <Dialog.Root open onOpenChange={() => {}}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px]" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card p-6 shadow-2xl sm:p-7"
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <Dialog.Title className="font-heading text-xl font-semibold tracking-tight">
            ¿Cómo queremos obtener tu zona horaria?
          </Dialog.Title>
          <Dialog.Description className="text-subtitle mt-2">
            La usamos para saber cuándo toca cobrar y detectar moras en tu fecha local. Si no
            permites la ubicación, la estimaremos desde tu IP; siempre puedes usar la fecha
            predeterminada si fallan ambas opciones.
          </Dialog.Description>

          <div className="mt-6 space-y-2">
            <Button
              type="button"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => void choose(true)}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <MapPin className="size-4" />}
              Permitir ubicación
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => void choose(false)}
            >
              <Globe className="size-4" />
              Usar mi IP
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => void choose(false)}
            >
              Ahora no (usar IP)
            </Button>
          </div>

          <p className="text-field-help mt-4">
            Tus coordenadas no se envían al servidor: solo se guarda en este dispositivo el nombre
            de la zona horaria detectada.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
