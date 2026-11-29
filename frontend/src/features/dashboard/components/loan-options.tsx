import { Label } from '@/components/ui/label'
import { SelectMenu } from '@/components/ui/select-menu'
import type { LoanFormValues } from '@/features/borrowers/schemas'

type LoanScheme = LoanFormValues['scheme']

const SCHEME_OPTIONS = [
  { value: 'none', label: 'Sin interés' },
  { value: 'simple', label: 'Interés simple mensual' },
]

type Props = {
  idPrefix: string
  value: LoanScheme
  onValueChange: (value: LoanScheme) => void
  invalid?: boolean
}

export function LoanOptions({ idPrefix, value, onValueChange, invalid = false }: Props) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-scheme`}>Esquema</Label>
      <SelectMenu
        id={`${idPrefix}-scheme`}
        value={value}
        onValueChange={(next) => onValueChange(next as LoanScheme)}
        invalid={invalid}
        options={SCHEME_OPTIONS}
      />
    </div>
  )
}
