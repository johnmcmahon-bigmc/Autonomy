// ─────────────────────────────────────────────────────────────────────────────
// RecordSelectorPicker — shared UI for targeting a specific GTM HQ record
// inside a Vee Data Source (read) or Vee Strategy Update (write) node.
//
// Singletons (icp, value_proposition, positioning, messaging) get a passive
// chip; non-singletons get a field-dropdown + value input that accepts either
// a literal value or an @variable token.
// ─────────────────────────────────────────────────────────────────────────────
import { useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { VEE_OBJECTS, canonicalObjectKey, type SelectorSpec } from '@/lib/veeObjects';

interface RecordSelectorPickerProps {
  /** Canonical or legacy VeeObjectKey. */
  objectKey: string;
  value: SelectorSpec | undefined;
  onChange: (next: SelectorSpec) => void;
  /** Optional label text. Defaults to "Target record". */
  label?: string;
}

const TOKEN_REGEX = /\{\{[^}]+\}\}/;

export function RecordSelectorPicker({
  objectKey,
  value,
  onChange,
  label = 'Target record',
}: RecordSelectorPickerProps) {
  const canonical = canonicalObjectKey(objectKey);
  const spec = canonical ? VEE_OBJECTS[canonical] : null;

  const isSingleton = spec?.read.cardinality === 'singleton';
  const filterableFields = useMemo(() => spec?.read.filterableFields ?? [], [spec]);

  if (!spec) {
    return null;
  }

  // Singleton → no picker needed
  if (isSingleton) {
    return (
      <div className="space-y-1">
        <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">
          {label}
        </span>
        <div className="text-sm text-[#4F4D78] italic">
          The active {spec.label} record is automatically targeted.
        </div>
      </div>
    );
  }

  // Non-singleton: render field selector + value input
  const current = value ?? { kind: 'by_field', field: filterableFields[0]?.field ?? 'name', value: '' };

  const fieldValue =
    current.kind === 'by_field' ? current.field : current.kind === 'token' ? '_token' : '_id';
  const inputValue =
    current.kind === 'by_field' ? current.value
    : current.kind === 'by_id' ? current.id
    : current.kind === 'token' ? current.token
    : '';

  const handleFieldChange = (newField: string) => {
    if (newField === '_id') {
      onChange({ kind: 'by_id', id: typeof inputValue === 'string' ? inputValue : '' });
    } else if (newField === '_token') {
      onChange({ kind: 'token', token: typeof inputValue === 'string' ? inputValue : '' });
    } else {
      onChange({ kind: 'by_field', field: newField, value: typeof inputValue === 'string' ? inputValue : '' });
    }
  };

  const handleValueChange = (newVal: string) => {
    // Auto-detect tokens: if the user types {{...}}, treat as token selector
    if (TOKEN_REGEX.test(newVal)) {
      onChange({ kind: 'token', token: newVal });
      return;
    }
    if (current.kind === 'token') {
      // User cleared the token — fall back to by_field on the first filterable field
      onChange({ kind: 'by_field', field: filterableFields[0]?.field ?? 'name', value: newVal });
      return;
    }
    if (current.kind === 'by_id') {
      onChange({ kind: 'by_id', id: newVal });
      return;
    }
    // by_field (or singleton fallback — shouldn't happen because isSingleton returned early above)
    const fieldName = current.kind === 'by_field'
      ? current.field
      : (filterableFields[0]?.field ?? 'name');
    onChange({ kind: 'by_field', field: fieldName, value: newVal });
  };

  const placeholder = (() => {
    if (current.kind === 'token') return '{{trigger.competitor_id}}';
    if (current.kind === 'by_id') return 'Record UUID';
    const f = filterableFields.find((x) => x.field === fieldValue);
    return f?.examples?.[0] ?? 'value';
  })();

  return (
    <div className="space-y-1.5">
      <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">
        {label}
      </span>
      <div className="flex gap-2">
        <Select value={fieldValue} onValueChange={handleFieldChange}>
          <SelectTrigger className="w-[180px] rounded-ds-12 border-[#E6E5F3] h-9 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {filterableFields.map((f) => (
              <SelectItem key={f.field} value={f.field}>{f.label}</SelectItem>
            ))}
            <SelectItem value="_id">Record ID</SelectItem>
            <SelectItem value="_token">@variable token</SelectItem>
          </SelectContent>
        </Select>
        <Input
          value={inputValue}
          onChange={(e) => handleValueChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 h-9 rounded-ds-12 border-[#E6E5F3] text-sm"
        />
      </div>
      <p className="text-[11px] text-[#918EB1]">
        Type a value or paste a variable like <code className="bg-[#F4F3FB] px-1 rounded">{'{{trigger.competitor_id}}'}</code> to bind at runtime.
      </p>
    </div>
  );
}
