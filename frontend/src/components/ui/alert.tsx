import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Alert({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[0.8125rem] text-destructive',
        className,
      )}
      {...props}
    />
  )
}
