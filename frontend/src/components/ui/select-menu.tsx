import { Check, ChevronDown } from 'lucide-react'
import { Select as SelectPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export type SelectMenuOption = {
  value: string
  label: string
}

type SelectMenuProps = {
  id?: string
  value: string
  onValueChange: (value: string) => void
  options: SelectMenuOption[]
  invalid?: boolean
  className?: string
}

export function SelectMenu({
  id,
  value,
  onValueChange,
  options,
  invalid = false,
  className,
}: SelectMenuProps) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        id={id}
        aria-invalid={invalid || undefined}
        className={cn(
          'group flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-border bg-input px-3.5 pr-2.5 text-[0.9375rem] text-foreground',
          'transition-[background-color,border-color,box-shadow] duration-200 ease-out',
          'hover:border-outline hover:bg-muted/60',
          'focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 focus-visible:outline-none',
          'data-[state=open]:border-primary data-[state=open]:ring-3 data-[state=open]:ring-primary/20',
          'aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive/30',
          className,
        )}
      >
        <SelectPrimitive.Value className="min-w-0 flex-1 truncate text-left" />
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="mr-1.5 size-4 shrink-0 text-muted-foreground transition-[color,transform] duration-200 ease-out group-data-[state=open]:rotate-180 group-data-[state=open]:text-primary" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className={cn(
            'z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl',
            'origin-[var(--radix-select-content-transform-origin)]',
            'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
            'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
            'data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1',
            'duration-150 ease-out',
          )}
        >
          <SelectPrimitive.Viewport className="rounded-xl">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className={cn(
                  'relative flex cursor-pointer select-none items-center rounded-lg py-2 pl-3 pr-9 text-[0.9375rem] outline-none',
                  'transition-colors duration-150 ease-out',
                  'data-[highlighted]:bg-secondary data-[highlighted]:text-secondary-foreground',
                  'data-[state=checked]:font-medium',
                  'focus-visible:ring-2 focus-visible:ring-ring/40',
                )}
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-3 text-primary">
                  <Check className="size-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
