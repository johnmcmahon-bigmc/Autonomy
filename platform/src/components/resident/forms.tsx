/**
 * Resident Experience — conversational form
 * ------------------------------------------------------------------
 * A short, structured form the assistant can send inside the conversation.
 * Field values are self-managed; onSubmit returns canonical string values.
 */
import { useMemo, useState } from 'react';
import { Check } from '@/components/icons/ds';
import { useResidentTheme } from './ThemeContext';
import { AgentCard } from './cards';
import { PrimaryButton } from './primitives';

export type FormFieldType =
  | 'text'
  | 'longtext'
  | 'choice'
  | 'number'
  | 'currency'
  | 'date'
  | 'datetime'
  | 'email'
  | 'telephone'
  | 'postcode'
  | 'address';

export interface FormField {
  /** stable key returned in the submitted values map */
  name: string;
  label: string;
  type: FormFieldType;
  placeholder?: string;
  options?: string[];
  optionValues?: Array<{ value: string; label: string }>;
  optional?: boolean;
  help?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  earliestDate?: string;
  latestDate?: string;
  pattern?: string;
}

function normaliseValue(field: FormField, value: string): string {
  const trimmed = value.trim();
  if (field.type === 'postcode') return trimmed.toUpperCase().replace(/\s+/g, ' ');
  if (field.type === 'email') return trimmed.toLowerCase();
  if (field.type === 'telephone') return trimmed.replace(/[^+0-9 ]/g, '').replace(/\s+/g, ' ');
  if (field.type === 'currency') return trimmed.replace(/[^0-9.-]/g, '');
  return trimmed;
}

function validateField(field: FormField, raw: string): string | null {
  const value = normaliseValue(field, raw);
  if (!field.optional && !value) return `${field.label} is required.`;
  if (!value) return null;
  if (field.minLength && value.length < field.minLength) return `${field.label} must be at least ${field.minLength} characters.`;
  if (field.maxLength && value.length > field.maxLength) return `${field.label} must be no more than ${field.maxLength} characters.`;
  if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.';
  if (field.type === 'telephone' && !/^\+?[0-9][0-9 ]{7,19}$/.test(value)) return 'Enter a valid telephone number.';
  if (field.type === 'postcode' && !/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(value)) return 'Enter a valid UK postcode.';
  if ((field.type === 'number' || field.type === 'currency') && !Number.isFinite(Number(value))) return `Enter a valid ${field.type === 'currency' ? 'amount' : 'number'}.`;
  if ((field.type === 'number' || field.type === 'currency') && field.minimum !== undefined && Number(value) < field.minimum) return `${field.label} must be at least ${field.minimum}.`;
  if ((field.type === 'number' || field.type === 'currency') && field.maximum !== undefined && Number(value) > field.maximum) return `${field.label} must be no more than ${field.maximum}.`;
  if (field.type === 'date' && field.earliestDate && value < field.earliestDate) return `${field.label} cannot be before ${field.earliestDate}.`;
  if (field.type === 'date' && field.latestDate && value > field.latestDate) return `${field.label} cannot be after ${field.latestDate}.`;
  if (field.pattern) {
    try {
      if (!new RegExp(field.pattern).test(value)) return `${field.label} is not in the expected format.`;
    } catch {
      // Authoring validation reports malformed patterns; the resident form remains usable.
    }
  }
  return null;
}

