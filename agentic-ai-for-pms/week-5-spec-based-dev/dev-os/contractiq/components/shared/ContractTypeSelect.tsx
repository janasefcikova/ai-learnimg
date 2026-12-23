import { Field, Select } from '@/components/ui/Input'
import type { ContractType } from '@/types/database'

export function ContractTypeSelect({
  value,
  onChange,
  disabled,
}: {
  value: ContractType | ''
  onChange: (value: ContractType | '') => void
  disabled?: boolean
}) {
  return (
    <Field label="Contract type" htmlFor="contract-type" hint="This tells ContractIQ which key terms to look for.">
      <Select
        id="contract-type"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as ContractType | '')}
      >
        <option value="">Choose contract type</option>
        <option value="NDA">Non-Disclosure Agreement (NDA)</option>
        <option value="MSA">Master Service Agreement (MSA)</option>
      </Select>
    </Field>
  )
}
