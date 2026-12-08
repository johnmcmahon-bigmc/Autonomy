import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const CATEGORIES = [
  'Platform',
  'Software',
  'AI / ML',
  'Hardware',
  'Consulting',
  'Advisory',
  'Implementation',
  'Managed Service',
  'Training',
  'Other',
] as const;

interface Props {
  value: string | null;
  onChange: (next: string | null) => void;
  placeholder?: string;
}

export function CategorySelect({ value, onChange, placeholder = 'Select category' }: Props) {
  return (
    <Select value={value ?? undefined} onValueChange={(v) => onChange(v || null)}>
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {CATEGORIES.map((c) => (
          <SelectItem key={c} value={c}>
            {c}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
