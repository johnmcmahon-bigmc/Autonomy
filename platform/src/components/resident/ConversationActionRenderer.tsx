import { useState } from 'react';
import type { ConversationInputType, ConversationUiAction, ReviewSummary } from '@/lib/conversation/uiActions';
import { QuickReplies } from './QuickReplies';
import { ConversationalForm, type FormFieldType } from './forms';
import { GovUkPayButton } from './payments';
import { AgentCard, CardHeader } from './cards';
import { PrimaryButton } from './primitives';

function formatDate(value: string, includeTime = false) {
  const parsed = new Date(includeTime ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', includeTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(parsed);
}

function displayValue(value: unknown, valueType?: string): string {
  if (Array.isArray(value)) return value.map((item) => displayValue(item, valueType)).join(', ');
  if (value === true || value === 'true' || value === 'yes') return 'Yes';
  if (value === false || value === 'false' || value === 'no') return 'No';
  if (value === undefined || value === null || value === '') return 'Not provided';
  if (valueType === 'attachment' || valueType === 'evidence') return 'Evidence attached';
  if (valueType === 'date') return formatDate(String(value));
  if (valueType === 'datetime') return formatDate(String(value), true);
  if (valueType === 'money' || valueType === 'currency') {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(numeric) : String(value);
  }
  return String(value).replaceAll('_', ' ');
}

function formType(inputType: ConversationInputType | undefined): FormFieldType {
  if (inputType === 'textarea') return 'longtext';
  if (inputType === 'datetime') return 'datetime';
  if (inputType === 'telephone') return 'telephone';
  if (inputType === 'currency') return 'currency';
  if (inputType === 'number') return 'number';
  if (inputType === 'date') return 'date';
  if (inputType === 'email') return 'email';
  if (inputType === 'postcode') return 'postcode';
  if (inputType === 'address') return 'address';
  return 'text';
}

function MultiSelectAction({
  action,
  disabled,
  onSubmit,
}: {
  action: Extract<ConversationUiAction, { type: 'select_many' }>;
  disabled?: boolean;
  onSubmit: (actionId: string, value: unknown) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const valid = selected.length >= (action.min ?? (action.required === false ? 0 : 1)) && (!action.max || selected.length <= action.max);
  return (
    <AgentCard>
      <CardHeader title={action.label ?? 'Choose all that apply'} />
      {action.helpText && <p className="mb-3 text-[13px] leading-relaxed" style={{ color: 'var(--r-muted)' }}>{action.helpText}</p>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {action.options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => setSelected((current) => active ? current.filter((value) => value !== option.value) : [...current, option.value])}
              className="min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors"
              style={{
                borderColor: active ? 'var(--r-accent)' : 'var(--r-line)',
                background: active ? 'var(--r-faint)' : 'white',
                color: 'var(--r-ink)',
              }}
            >
              {option.label}
              {(option.description || option.hint) && <span className="mt-0.5 block text-xs font-normal" style={{ color: 'var(--r-muted)' }}>{option.description ?? option.hint}</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <PrimaryButton disabled={!valid || disabled} onClick={() => onSubmit(action.id, selected)}>Continue</PrimaryButton>
        {action.skippable && <button type="button" disabled={disabled} onClick={() => onSubmit(action.id, '__skip__')} className="rounded-lg px-3 py-2 text-sm font-medium underline" style={{ color: 'var(--r-muted)' }}>{action.skipLabel ?? 'Skip for now'}</button>}
      </div>
    </AgentCard>
  );
}

function ReviewAction({
  action,
  disabled,
  onSubmit,
}: {
  action: Extract<ConversationUiAction, { type: 'confirmation' }>;
  disabled?: boolean;
  onSubmit: (actionId: string, value: unknown) => void;
}) {
  const summary = typeof action.summary === 'object' ? action.summary as ReviewSummary : null;
  return (
    <AgentCard>
      <CardHeader title={summary?.title ?? action.label ?? 'Review and confirm'} status="Ready" />
      {summary?.introduction && <p className="mb-4 text-[13px] leading-relaxed" style={{ color: 'var(--r-muted)' }}>{summary.introduction}</p>}
      {summary && <div className="space-y-4">
        {summary.sections.map((section) => <section key={section.title}>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--r-muted)' }}>{section.title}</h4>
          <dl className="divide-y rounded-lg border" style={{ borderColor: 'var(--r-line)' }}>
            {section.items.map((item) => <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] items-center gap-3 px-3 py-2.5">
              <dt className="text-[12px]" style={{ color: 'var(--r-muted)' }}>{item.label}</dt>
              <dd className="text-right text-[13px] font-medium capitalize" style={{ color: 'var(--r-ink)' }}>{item.sensitive ? 'Submitted securely' : displayValue(item.value, item.valueType)}</dd>
              {item.editable !== false && <button type="button" disabled={disabled} onClick={() => onSubmit('__edit_fact__', item.key)} className="rounded-md px-2 py-1 text-xs font-semibold underline" style={{ color: 'var(--r-accent)' }} aria-label={`Edit ${item.label}`}>Edit</button>}
            </div>)}
          </dl>
        </section>)}
      </div>}
      <div className="mt-4 flex flex-wrap gap-2">
        <PrimaryButton disabled={disabled} onClick={() => onSubmit(action.id, true)}>{action.confirmLabel ?? 'Submit'}</PrimaryButton>
      </div>
    </AgentCard>
  );
}

export function ConversationActionRenderer({
  actions,
  disabled,
  onSubmit,
  onFile,
}: {
  actions: ConversationUiAction[];
  disabled?: boolean;
  onSubmit: (actionId: string, value: unknown) => void;
  onFile?: (actionId: string, file: File) => void;
}) {
  if (actions.length === 0) return null;

  return (
    <div className={disabled ? 'pointer-events-none space-y-2 opacity-60' : 'space-y-2'}>
      {actions.map((action) => {
        if (action.type === 'select_one') {
          return (
            <div key={action.id} className="space-y-2">
              {action.label && <p className="text-[15px] font-semibold" style={{ color: 'var(--r-ink)' }}>{action.label}</p>}
              {action.helpText && <p className="text-[13px]" style={{ color: 'var(--r-muted)' }}>{action.helpText}</p>}
              <QuickReplies
                layout="tray"
                replies={action.options.map((option) => option.label)}
                onSelect={(label) => {
                  const selected = action.options.find((option) => option.label === label);
                  if (selected) onSubmit(action.id, selected.value);
                }}
              />
              {action.skippable && <button type="button" onClick={() => onSubmit(action.id, '__skip__')} className="px-2 py-1 text-sm underline" style={{ color: 'var(--r-muted)' }}>{action.skipLabel ?? 'Skip for now'}</button>}
            </div>
          );
        }

        if (action.type === 'select_many') return <MultiSelectAction key={action.id} action={action} disabled={disabled} onSubmit={onSubmit} />;

        if (action.type === 'text_input') {
          return (
            <div key={action.id} className="space-y-2">
              <ConversationalForm
                title={action.label ?? 'Tell us a little more'}
                intro={action.helpText}
                initialValues={action.value === undefined ? {} : { [action.id]: action.value }}
                fields={[{
                  name: action.id,
                  label: action.label ?? 'Your answer',
                  type: formType(action.inputType),
                  optional: action.required === false,
                  placeholder: action.placeholder,
                  minLength: action.minLength,
                  maxLength: action.maxLength,
                  minimum: action.minimum,
                  maximum: action.maximum,
                  earliestDate: action.earliestDate,
                  latestDate: action.latestDate,
                  pattern: action.pattern,
                }]}
                submitLabel="Continue"
                submittedLabel={action.displayLabel ? `${action.displayLabel} recorded` : 'Answer recorded'}
                onSubmit={(values) => onSubmit(action.id, values[action.id])}
              />
              {action.skippable && <button type="button" onClick={() => onSubmit(action.id, '__skip__')} className="px-2 py-1 text-sm underline" style={{ color: 'var(--r-muted)' }}>{action.skipLabel ?? 'Skip for now'}</button>}
            </div>
          );
        }

        if (action.type === 'grouped_form') {
          return (
            <ConversationalForm
              key={action.id}
              title={action.label ?? 'Your details'}
              intro={action.introduction ?? action.helpText}
              initialValues={action.values ?? {}}
              fields={action.fields.map((field) => ({
                name: field.key,
                label: field.label,
                help: field.helpText,
                type: field.options?.length ? 'choice' : formType(field.inputType),
                optionValues: field.options?.map((option) => ({ value: option.value, label: option.label })),
                optional: field.required === false,
                placeholder: field.placeholder,
                minLength: field.validation?.minLength,
                maxLength: field.validation?.maxLength,
                minimum: field.validation?.minimum,
                maximum: field.validation?.maximum,
                earliestDate: field.validation?.earliestDate,
                latestDate: field.validation?.latestDate,
                pattern: field.validation?.pattern,
              }))}
              submitLabel="Continue"
              submittedLabel={action.displayLabel ? `${action.displayLabel} recorded` : 'Details recorded'}
              onSubmit={(values) => onSubmit(action.id, values)}
            />
          );
        }

        if (action.type === 'file_upload') {
          return (
            <AgentCard key={action.id}>
              <CardHeader title={action.label ?? 'Add evidence'} />
              {action.helpText && <p className="mb-3 text-[13px] leading-relaxed" style={{ color: 'var(--r-muted)' }}>{action.helpText}</p>}
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-white px-4 py-2.5 text-sm font-semibold" style={{ border: '1px solid var(--r-line)' }}>
                  Add photograph or file
                  <input
                    type="file"
                    className="sr-only"
                    accept={action.accept?.join(',')}
                    capture={action.capture}
                    multiple={action.multiple}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file && (!action.maxSizeMb || file.size <= action.maxSizeMb * 1024 * 1024)) onFile?.(action.id, file);
                    }}
                  />
                </label>
                {action.skippable && <button type="button" onClick={() => onSubmit(action.id, '__skip__')} className="rounded-lg px-3 py-2 text-sm font-medium underline" style={{ color: 'var(--r-muted)' }}>{action.skipLabel ?? 'Continue without a file'}</button>}
              </div>
            </AgentCard>
          );
        }

        if (action.type === 'identity_check') {
          return (
            <ConversationalForm
              key={action.id}
              title={action.label ?? 'Confirm it is you'}
              intro="This information is checked securely and is not added to the visible conversation."
              initialValues={action.values ?? {}}
              fields={action.fields.map((field) => ({ name: field.key, label: field.label, type: formType(field.inputType), optional: false, maxLength: field.maxLength }))}
              submitLabel="Continue securely"
              submittedLabel="Security information submitted"
              onSubmit={(values) => onSubmit(action.id, values)}
            />
          );
        }

        if (action.type === 'appointment') {
          return (
            <AgentCard key={action.id}>
              <CardHeader title={action.label ?? 'Choose an appointment'} />
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {action.slots.map((slot) => <button key={slot.id} type="button" disabled={disabled} onClick={() => onSubmit(action.id, slot.id)} className="rounded-lg border px-3 py-3 text-left text-sm font-medium" style={{ borderColor: 'var(--r-line)', color: 'var(--r-ink)' }}>{slot.label}</button>)}
              </div>
            </AgentCard>
          );
        }

        if (action.type === 'payment') {
          const amount = new Intl.NumberFormat('en-GB', { style: 'currency', currency: action.currency ?? 'GBP' }).format(action.amountPence / 100);
          return <GovUkPayButton key={action.id} amount={amount} onPay={() => onSubmit(action.id, { confirmed: true })} />;
        }

        if (action.type === 'confirmation') return <ReviewAction key={action.id} action={action} disabled={disabled} onSubmit={onSubmit} />;

        if (action.type === 'human_handoff') {
          return (
            <AgentCard key={action.id}>
              <CardHeader title={action.label ?? 'Speak to a person'} tone="warning" status="Handoff" />
              <PrimaryButton onClick={() => onSubmit(action.id, true)}>Request help</PrimaryButton>
            </AgentCard>
          );
        }

        return null;
      })}
    </div>
  );
}