export function ConversationalForm({
  title,
  intro,
  fields,
  submitLabel = 'Send answers',
  submittedLabel = 'Answers sent',
  initialValues = {},
  retainAfterSubmit = false,
  onSubmit,
}: {
  title: string;
  intro?: string;
  fields: FormField[];
  submitLabel?: string;
  submittedLabel?: string;
  initialValues?: Record<string, unknown>;
  retainAfterSubmit?: boolean;
  onSubmit?: (values: Record<string, string>) => void;
}) {
  const t = useResidentTheme();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(
    Object.entries(initialValues).map(([key, value]) => [key, String(value ?? '')]),
  ));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const set = (name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  };

  const validation = useMemo(() => Object.fromEntries(fields.map((field) => [field.name, validateField(field, values[field.name] ?? '')])), [fields, values]);
  const complete = fields.every((field) => !validation[field.name]);

  const submit = () => {
    const nextErrors = Object.fromEntries(Object.entries(validation).filter(([, error]) => Boolean(error))) as Record<string, string>;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const canonical = Object.fromEntries(fields.map((field) => [field.name, normaliseValue(field, values[field.name] ?? '')]));
    if (!retainAfterSubmit) setSubmitted(true);
    onSubmit?.(canonical);
  };

  if (submitted) {
    return (
      <AgentCard>
        <div className="flex items-center gap-3">
          <span className="inline-flex shrink-0 items-center justify-center rounded-full" style={{ width: 34, height: 34, backgroundColor: t.success }}>
            <Check style={{ color: '#ffffff', width: 18, height: 18 }} strokeWidth={3} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold" style={{ color: t.ink }}>{submittedLabel}</p>
            <p className="text-[12.5px]" style={{ color: t.inkMuted }}>Thank you — that information has been recorded.</p>
          </div>
        </div>
      </AgentCard>
    );
  }

  return (
    <AgentCard>
      <p className="text-[15px] font-bold" style={{ color: t.ink }}>{title}</p>
      {intro && <p className="mt-1 text-[13px] leading-relaxed" style={{ color: t.inkMuted }}>{intro}</p>}

      <div className="mt-3 space-y-4">
        {fields.map((field) => {
          const inputType = field.type === 'datetime' ? 'datetime-local'
            : field.type === 'telephone' ? 'tel'
              : field.type === 'currency' || field.type === 'number' ? 'number'
                : ['date', 'email'].includes(field.type) ? field.type
                  : 'text';
          const options = field.optionValues ?? (field.options ?? []).map((label) => ({ value: label, label }));
          return (
            <div key={field.name}>
              <label htmlFor={`resident-field-${field.name}`} className="mb-1.5 block text-[13px] font-semibold" style={{ color: t.ink }}>
                {field.label}
                {field.optional && <span className="ml-1 font-normal" style={{ color: t.inkSubtle }}>(optional)</span>}
              </label>

              {field.type === 'longtext' || field.type === 'address' ? (
                <textarea
                  id={`resident-field-${field.name}`}
                  value={values[field.name] ?? ''}
                  onChange={(event) => set(field.name, event.target.value)}
                  placeholder={field.placeholder}
                  rows={field.type === 'address' ? 2 : 3}
                  aria-invalid={Boolean(errors[field.name])}
                  aria-describedby={errors[field.name] ? `resident-field-${field.name}-error` : field.help ? `resident-field-${field.name}-help` : undefined}
                  className="w-full resize-none rounded-ds-10 px-3 py-2.5 text-sm focus:outline-none"
                  style={{ backgroundColor: t.card, color: t.ink, border: `1px solid ${errors[field.name] ? t.warning : t.line}` }}
                />
              ) : field.type === 'choice' ? (
                <div className="flex flex-wrap gap-2">
                  {options.map((option) => {
                    const active = values[field.name] === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => set(field.name, option.value)}
                        aria-pressed={active}
                        className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors"
                        style={active
                          ? { backgroundColor: t.accent, color: '#ffffff', border: `1px solid ${t.accent}` }
                          : { backgroundColor: t.card, color: t.ink, border: `1px solid ${t.line}` }}
                      >
                        {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  id={`resident-field-${field.name}`}
                  type={inputType}
                  inputMode={field.type === 'postcode' ? 'text' : field.type === 'telephone' ? 'tel' : field.type === 'number' || field.type === 'currency' ? 'decimal' : undefined}
                  step={field.type === 'currency' ? '0.01' : field.type === 'number' ? 'any' : undefined}
                  min={field.type === 'date' ? field.earliestDate : field.minimum}
                  max={field.type === 'date' ? field.latestDate : field.maximum}
                  value={values[field.name] ?? ''}
                  onChange={(event) => set(field.name, event.target.value)}
                  placeholder={field.placeholder}
                  maxLength={field.maxLength}
                  aria-invalid={Boolean(errors[field.name])}
                  aria-describedby={errors[field.name] ? `resident-field-${field.name}-error` : field.help ? `resident-field-${field.name}-help` : undefined}
                  className="w-full rounded-ds-10 px-3 py-2.5 text-sm focus:outline-none"
                  style={{ backgroundColor: t.card, color: t.ink, border: `1px solid ${errors[field.name] ? t.warning : t.line}` }}
                />
              )}

              {field.help && <p id={`resident-field-${field.name}-help`} className="mt-1 text-[12px]" style={{ color: t.inkSubtle }}>{field.help}</p>}
              {errors[field.name] && <p id={`resident-field-${field.name}-error`} role="alert" className="mt-1 text-[12px] font-medium" style={{ color: t.warning }}>{errors[field.name]}</p>}
            </div>
          );
        })}
      </div>

      <div className="mt-4" style={{ opacity: complete ? 1 : 0.7 }}>
        <PrimaryButton icon={<Check className="h-4 w-4" />} onClick={submit}>
          {submitLabel}
        </PrimaryButton>
      </div>
    </AgentCard>
  );
}
